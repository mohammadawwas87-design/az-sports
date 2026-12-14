"""مخطط القص: من نتائج lipqa يحدد أجزاء الثانية التي تُحذف (صورة+صوت) حتى يفتح الفم مع أول صوت ويغلق مع آخره.
- قبل الكلام: الإطارات التي يفتح فيها الفم بلا صوت داخل لقطة MCU تُحذف (الصمت يقصر قليلاً).
- بعد الكلام: من الإطار الثاني بعد آخر صوت حتى نهاية اللقطة يُحذف إن كان الفم مفتوحاً (القطع يأتي فور الإغلاق).
python3 trim_plan.py lipqa.json lines.json segs.json OUT.json"""
import sys,json,numpy as np
R=json.load(open(sys.argv[1])); L={l['id']:l for l in json.load(open(sys.argv[2]))}; S={s[0]:s for s in json.load(open(sys.argv[3]))}
OPEN=0.05; plan=[]
for k,v in R.items():
    t0=L[k]['t0']; o=np.array([x if x is not None else 0 for x in v['open']]); s=np.array(v['speech'])
    if not s.any(): continue
    on=int(np.argmax(s>0)); off=int(len(s)-1-np.argmax(s[::-1]>0))
    shot0=S[k][1]; shot1=S[k][3]
    i0=int(round((shot0-t0)*25))
    # قبل الكلام: أول فتح متصل حتى on
    j=on-1
    while j>=i0 and o[j]>OPEN: j-=1
    if on-1-j>=2 and j>=i0:        # إطارات مفتوحة بلا صوت: j+1 .. on-1
        a=t0+(j+1)/25; b=t0+(on-0.5)/25
        plan.append(dict(id=k,kind='قبل الكلام',a=round(a,3),b=round(b,3),frames=on-1-j))
    # بعد الكلام
    tail=[i for i in range(off+1,len(o)) if o[i]>OPEN and t0+i/25<shot1]
    if len(tail)>=2:
        a=t0+(off+1.5)/25; b=shot1
        if b-a>0.03: plan.append(dict(id=k,kind='بعد الكلام',a=round(a,3),b=round(b,3),frames=int(round((b-a)*25))))
plan.sort(key=lambda p:p['a'])
json.dump(plan,open(sys.argv[4],'w'),ensure_ascii=False,indent=1)
for p in plan: print(p)
print('total removed %.2fs'%sum(p['b']-p['a'] for p in plan))
