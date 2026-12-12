"""«90 ثانية» ح1 — النسخة السادسة: استبدال صورة مقاطع من النسخة الخامسة بلقطات Grok الجماعية الجديدة (جولة 12 ديسمبر)
مع إبقاء صوت النسخة الخامسة كما هو (الكلام والموسيقى والمؤثرات) وإعادة رسم شريط النقاط فوق اللقطة الجديدة.
python3 build_v6.py V5.mp4 CLIPS_DIR OUT.mp4
"""
import subprocess as sp, sys, os
sys.path.insert(0, os.path.dirname(__file__)); import gfx
V5, CL, OUT = sys.argv[1:4]
TMP = os.path.join(os.path.dirname(OUT), 'v6tmp'); os.makedirs(TMP, exist_ok=True)
# (بداية، نهاية في الخامسة، اللقطة، بداية القص داخل اللقطة، النقاط (كريم، ليان، عمر) أو None، متى يظهر الشريط نسبةً لبداية المقطع)
R = [
 (17.5, 21.6, '90s_GW2.mp4', 0.3, (0, 0, 0), 1.9),     # ترحيب: راشد يمشي نحو الغرف بعد تحيته الأولى
 (244.9, 249.3, '90s_GCL2.mp4', 1.2, (20, 60, 30), 0.0),  # إجابة ليان الصحيحة (س7): احتفال جماعي
 (340.0, 344.7, '90s_GQ.mp4', 0.8, (65, 60, 30), 0.0),    # تقديم السؤال الحاسم: راشد يمشي نحو الشاشة
 (401.0, 408.3, '90s_GF.mp4', 2.4, (45, 60, 90), 0.0),    # الفوز: مصافحة عمر ورفع يده
]
ins = ['-i', V5]; fc = []; last = '0:v'
for i, (t0, t1, clip, off, sc, sct) in enumerate(R):
    d = t1 - t0
    seg = f'{TMP}/r{i}.mp4'
    vf = ("scale=1920:1080:flags=lanczos,unsharp=5:5:0.6,eq=contrast=1.03:saturation=1.04,"
          "noise=alls=4:allf=t,fps=25,format=yuv420p")
    if sc:
        p = f'{TMP}/sc{i}.png'; gfx.scores(*sc, p)
        sp.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(off), '-t', str(d), '-i', f'{CL}/{clip}', '-loop', '1', '-t', str(d), '-i', p,
                '-filter_complex', f"[0:v]{vf}[b];[b][1:v]overlay=0:0:enable='gte(t,{sct})'[v]", '-map', '[v]', '-an',
                '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', seg], check=True)
    else:
        sp.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(off), '-t', str(d), '-i', f'{CL}/{clip}', '-vf', vf, '-an',
                '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', seg], check=True)
    ins += ['-i', seg]
    fc.append(f"[{i+1}:v]setpts=PTS-STARTPTS+{t0}/TB[s{i}]")
    fc.append(f"[{last}][s{i}]overlay=0:0:eof_action=pass:enable='between(t,{t0},{t1 - 0.001})'[o{i}]"); last = f'o{i}'
sp.run(['ffmpeg', '-v', 'error', '-y', *ins, '-filter_complex', ';'.join(fc), '-map', f'[{last}]', '-map', '0:a',
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-c:a', 'copy', '-movflags', '+faststart', OUT], check=True)
print('ok', OUT)
