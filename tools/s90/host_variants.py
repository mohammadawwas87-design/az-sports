"""«90 ثانية» — تركيب لقطات راشد المفرّغة على لقطات الاستوديو بأكثر من حجم وطول.
python3 host_variants.py <clip.webm> <plates_dir> <out_dir> <name>
الأحجام: wide (Cam_Host) و medium (Cam_HostClose) و close (قصّ من medium حول الجزء العلوي).
الأطوال: أصلي، و«ممتد» = ذهاب ثم عودة (ping-pong) لضعف المدة بلا قفزة.
"""
import subprocess as sp, sys, json, os, numpy as np
clip, plates, out, name = sys.argv[1:5]
os.makedirs(out, exist_ok=True)
def run(a): sp.run(a, check=True, stdin=sp.DEVNULL)
# 1) bbox of the figure from alpha (union over sampled frames; feet = lowest opaque row)
dur = float(sp.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',clip],capture_output=True,text=True).stdout)
raw = sp.run(['ffmpeg','-v','error','-c:v','libvpx-vp9','-i',clip,'-vf','fps=2,scale=640:352','-f','rawvideo','-pix_fmt','rgba','-'],capture_output=True).stdout
A = np.frombuffer(raw, np.uint8).reshape(-1, 352, 640, 4)[..., 3] > 128
rows = [np.where(f.sum(1) >= 4)[0] for f in A]          # ignore stray specks of alpha
rows = [r for r in rows if len(r)]
top = int(np.median([r.min() for r in rows])) * 2
feet = int(np.median([r.max() for r in rows])) * 2
cx = int(np.median([np.where(f.any(0))[0].mean() for f in A if f.any()]) * 2)
H = feet - top
GRADE = "eq=brightness=-0.035:saturation=0.9:gamma=0.95,colorbalance=bs=0.06:bm=0.035:rh=0.02,colorlevels=rimax=0.94:gimax=0.94:bimax=0.96"
SIZES = {"wide": ("plate_Cam_Host.png", 355, 950, 745), "medium": ("plate_Cam_HostClose.png", 630, 960, 860)}
def comp(plate, TH, FX, FY, outp, pingpong):
    sc = TH / H; RW = int(1280 * sc) // 2 * 2; RH = int(704 * sc) // 2 * 2
    ox = FX - int(cx * sc); oy = FY - int(feet * sc); SW = int(300 * sc)
    src = "[1:v]" + ("split[f][b];[b]reverse[rv];[f][rv]concat=n=2:v=1[pp];[pp]" if pingpong else "")
    D = dur * (2 if pingpong else 1)
    fc = (f"{src}scale={RW}:{RH}:flags=lanczos,format=rgba,{GRADE}[r];"
          f"color=black@0.0:s={SW}x{SW//4},format=rgba,geq=r=0:g=0:b=0:a='255*0.55*max(0\\,1-((X-W/2)/(W/2))^2-((Y-H/2)/(H/2))^2)'[sh];"
          f"[0:v]format=rgba[bg];[bg][sh]overlay={FX-SW//2}:{FY-SW//8}[a2];[a2][r]overlay={ox}:{oy}:shortest=1,format=yuv420p[v]")
    run(['ffmpeg','-v','error','-y','-loop','1','-i',os.path.join(plates,plate),'-c:v','libvpx-vp9','-i',clip,'-filter_complex',fc,
         '-map','[v]','-r','24','-t',f'{D:.2f}','-c:v','libx264','-preset','veryfast','-crf','17',outp])
    return D
res = {}
for sz, (pl, TH, FX, FY) in SIZES.items():
    for pp in (False, True):
        o = os.path.join(out, f"{name} - {'واسعة' if sz=='wide' else 'متوسطة'}{' - ممتدة' if pp else ''}.mp4")
        res[o] = comp(pl, TH, FX, FY, o, pp)
# close: crop the medium composite around the upper body (head to waist), 1.6x
med = os.path.join(out, f"{name} - متوسطة.mp4")
sc = 630 / H; headY = 860 - 630; cw, ch = 1200, 675
y0 = max(0, headY - 70); x0 = 960 - cw // 2
o = os.path.join(out, f"{name} - قريبة.mp4")
run(['ffmpeg','-v','error','-y','-i',med,'-vf',f"crop={cw}:{ch}:{x0}:{y0},scale=1920:1080:flags=lanczos,unsharp=5:5:0.6",'-c:v','libx264','-preset','veryfast','-crf','17',o])
res[o] = dur
print(json.dumps({"bbox": [int(top), int(feet), cx], "dur": dur, "outputs": res}, ensure_ascii=False, indent=0))
