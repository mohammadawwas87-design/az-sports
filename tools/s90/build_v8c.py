"""«90 ثانية» ح1 — مزامنة المتسابقين فوق النسخة السابعة: كل جملة متسابق تُقص من الحلقة نفسها (نفس اللقطة واللحظة، فلا تنكسر
لقطات الضغط المتواصلة)، تُعاد مزامنة فمها (LatentSync، guidance 2.0)، ثم تُركَّب مكانها بالضبط.
python3 build_v8c.py V7.mp4 cplan.json CLDIR OUT.mp4   (CLDIR/<id>_final.mp4)
"""
import json, os, subprocess as sp, sys
V7, PLAN, CL, OUT = sys.argv[1:5]
plan = json.load(open(PLAN)); ins = ['-i', V7]; fc = []; last = '0:v'; k = 0
for s, p in sorted(plan.items(), key=lambda x: x[1]['cs']):
    f = f'{CL}/{s}_final.mp4'
    if not os.path.exists(f): continue
    k += 1; ins += ['-i', f]
    fc.append(f"[{k}:v]fps=25,setpts=PTS-STARTPTS+{p['cs']:.3f}/TB[s{k}]")
    fc.append(f"[{last}][s{k}]overlay=0:0:eof_action=pass:enable='between(t,{p['cs']:.3f},{p['ce'] - 0.001:.3f})'[o{k}]"); last = f'o{k}'
sp.run(['ffmpeg', '-v', 'error', '-y', *ins, '-filter_complex', ';'.join(fc), '-map', f'[{last}]', '-map', '0:a', '-c:v', 'libx264',
        '-preset', 'veryfast', '-crf', '17', '-c:a', 'copy', '-movflags', '+faststart', OUT], check=True)
print('ok', OUT, k)
