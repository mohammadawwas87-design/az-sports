"""«90 ثانية» — تركيب لقطات المتسابقين المتوسطة القريبة (MCU) بقواعد محمد الثابتة (13 ديسمبر):
  1) الفم ساكن ومغلق قبل أول كلمة: إطارات Grok الخام (فم مغلق) حتى onset-0.08، ثم إطارات LatentSync (الخام تبقى تحتها حتى end فلا يظهر إطار من اللقطة الواسعة عند التبديل).
  2) لا حركة فم صامتة بعد آخر كلمة: القطع عند end (آخر كلمة + 0.05) ويُحذف ما بين end و resume من الحلقة (صوتاً وصورة).
python3 mcu_patch.py IN.mp4 patches.json OUT.mp4
patches.json: [{"id":"Y01","start":74.81,"switch":75.85,"end":78.40,"resume":79.15,
                "raw":"r2_1080.mp4","sync":"s2_1080.mp4"}]   (raw/sync 1920x1080@25 تبدأ عند start)
"""
import json, subprocess as sp, sys
IN, PJ, OUT = sys.argv[1:4]
P = sorted(json.load(open(PJ)), key=lambda p: p['start'])
ins = ['-i', IN]; fc = []; last = '0:v'
for k, p in enumerate(P):
    a = ins.count('-i'); b = a + 1          # أرقام المدخلات تحسب فعلياً (مدخلات الجرافيكس تتخلل القائمة)
    ins += ['-i', p['raw'], '-i', p['sync']]
    # pre: تثبيت أول إطار (فم مغلق) لمدة pre ثانية قبل start، حتى يبدأ الـMCU عند القطع الحقيقي بلا وميض لقطة واسعة
    pre = p.get('pre', 0.0); s0 = p['start'] - pre
    tp = (f"tpad=start_mode=clone:start_duration={pre:.3f}," if pre else '') + "tpad=stop_mode=clone:stop_duration=1,"  # تمديد آخر إطار حتى لا ينتهي المصدر قبل cover_to
    fc.append(f"[{a}:v]{tp}setpts=PTS-STARTPTS+{s0:.3f}/TB[r{k}]")
    fc.append(f"[{b}:v]{tp}setpts=PTS-STARTPTS+{s0:.3f}/TB[s{k}]")
    # cover_to: عندما يبدأ صوت المتكلم التالي قبل القطع الأصلي، يُستأنف قبل القطع (resume) ويغطى ما بين resume و cover_to بالـMCU (فم ساكن)
    ct = f"+between(t,{p['resume']:.3f},{p['cover_to']:.3f})" if p.get('cover_to') else ''
    fc.append(f"[{last}][r{k}]overlay=eof_action=pass:enable='between(t,{s0:.3f},{p['end'] + 0.08:.3f}){ct}'[x{k}]")
    fc.append(f"[x{k}][s{k}]overlay=eof_action=pass:enable='between(t,{p['switch']:.3f},{p['end'] + 0.08:.3f}){ct}'[o{k}]")
    last = f'o{k}'
    # gfx: جرافيكس الحلقة الأصلية التي كانت فوق اللقطة الواسعة (مثل بطاقة الاسم) تعاد فوق الـMCU — [[png, t0, t1], ...] بأزمنة الحلقة الأصلية
    for j, (png, g0, g1) in enumerate(p.get('gfx', [])):
        ins += ['-loop', '1', '-i', png]; gi = len([x for x in ins if x == '-i']) - 1
        fc.append(f"[{gi}:v]format=rgba[g{k}_{j}]")
        fc.append(f"[{last}][g{k}_{j}]overlay=0:0:shortest=1:enable='between(t,{g0:.3f},{g1:.3f})'[q{k}_{j}]"); last = f'q{k}_{j}'
# الحذف: نحتفظ بالمقاطع [0,end1] [resume1,end2] ... [resumeN, نهاية]
keep = []; t0 = 0.0
for p in P:
    keep.append((t0, p['end'])); t0 = p['resume']
keep.append((t0, None))
n = len(keep)
fc.append(f"[{last}]split={n}" + ''.join(f'[v{i}]' for i in range(n)))
fc.append(f"[0:a]asplit={n}" + ''.join(f'[a{i}]' for i in range(n)))
for i, (s, e) in enumerate(keep):
    tv = f"trim=start={s:.3f}" + (f":end={e:.3f}" if e else '')
    ta = f"atrim=start={max(0, s - 0.02):.3f}" + (f":end={e + 0.02:.3f}" if e else '')
    fc.append(f"[v{i}]{tv},setpts=PTS-STARTPTS[V{i}]")
    fc.append(f"[a{i}]{ta},asetpts=PTS-STARTPTS[A{i}]")
# وصل الصوت بتلاشٍ متقاطع 40ms
fc.append(''.join(f'[V{i}]' for i in range(n)) + f"concat=n={n}:v=1:a=0[V]")
cur = 'A0'
for i in range(1, n):
    fc.append(f"[{cur}][A{i}]acrossfade=d=0.04[C{i}]"); cur = f'C{i}'
sp.run(['ffmpeg', '-v', 'error', '-y', *ins, '-filter_complex', ';'.join(fc), '-map', '[V]', '-map', f'[{cur}]',
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', OUT], check=True)
print('ok', OUT, len(P), 'removed %.2fs' % sum(p['resume'] - p['end'] for p in P))
