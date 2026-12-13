"""«90 ثانية» ح1 — إعادة بناء صوت الحلقة من مكوناته (13 ديسمبر، طلبات محمد):
1) العداد (Ticking_Clock / Countdown_Beeps) في مشاهد طرح السؤال يبدأ بعد آخر كلمة لراشد لا أثناءها.
2) شارة النهاية كاملة في الختام (المشهد الأخير يمتد بطولها).
المكونات: أصوات الحلقة (voice_chain) في مواضعها من timing/، الخلفيات BEDS، المؤثرات من جدول build_ep01.py، صفقات R6.
python3 rebuild_audio_v8.py TIMINGDIR OUTDIR ENDTHEME.mp3  → OUTDIR/mix.wav + OUTDIR/total.txt
"""
import json, os, sys, subprocess as sp
TD, OD, ENDT = sys.argv[1:4]; os.makedirs(OD, exist_ok=True)
H = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.abspath(os.path.join(H, '..', '..'))
MIX = f'{REPO}/shows/90s/audio/mix'; VD = f'{REPO}/shows/90s/voice'
src = open(f'{H}/build_ep01.py').read().split('\n'); end = next(i for i, l in enumerate(src) if l.startswith(']'))
sys_argv = sys.argv; sys.argv = ['x', OD, '/dev/null']
g = {'__file__': f'{H}/build_ep01.py', '__name__': 'gx'}
exec('\n'.join(src[:end + 1]) + '\n' + next(l for l in src if l.startswith('BEDS')) + '\n' + '\n'.join(src[src.index(next(l for l in src if l.startswith('BEDS'))) + 1:][:3]), g)
S = g['S']; BEDS = g['BEDS']
def dur(f): return float(sp.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout)
pos = json.load(open(f'{TD}/linepos.json')); cpos = json.load(open(f'{TD}/cpos.json'))
cm = {l.split('\t')[0]: l.split('\t') for l in open(f'{VD}/ep01_lipsync_map_contestants.tsv').read().strip().split('\n')}
rm = {l.split('\t')[0]: l.split('\t') for l in open(f'{VD}/ep01_lipsync_map.tsv').read().strip().split('\n')}
dirs = {'K': 'كريم', 'Y': 'ليان', 'O': 'عمر'}
def vfile(cid):
    if cid.startswith('L'):
        t = rm[cid][2]; d = f'{VD}/ep01/راشد المقدم'
        return f'{d}/' + next(f for f in os.listdir(d) if t in f or f.startswith(t))
    return f"{VD}/ep01/{dirs[cid[0]]}/{cm[cid][3]}.mp3"
# أصوات معالجة
os.makedirs(f'{OD}/vx', exist_ok=True); VX = {}
for n, kind, s, d, gf, fx in S:
    if kind in 'RCA':
        o = f'{OD}/vx/{s}.wav'
        if not os.path.exists(o): sp.run(['bash', f'{H}/voice_chain.sh', vfile(s), o, 'clean'], check=True)
        VX[s] = (o, dur(o))
# الخط الزمني: بدايات المشاهد
st = {}; dd = {}
for n, kind, s, d, gf, fx in S:
    if kind == 'R': st[n] = pos[s][0]; dd[n] = VX[s][1]
    elif kind in 'CA' and s in cpos and cpos[s]['cc'] >= 0.5:
        st[n] = cpos[s]['vs'] - (0.0 if kind == 'C' else None or 0) ; dd[n] = VX[s][1]
    else: dd[n] = VX[s][1] if kind in 'CA' else d
ns = [x[0] for x in S]
# A: يبدأ المشهد بعد Z (الصوت داخله متأخر)؛ نعيد ضبط بداية مشهد A = نهاية Z
for i, (n, kind, s, d, gf, fx) in enumerate(S):
    if kind == 'A' and i > 0 and ns[i - 1] in st: st[n] = st[ns[i - 1]] + dd[ns[i - 1]]
for _ in range(3):
    for i, n in enumerate(ns):
        if n not in st and i > 0 and ns[i - 1] in st and S[i - 1][1] != 'A': st[n] = st[ns[i - 1]] + dd[ns[i - 1]]
    for i in range(len(ns) - 1, -1, -1):
        n = ns[i]
        if n not in st and i + 1 < len(ns) and ns[i + 1] in st: st[n] = st[ns[i + 1]] - dd[n]
for i, n in enumerate(ns):  # مدة A = حتى المشهد التالي
    if S[i][1] == 'A' and i + 1 < len(ns): dd[n] = st[ns[i + 1]] - st[n]
# الختام: شارة النهاية كاملة
ET = dur(ENDT); last = ns[-1]; dd[last] = max(dd[last], ET + 0.8); total = st[last] + dd[last]
json.dump({'starts': {str(n): [round(st[n], 3), round(dd[n], 3)] for n in ns}, 'total': total}, open(f'{OD}/timeline.json', 'w'))
voice_t = {}
for n, kind, s, d, gf, fx in S:
    if kind in 'RCA':
        t0 = pos[s][0] if kind == 'R' else (cpos[s]['vs'] if s in cpos and cpos[s]['cc'] >= 0.5 else st[n] + (0 if kind == 'C' else 0.3))
        voice_t[n] = (t0, VX[s][1], s)
ins = []; parts = []; k = 0
def add(f, t0, extra=''):
    global k
    ins.extend(['-i', f]); parts.append(f"[{k}:a]aresample=48000,aformat=channel_layouts=stereo{extra},adelay={int(t0 * 1000)}|{int(t0 * 1000)}[a{k}]"); k += 1; return f'a{k - 1}'
dl = [add(v[0], v[1][0] if False else voice_t[n][0]) for n, v in [(n, VX[voice_t[n][2]]) for n in voice_t]]
# خلفيات
beds = []
for a, b, name, db in BEDS:
    sc = [n for n in ns if a <= n <= b]
    t0 = st[min(sc)]; t1 = st[max(sc)] + dd[max(sc)]; L = t1 - t0
    f = ENDT if (a == ns[-1]) else f'{MIX}/{name}.mp3'
    ins.extend(['-stream_loop', '-1', '-i', f])
    parts.append(f"[{k}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:{L:.3f},afade=t=in:d=0.4,afade=t=out:st={max(0, L - 1.2):.3f}:d=1.2,volume={0 if a == ns[-1] else db}dB,adelay={int(t0 * 1000)}|{int(t0 * 1000)}[a{k}]"); beds.append(f'a{k}'); k += 1
# مؤثرات + تصحيح العداد
TIMERS = {'Ticking_Clock', 'Countdown_Beeps_5s'}
CLAPS = {'R6': [9.09, 9.38, 9.66]}
fxs = []; moved = []
for n, kind, s, d, gf, fx in S:
    fx = list(fx)
    if kind == 'R' and rm.get(s, [None, None])[1] in CLAPS:
        fx += [(f'Clap_{1 + i % 3}', t, -3) for i, t in enumerate(CLAPS[rm[s][1]]) if t < dd[n]]
    for name, at, db in fx:
        tt = st[n] + at; lim = 8.0
        if name in TIMERS and kind == 'R':
            vend = voice_t[n][0] + voice_t[n][1] - 0.15   # بعد آخر كلمة
            if tt < vend: moved.append((s, name, round(tt, 2), round(vend + 0.1, 2))); tt = vend + 0.1
            lim = 3.6
        L = min(lim, 6.0)
        ins.extend(['-i', f'{MIX}/{name}.mp3'])
        parts.append(f"[{k}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:{L:.3f},afade=t=out:st={max(0, L - 0.3):.3f}:d=0.3,volume={db}dB,adelay={int(tt * 1000)}|{int(tt * 1000)}[a{k}]"); fxs.append(f'a{k}'); k += 1
fc = ';'.join(parts)
fc += f";{''.join('[' + x + ']' for x in dl)}amix=inputs={len(dl)}:normalize=0:duration=longest,apad,atrim=0:{total:.3f},asplit[dlg][key]"
fc += f";{''.join('[' + x + ']' for x in beds)}amix=inputs={len(beds)}:normalize=0:duration=longest,apad,atrim=0:{total:.3f}[bed]"
fc += ";[bed]asplit[bA][bB];[bA][key]sidechaincompress=threshold=0.02:ratio=8:attack=20:release=400[bD];[bB]volume=-15dB[bF];[bD][bF]amix=inputs=2:normalize=0[bedd]"
fc += f";{''.join('[' + x + ']' for x in fxs)}amix=inputs={len(fxs)}:normalize=0:duration=longest,apad,atrim=0:{total:.3f}[fx]"
fc += ";[dlg][bedd][fx]amix=inputs=3:normalize=0:duration=first,loudnorm=I=-16:TP=-1.5:LRA=9,alimiter=limit=0.84[aout]"
open(f'{OD}/fc.txt', 'w').write(fc)
sp.run(['ffmpeg', '-v', 'error', '-y', *ins, '-filter_complex_script', f'{OD}/fc.txt', '-map', '[aout]', '-ar', '48000', '-ac', '2', '-t', f'{total:.3f}', f'{OD}/mix.wav'], check=True)
open(f'{OD}/total.txt', 'w').write(f'{total:.3f}')
print('ok total', round(total, 2), 'timers moved:', moved)
