"""شعارات MATCHDAY عالية الدقة (قرار 12 ديسمبر).
1) python3 hd_crests.py js '["اسم1","اسم2"]'   → يطبع سكربت JS
   شغّله في تبويب azsport.net (Chrome) — يبحث عن رقم كل فريق في /api/search ثم يجلب شعاره من media.api-sports.io (يسمح CORS)
   أو من fotmob عبر مطابقة الاسم، ويحمّل ملفاً واحداً hd_crests.json إلى Downloads.
   الأسماء غير المطابقة تُطبع في النتيجة: صحّحها يدوياً بإضافة {"الاسم": رقم_fotmob} في الوسيط الثالث.
2) python3 hd_crests.py load /mnt/user-data/uploads/Downloads/hd_crests.json  → يحفظ crests_hd/<الاسم>.png
   راجع الشعارات بصرياً (ورقة preview) قبل البناء — أسماء متشابهة (النصر السعودي/الإماراتي) قد تُطابق خطأً.
"""
import sys, json, base64, pathlib
HERE = pathlib.Path(__file__).resolve().parent
FIX = {'النصر': 101918, 'بوروسيا دورتموند': 9789, 'رايو فاليكانو': 8370, 'لايبزيج': 178475, 'مالاجا': 9864}
if sys.argv[1] == 'js':
    names = json.loads(sys.argv[2]); fix = {**FIX, **(json.loads(sys.argv[3]) if len(sys.argv) > 3 else {})}
    print('''const names=%s, fix=%s;
const N=s=>s.replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/غ/g,'ج').replace(/\\s+/g,'');
const ids={},miss=[];for(const n of names){if(fix[n]){ids[n]=fix[n];continue}
 const T=((await fetch('/api/search?q='+encodeURIComponent(n)).then(r=>r.json())).teams)||[];
 const h=T.find(t=>N(t[2]||'')==N(n))||T.find(t=>N(t[2]||'').includes(N(n))||N(n).includes(N(t[2]||'x')));h?ids[n]=h[0]:miss.push(n)}
const out={};for(const [n,id] of Object.entries(ids)){
 // fotmob لا يسمح CORS من azsport: نستخدم بروكسي الصور في الموقع إن وُجد، وإلا تُعاد القائمة لتُجلب من تبويب fotmob
 try{const b=await fetch('https://images.fotmob.com/image_resources/logo/teamlogo/'+id+'.png').then(r=>r.blob());out[n]=await new Promise(ok=>{const f=new FileReader();f.onload=()=>ok(f.result);f.readAsDataURL(b)})}catch(e){out[n]=id}}
const pend=Object.fromEntries(Object.entries(out).filter(([k,v])=>typeof v=='number'));
if(Object.keys(pend).length&&location.host!='images.fotmob.com'){window._pend=pend;'PENDING_FOTMOB '+JSON.stringify(pend)+' MISS '+JSON.stringify(miss)}
else{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(out)]));a.download='hd_crests.json';document.body.appendChild(a);a.click();'DOWNLOADED '+Object.keys(out).length+' MISS '+JSON.stringify(miss)}''' % (json.dumps(names, ensure_ascii=False), json.dumps(fix, ensure_ascii=False)))
elif sys.argv[1] == 'load':
    d = json.load(open(sys.argv[2])); (HERE / 'crests_hd').mkdir(exist_ok=True)
    from PIL import Image
    ok = []
    for n, v in d.items():
        if isinstance(v, str) and v.startswith('data:'):
            p = HERE / 'crests_hd' / f'{n}.png'; p.write_bytes(base64.b64decode(v.split(',', 1)[1])); ok.append(p)
    W = Image.new('RGBA', (110 * max(1, len(ok)), 130), '#333')
    for i, p in enumerate(ok): im = Image.open(p).convert('RGBA').resize((100, 100)); W.paste(im, (i * 110 + 5, 5), im)
    W.save('/tmp/hd_preview.png'); print('SAVED', len(ok), 'preview /tmp/hd_preview.png')
