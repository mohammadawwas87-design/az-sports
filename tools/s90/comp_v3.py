"""«90 ثانية» — تركيب v3 (بعد مراجعة ChatGPT وGemini، 7 ديسمبر ليلاً):
إزالة بقايا الأخضر (despill)، إطار ضوئي بنفسجي خفيف على الحواف (rim)، ثوب أخفض سطوعاً، ظل تلامس أقوى وأصغر،
حجم 52% من ارتفاع الكادر في اللقطة المتوسطة، والقدمان أمام شعار المنصة.
python3 comp_v3.py clip.webm plate.png out.mp4 targetH feetX feetY [speed] [dur] [pingpong]
"""
import subprocess as sp, sys, numpy as np
clip, plate, out = sys.argv[1:4]; TH, FX, FY = map(int, sys.argv[4:7])
SPD = float(sys.argv[7]) if len(sys.argv) > 7 else 1.0
DUR = float(sys.argv[8]) if len(sys.argv) > 8 and sys.argv[8] else None
PP = len(sys.argv) > 9 and sys.argv[9] == "pp"
raw = sp.run(['ffmpeg','-v','error','-c:v','libvpx-vp9','-i',clip,'-vf','fps=2,scale=640:352','-f','rawvideo','-pix_fmt','rgba','-'],capture_output=True,stdin=sp.DEVNULL).stdout
A = np.frombuffer(raw, np.uint8).reshape(-1, 352, 640, 4)[..., 3] > 128
rows = [np.where(f.sum(1) >= 4)[0] for f in A]; rows = [r for r in rows if len(r)]
top = int(np.median([r.min() for r in rows])) * 2; feet = int(np.median([r.max() for r in rows])) * 2
cx = int(np.median([np.where(f.any(0))[0].mean() for f in A if f.any()]) * 2)
dur = float(sp.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',clip],capture_output=True,text=True).stdout)
sc = TH / (feet - top); RW = int(1280 * sc) // 2 * 2; RH = int(704 * sc) // 2 * 2
ox = FX - int(cx * sc); oy = FY - int(feet * sc); SW = int(260 * sc)
D = DUR or dur * SPD * (2 if PP else 1)
pp = "split[f][b];[b]reverse[rv];[f][rv]concat=n=2:v=1," if PP else ""
fc = (f"[1:v]{pp}setpts=PTS*{SPD},scale={RW}:{RH}:flags=lanczos,format=rgba,despill=type=green:mix=0.6:expand=0.1,format=rgba,"
      f"eq=brightness=-0.045:saturation=0.9:gamma=0.94,colorbalance=bs=0.07:bm=0.04:rh=0.025,colorlevels=rimax=0.87:gimax=0.87:bimax=0.9,split[c1][c2];"
      f"[c2]format=rgba,alphaextract,format=gray,split[a1][a2];[a2]erosion,erosion,erosion,erosion[er];[a1][er]blend=all_mode=difference,gblur=sigma=4[edge];"
      f"color=c=0x8A5CFF:s={RW}x{RH},format=rgba[vc];[vc][edge]alphamerge,colorchannelmixer=aa=0.28[rim];[c1][rim]overlay=0:0[r];"
      f"color=black@0.0:s={SW}x{max(8,SW//5)},format=rgba,geq=r=0:g=0:b=0:a='255*0.7*max(0\\,1-((X-W/2)/(W/2))^2-((Y-H/2)/(H/2))^2)'[sh];"
      f"[0:v]format=rgba[bg];[bg][sh]overlay={FX-SW//2}:{FY-SW//10}[a2b];[a2b][r]overlay={ox}:{oy}:shortest=1,"
      f"noise=alls=3:allf=t,format=yuv420p[v]")
sp.run(['ffmpeg','-v','error','-y','-loop','1','-i',plate,'-c:v','libvpx-vp9','-i',clip,'-filter_complex',fc,'-map','[v]','-r','24',
        '-t',f'{D:.2f}','-c:v','libx264','-preset','veryfast','-crf','17',out],check=True,stdin=sp.DEVNULL)
print("ok", out, round(D,2), "bbox", top, feet, cx)
