"""«90 ثانية» ح1 — النسخة السابعة: فوق السادسة، تُستبدل كل إطارات لقطة راشد المتوسطة القديمة (خلفية شعار 90 المكبّر)
بمزامنة راشد الجديدة (كادر متوسط واسع، LatentSync، 13 ديسمبر). مواضع الجمل من مطابقة الصوت (linepos.json)،
والإطارات المستبدلة فقط حيث تُعرَض اللقطة المتوسطة القديمة (repl_segs.json) — فتبقى التغطيات واللقطات الجماعية كما هي.
python3 build_v7.py V6.mp4 linepos.json repl_segs.json LSDIR OUT.mp4 gfxmap.json
الجرافيكس (السؤال، النقاط، المعلومات، الترتيب) تُعاد فوق اللقطة الجديدة من جدول build_ep01.py (gfx_map_ep01.py).
"""
import json, subprocess as sp, sys
V6, POS, SEGS, LS, OUT = sys.argv[1:6]
GM = json.load(open(sys.argv[6])) if len(sys.argv) > 6 else {}
pos = json.load(open(POS)); segs = json.load(open(SEGS))
src = {L: f'{LS}/{L}_final.mp4' for L in pos}; src['L15'] = f'{LS}/L15x_final.mp4'; src['L03'] = f'{LS}/ok/L03.mp4'
ins = ['-i', V6]; fc = []; last = '0:v'; k = 0
for L, (st, d, c) in sorted(pos.items(), key=lambda x: x[1][0]):
    ss = [s for s in segs.get(L, []) if s[1] - s[0] >= 0.3]
    if not ss: continue
    k += 1; ins += ['-i', src[L]]
    fc.append(f"[{k}:v]fps=25,setpts=PTS-STARTPTS+{st:.3f}/TB[s{k}]")
    cur = f's{k}'; vid = k
    for j, (png, a, b) in enumerate(GM.get(L, [])):
        k += 1; ins += ['-i', png]; t0 = st + a; t1 = st + min(b, d + 0.5)
        fc.append(f"[{cur}][{k}:v]overlay=0:0:enable='between(t,{t0:.3f},{t1:.3f})'[g{vid}_{j}]"); cur = f'g{vid}_{j}'
    if cur != f's{vid}': fc.append(f"[{cur}]null[s{vid}x]"); cur = f's{vid}x'
    en = '+'.join(f"between(t,{a:.3f},{b - 0.001:.3f})" for a, b in ss)
    fc.append(f"[{last}][{cur}]overlay=0:0:eof_action=pass:enable='{en}'[o{vid}]"); last = f'o{vid}'
sp.run(['ffmpeg', '-v', 'error', '-y', *ins, '-filter_complex', ';'.join(fc), '-map', f'[{last}]', '-map', '0:a',
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-c:a', 'copy', '-movflags', '+faststart', OUT], check=True)
print('ok', OUT, k)
