#!/usr/bin/env python3
"""يجهّز حلقة «توقعات الجماهير» مبنية مسبقاً للنشر المؤجل:
الموقع (assets/channel/fp + episodes.json بموعد قبل السوشال بساعة)، طابور إنستغرام (reel + story)،
وطابور تيك توك/يوتيوب (tools/tiktok/queue/fp-<id>.mp4 + .txt).
الاستعمال: python3 stage.py specs/<id>.json   (بعد build.py)"""
import json, os, shutil, sys, datetime as dt
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
spec = json.load(open(sys.argv[1])); sid = spec['id']
DAYS = ['الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد']
MON = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
U = lambda s: dt.datetime.fromisoformat(s.replace('Z', '+00:00'))
ko = U(spec['kickoff']) + dt.timedelta(hours=4); pub = U(spec['publish'])
h12 = ko.hour % 12 or 12; ampm = 'ص' if ko.hour < 12 else 'م'
# بعد منتصف الليل (قرار جولة الفريق 8 ديسمبر 00:35): «ليلة الثلاثاء على الأربعاء 8–9 ديسمبر» بدل «الأربعاء 9 ديسمبر» حتى لا يظنها المشاهد بعد يوم كامل
pv = ko - dt.timedelta(days=1)
when = (f"ليلة {DAYS[pv.weekday()]} على {DAYS[ko.weekday()]} {pv.day}–{ko.day} {MON[ko.month-1]} · {h12}:{ko.minute:02d} {ampm} بتوقيت الإمارات" if ko.hour < 4 else
        f"{DAYS[ko.weekday()]} {ko.day} {MON[ko.month-1]} · {h12}:{ko.minute:02d} {ampm} بتوقيت الإمارات")
H, A, p = spec['home'], spec['away'], spec['pct']
comp = spec['comp'] + (' · ديربي ' + spec['ctxB'] if spec.get('hookA') == 'الديربي' else '')
out = os.path.join(HERE, 'out')
files = {f'{sid}-pre-v.mp4': f'{sid}-pre-v.mp4', f'{sid}-pre.mp4': f'{sid}-pre.mp4', f'{sid}-pre.jpg': f'{sid}-pre.jpg'}
fp = os.path.join(ROOT, 'assets', 'channel', 'fp')
for a in files: shutil.copy(os.path.join(out, a), os.path.join(fp, files[a]))
# الموقع
ep_p = os.path.join(fp, 'episodes.json'); ep = json.load(open(ep_p))
ep['episodes'] = [e for e in ep['episodes'] if e['id'] != sid + '-pre']
site_pub = (pub - dt.timedelta(hours=1) + dt.timedelta(hours=4)).strftime('%Y-%m-%dT%H:%M:%S+04:00')
ep['episodes'].insert(0, {
    "id": sid + '-pre', "date": sid[:10], "publish": site_pub, "kind": "قبل المباراة",
    "title": f"توقعات الجماهير: {H['name']} × {A['name']}", "match": f"{comp} · {when}",
    "file": f"assets/channel/fp/{sid}-pre.mp4", "poster": f"assets/channel/fp/{sid}-pre.jpg", "duration": "28 ثانية",
    "items": [f"فوز {H['name']} {p['h']}%", f"تعادل {p['x']}%", f"فوز {A['name']} {p['a']}%", f"{spec['votes']} (Sofascore)"]})
ep['episodes'].sort(key=lambda e: e['publish'], reverse=True)
json.dump(ep, open(ep_p, 'w'), ensure_ascii=False, indent=1)
tags = ' '.join(['#توقعات_الجماهير'] + H['tags'] + A['tags'] + ['#' + spec['comp'].replace(' ', '_'), '#AZSPORT'])
body = (f"🔮 توقعات الجماهير | {H['name']} × {A['name']}\n🏆 {comp}\n🗓 {when}\n\n"
        f"{spec['votes']} قالوا كلمتهم… {H['name']} {p['h']}% · تعادل {p['x']}% · {A['name']} {p['a']}%\n🔗 azsport.net\n\n")
ig_cap = body + "🔔 تابع @azsportnet ليصلك توقع كل مباراة كبرى قبل انطلاقها\n\n" + tags
tt_cap = body + "👇 وإنت؟ مين بيفوز؟ اكتب توقعك بالتعليقات\n\n" + tags
# إنستغرام
q_p = os.path.join(ROOT, 'tools', 'social', 'ig-queue.json'); q = json.load(open(q_p))
key = 'fp-' + sid; q = [i for i in q if not i.get('id', '').startswith(key + '-pre')]
at = pub.strftime('%Y-%m-%dT%H:%M:%SZ'); url = f"/assets/channel/fp/{sid}-pre-v.mp4"
q += [{"id": key + '-pre-reel', "at": at, "type": "reel", "url": url, "caption": ig_cap, "manual": True, "via": "phone"},
      {"id": key + '-pre-story', "at": at, "type": "story", "url": url, "manual": True, "via": "phone"}]
json.dump(q, open(q_p, 'w'), ensure_ascii=False, indent=1)
# تيك توك + يوتيوب Shorts
tq = os.path.join(ROOT, 'tools', 'tiktok', 'queue')
shutil.copy(os.path.join(out, f'{sid}-pre-v.mp4'), os.path.join(tq, f'fp-{sid}.mp4'))
open(os.path.join(tq, f'fp-{sid}.txt'), 'w').write(tt_cap + '\n')
print(sid, 'site', site_pub, 'social', at)
