# يصنع شرائح الموجز (1080×1350) + فيديو عمودي لتيكتوك من ملف JSON لـ /api/digest
# الاستخدام: python3 render.py <digest.json> <am|pm> <YYYY-MM-DD> <out_dir> [<date_txt>]
import sys,os,json,asyncio,urllib.parse,subprocess
from playwright.async_api import async_playwright
H=os.path.dirname(os.path.abspath(__file__))
src,kind,D,out=sys.argv[1:5]; date_txt=sys.argv[5] if len(sys.argv)>5 else D
d=json.load(open(src,encoding='utf-8')); items=[x for x in d['items'] if x.get('title')][:6]
for x in items:
  sm=str(x.get('summary') or '')
  if len(sm)>170: sm=sm[:170].rsplit(' ',1)[0]+'…'
  x['summary']=sm
assert len(items)>=3,'NOT_ENOUGH_NEWS'
title='موجز الصباح' if kind=='am' else 'موجز المساء'
q='التفاصيل الكاملة لكل خبر' # قانون التفاعل 6 ديسمبر: لا سؤال قبل 100 متابع على إنستغرام
os.makedirs(out,exist_ok=True)
base={'title':title,'date':date_txt,'items':items,'q':q,'hook':os.environ.get('HOOK')=='1'} # HOOK=1: نسخة يوتيوب — الغلاف يفتح بأقوى خبر (قرار 13 ديسمبر 09:40)
slides=[dict(base,slide='cover')]+[dict(base,slide='item',i=i) for i in range(len(items))]+[dict(base,slide='end')]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg=await b.new_page(viewport={'width':1080,'height':1350})
    for k,s in enumerate(slides):
      await pg.goto('file://'+H+'/digest.html?k='+str(k)+'#'+urllib.parse.quote(json.dumps(s,ensure_ascii=False)));await pg.wait_for_timeout(500)
      await pg.screenshot(path=f'{out}/{k+1:02d}.jpg',type='jpeg',quality=90)
    await b.close()
asyncio.run(main())
n=len(slides)
# فيديو تيكتوك: 3.2 ث لكل شريحة مع تلاشٍ، موسيقى خلفية خفيفة، ≤3.8MB
seg=3.2; dur=n*seg
inp=[];flt=[]
for k in range(n): inp+=['-loop','1','-t',str(seg+0.5),'-i',f'{out}/{k+1:02d}.jpg']
chain=f"[0:v]scale=1080:1350,pad=1080:1920:0:285:color=0x140208,format=yuv420p,setsar=1[v0];"
for k in range(1,n): chain+=f"[{k}:v]scale=1080:1350,pad=1080:1920:0:285:color=0x140208,format=yuv420p,setsar=1[v{k}];"
last='v0'; off=seg
for k in range(1,n):
  chain+=f"[{last}][v{k}]xfade=transition=slideleft:duration=0.5:offset={off-0.5:.2f}[x{k}];"; last=f'x{k}'; off+=seg
chain+=f"[{last}]trim=0:{dur:.2f}[vout]"
bed=os.path.join(H,'..','..','tiktok','bed.mp3')
cmd=['ffmpeg','-v','error','-y']+inp+['-stream_loop','-1','-i',bed,'-filter_complex',chain+f";[{n}:a]atrim=0:{dur:.2f},afade=t=out:st={dur-1.2:.2f}:d=1.2,volume=0.6[a]",'-map','[vout]','-map','[a]','-c:v','libx264','-preset','veryfast','-b:v','700k','-maxrate','900k','-bufsize','1800k','-r','30','-c:a','aac','-b:a','96k','-movflags','+faststart',f'{out}/digest.mp4']
subprocess.run(cmd,check=True)
sz=os.path.getsize(f'{out}/digest.mp4')/1048576
print('OK',n,'slides',round(sz,2),'MB')
