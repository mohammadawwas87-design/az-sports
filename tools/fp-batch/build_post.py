#!/usr/bin/env python3
"""حلقة «توقعات الجماهير — بعد المباراة» (قرار جولة الفريق 7 ديسمبر 23:35): هل صدقت الجماهير؟
الاستعمال: python3 build_post.py specs/<id>.json <أهداف المضيف> <أهداف الضيف> specs/<id التالية>.json [--stage <publish UTC ISO>]
- النتيجة تُكتب يدوياً بعد التحقق من مصدرين (لا نتيجة مختلقة). النسب من spec نفسها (ما نُشر قبل المباراة).
- 18.8 ث: السؤال · النتيجة النهائية (صافرة) · الحكم ✓/✗ · التوقع القادم · الشعار. التسجيلات الثابتة post-1..4 من tools/fp-voice.
- الصوت (قانونا الصوت وهندسته): الصوت مُعالج (قص ترددات منخفضة، ضغط خفيف)، المؤثرات عند الحاجة فقط وتحت الصوت، الخلفية الموسيقية منخفضة جداً، المزيج -14 LUFS.
- --stage: يضع الحلقة على الموقع (episodes.json قبل السوشال بساعة) وفي طابور إنستغرام (manual/phone) وطابور تيك توك/يوتيوب."""
import json, os, subprocess, sys, tempfile, shutil, datetime as dt
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
VO = os.path.join(ROOT, 'tools', 'fp-voice'); SFX = os.path.join(ROOT, 'shows', '90s', 'audio')
a = sys.argv[1:]; stage_at = None
if '--stage' in a: i = a.index('--stage'); stage_at = a[i + 1]; a = a[:i] + a[i + 2:]
spec_p, gh, ga, next_p = a[0], int(a[1]), int(a[2]), a[3]
spec = json.load(open(spec_p)); nxt = json.load(open(next_p)); sid = spec['id']
if not spec.get('pct'): sys.exit('لا نسب في spec: لا بناء')
spec['res'] = {'h': gh, 'a': ga}
spec['next'] = {k: nxt[k] for k in ('home', 'away', 'comp', 'day', 'time')}
if nxt['id'] == sid: spec['nextSite'] = True  # نهاية الدفعة: شاشة azsport.net بدل «المباراة التالية»
spec['endLine'] = 'توقعات الجماهير قبل كل قمة'
W = tempfile.mkdtemp(prefix='fpp_'); sp2 = os.path.join(W, 'spec.json'); json.dump(spec, open(sp2, 'w'), ensure_ascii=False)
subprocess.run(['node', os.path.join(HERE, 'render.js'), sp2, W, 'post'], check=True, cwd=HERE)
P = spec['pct']; top = max(('h', 'a', 'x'), key=lambda k: (P[k], k != 'x'))
out_k = 'h' if gh > ga else 'a' if ga > gh else 'x'; hit = out_k == top
out = os.path.join(HERE, 'out', sid + '-post-v.mp4'); os.makedirs(os.path.dirname(out), exist_ok=True)
# الصوت: [ملف, بداية بالثواني, مستوى]
V = 'acompressor=threshold=-18dB:ratio=2.5:attack=8:release=120,highpass=f=80'
parts = [(f'{VO}/post-2-hal-sadaqat.mp3', 0.7, 1.0, V), (f'{VO}/post-1-natija.mp3', 4.1, 1.0, V),
         (f'{VO}/post-3a-jabuha-sah.mp3' if hit else f'{VO}/post-3b-akhta2u.mp3', 8.85, 1.0, V),
         (f'{VO}/post-4-tabi3u.mp3', 13.2, 1.0, V),
         (os.path.join(ROOT, 'assets', 'channel', 'final-whistle.mp3'), 3.7, 0.30, None),
         (f'{SFX}/sfx/Success_Chime.mp3' if hit else f'{SFX}/sfx_extra/Failure_Stinger_2s.mp3', 8.45, 0.22, None),
         (f'{SFX}/sfx/Whoosh.mp3', 12.7, 0.18, None)]
inp = ['-framerate', '30', '-i', f'{W}/post/f%04d.jpg', '-framerate', '30', '-i', f'{W}/end/f%04d.jpg',
       '-stream_loop', '-1', '-i', os.path.join(ROOT, 'assets', 'channel', 'results-theme.mp3')]
fc = ['[0:v][1:v]concat=n=2:v=1:a=0,format=yuv420p,setsar=1[v]',
      '[2:a]atrim=0:18.8,volume=0.07,afade=t=in:d=0.6,afade=t=out:st=17.6:d=1.2[bed]']
for n, (f, st, vol, flt) in enumerate(parts):
    inp += ['-i', f]; ms = int(st * 1000)
    fc.append(f'[{n + 3}:a]{(flt + ",") if flt else ""}volume={vol},adelay={ms}|{ms}[p{n}]')
fc.append('[bed]' + ''.join(f'[p{n}]' for n in range(len(parts))) + f'amix=inputs={len(parts) + 1}:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=9[aout]')
subprocess.run(['ffmpeg', '-v', 'error', '-y', *inp, '-filter_complex', ';'.join(fc), '-map', '[v]', '-map', '[aout]',
                '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-t', '18.8',
                '-movflags', '+faststart', out], check=True)
hz = out.replace('-post-v.mp4', '-post.mp4'); po = out.replace('-post-v.mp4', '-post.jpg')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', out, '-filter_complex',
                '[0:v]split[a][b];[a]scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,boxblur=30:2,eq=brightness=-0.25[bg];[b]scale=-2:1080[fg];[bg][fg]overlay=(W-w)/2:0,format=yuv420p[v]',
                '-map', '[v]', '-map', '0:a', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-c:a', 'copy', '-movflags', '+faststart', hz], check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', '10', '-i', hz, '-frames:v', '1', '-q:v', '3', po], check=True)
print(out, hz, po, 'HIT' if hit else 'MISS')
if not stage_at: sys.exit(0)
# ---------- النشر المجهّز ----------
H, A = spec['home'], spec['away']; NX = spec['next']
NM = {'h': H['name'], 'a': A['name'], 'x': 'تعادل'}
pn = 'التعادل' if top == 'x' else 'فوز ' + NM[top]
res_txt = (f"تعادل {gh}–{ga}" if out_k == 'x' else f"فوز {NM[out_k]} {max(gh, ga)}–{min(gh, ga)}")
verdict = '✅ الجماهير جابوها صح' if hit else '❌ الجماهير أخطأوا التوقع'
pub = dt.datetime.fromisoformat(stage_at.replace('Z', '+00:00'))
fp = os.path.join(ROOT, 'assets', 'channel', 'fp')
for s in (out, hz, po): shutil.copy(s, os.path.join(fp, os.path.basename(s)))
ep_p = os.path.join(fp, 'episodes.json'); ep = json.load(open(ep_p))
ep['episodes'] = [e for e in ep['episodes'] if e['id'] != sid + '-post']
ep['episodes'].insert(0, {"id": sid + '-post', "date": sid[:10],
    "publish": (pub - dt.timedelta(hours=1) + dt.timedelta(hours=4)).strftime('%Y-%m-%dT%H:%M:%S+04:00'),
    "kind": "بعد المباراة", "title": f"هل صدقت الجماهير؟ {H['name']} × {A['name']}", "match": f"{spec['comp']} · النتيجة النهائية",
    "file": f"assets/channel/fp/{sid}-post.mp4", "poster": f"assets/channel/fp/{sid}-post.jpg", "duration": "19 ثانية",
    "items": [f"{P[top]}% توقعوا {pn}", f"النتيجة: {res_txt}", verdict.split(' ', 1)[1]]})
ep['episodes'].sort(key=lambda e: e['publish'], reverse=True); json.dump(ep, open(ep_p, 'w'), ensure_ascii=False, indent=1)
tags = ' '.join(['#توقعات_الجماهير'] + H['tags'] + A['tags'] + ['#' + spec['comp'].replace(' ', '_'), '#AZSPORT'])
body = (f"✅ هل صدقت الجماهير؟ | {H['name']} × {A['name']}\n🏆 {spec['comp']}\n\n"
        f"قبل الصافرة: {P[top]}% توقعوا {pn}\nالنتيجة النهائية: {res_txt}\n{verdict}\n\n"
        + ("🔜 توقعات الجماهير قبل كل قمة على azsport.net\n\n" if spec.get('nextSite') else
           f"🔜 التوقع القادم: {NX['home']['name']} × {NX['away']['name']}\n🔗 azsport.net\n\n"))
tt = body + "👇 وإنت؟ توقعتها صح؟ قلّنا بالتعليقات\n\n" + tags          # تيك توك فوق 100: السؤال مسموح
ig_tags = ' '.join(['#توقعات_الجماهير', H['tags'][0], A['tags'][0], '#' + spec['comp'].replace(' ', '_'), '#AZSPORT'])  # إنستغرام يقبل 5 وسوم فقط
ig = body + "🔔 تابع @azsportnet ليصلك توقع كل مباراة كبرى وحكمها\n\n" + ig_tags  # إنستغرام تحت 100: لا أسئلة
q_p = os.path.join(ROOT, 'tools', 'social', 'ig-queue.json'); q = json.load(open(q_p)); key = 'fp-' + sid + '-post'
q = [i for i in q if not i.get('id', '').startswith(key)]
at = pub.strftime('%Y-%m-%dT%H:%M:%SZ'); url = f"/assets/channel/fp/{sid}-post-v.mp4"
q += [{"id": key + '-reel', "at": at, "type": "reel", "url": url, "caption": ig, "manual": True, "via": "mbs"},
      {"id": key + '-story', "at": at, "type": "story", "url": url, "manual": True, "via": "mbs"}]
json.dump(q, open(q_p, 'w'), ensure_ascii=False, indent=1)
tq = os.path.join(ROOT, 'tools', 'tiktok', 'queue')
shutil.copy(out, os.path.join(tq, f'fp-{sid}-post.mp4'))
open(os.path.join(tq, f'fp-{sid}-post.txt'), 'w').write(tt + '\n')
print('staged', sid, 'social', at)
