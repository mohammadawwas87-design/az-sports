# يبني حلقة «حدث في مثل هذا اليوم» من ep.json + ملفات الصوت: موسيقى في المدخل والمخرج فقط، بلا موسيقى أثناء التعليق
import json,sys,os,subprocess,asyncio,tempfile,urllib.parse,shutil
from playwright.async_api import async_playwright
L=os.path.dirname(os.path.abspath(__file__));EPD=os.path.join(L,sys.argv[1]);ep=json.load(open(EPD+'/ep.json'))
dur=lambda f:float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f]))
V=lambda f:EPD+'/voice/'+f
# الخط الزمني — افتتاح سريع: الشارة تظهر فوراً والصوت يبدأ عند 0.9 ث
ov=0.9; o_end=ov+dur(V(ep['open_voice']))
tl={'open':{'vs':ov,'ve':o_end,'out':o_end+0.15},'cards':[]}
snd=[('intro',0,0.8),('whoosh',.05,.4),('hit',.45,.5),('VOICE:'+ep['open_voice'],ov,1),('whoosh',o_end+.1,.45)]
s=o_end+0.35
for c in ep['cards']:
  vs=s+0.95;vd=dur(V(c['voice']));ve=vs+vd;x=max(ve+0.5,s+4.2)
  tl['cards'].append({'in':s,'out':x,'vs':vs,'vd':vd})
  snd+=[('paper_slide',s+.02,.75),('stamp',s+3.15,.8),('VOICE:'+c['voice'],vs,1),('whoosh',x+.05,.5),('shutter',x+.35,.35)]
  if c.get('home'): snd.append(('pop',s+2.75,.45))
  s=x+0.45
tl['end']=s+0.2;D=tl['end']+5.2
if ep.get('close_voice'):   # جملة ختام اختيارية فوق شارة النهاية، ثم موسيقى المخرج بعدها (لا موسيقى أثناء التعليق)
  cv=tl['end']+0.5;ce=cv+dur(V(ep['close_voice']));D=ce+0.2+5.2
  snd+=[('hit',tl['end']+.1,.55),('VOICE:'+ep['close_voice'],cv,1),('outro',ce+0.2,.9)]
else: snd+=[('hit',tl['end']+.1,.55),('outro',tl['end'],.9)]
ep2=dict(ep);ep2['tl']=tl;ep2['dur']=D
json.dump(ep2,open(EPD+'/timeline.json','w'),ensure_ascii=False,indent=1)
print('duration',round(D,2))
async def shoot():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome');pg=await b.new_page(viewport={'width':1920,'height':1080})
    await pg.goto('file://'+L+'/episode.html#'+urllib.parse.quote(json.dumps(ep2,ensure_ascii=False)));await pg.wait_for_timeout(900)
    if len(sys.argv)>2:
      for t in sys.argv[2:]:
        await pg.evaluate(f'seek({t})');await pg.screenshot(path=f'/tmp/ep_{t}.jpg',type='jpeg',quality=80)
      await b.close();return False
    tmp=tempfile.mkdtemp();n=int(D*30);W=4   # تصوير متوازٍ بأربع صفحات لتسريع البناء
    url='file://'+L+'/episode.html#'+urllib.parse.quote(json.dumps(ep2,ensure_ascii=False))
    async def worker(k):
      q=await b.new_page(viewport={'width':1920,'height':1080});await q.goto(url);await q.wait_for_timeout(900)
      for i in range(k,n,W):
        await q.evaluate(f'seek({i/30})');await q.screenshot(path=f'{tmp}/{i:05d}.jpg',type='jpeg',quality=92)
    await asyncio.gather(*[worker(k) for k in range(W)])
    await b.close()
    subprocess.run(['ffmpeg','-v','error','-y','-framerate','30','-i',f'{tmp}/%05d.jpg','-c:v','libx264','-preset','veryfast','-crf','17','-pix_fmt','yuv420p',EPD+'/video.mp4'],check=True)
    shutil.rmtree(tmp,ignore_errors=True)  # حذف الإطارات المؤقتة حتى لا يمتلئ القرص
    return True
if not asyncio.run(shoot()): sys.exit()
# المزج
ins=[];flt=[];lab=[]
for i,(n,t,v) in enumerate(snd):
  if n.startswith('VOICE:'): f=V(n[6:]); extra=''
  elif n=='intro': f=L+'/../music/intro.mp3'; extra=',atrim=0:2.2,afade=t=out:st=1.3:d=0.9'
  elif n=='outro': f=L+'/../music/outro.mp3'; extra=f',atrim=0:5.2,afade=t=out:st=4.2:d=1'
  else: f=L+'/../sfx/'+n+'.wav'; extra=''
  ins+=['-i',f];ms=int(t*1000);flt.append(f'[{i+1}]aresample=48000,aformat=channel_layouts=stereo{extra},volume={v},adelay={ms}|{ms}[a{i}]');lab.append(f'[a{i}]')
fc=';'.join(flt)+';'+''.join(lab)+f'amix=inputs={len(lab)}:normalize=0,alimiter=limit=0.92,atrim=0:{D:.2f}[a]'
subprocess.run(['ffmpeg','-v','error','-y','-i',EPD+'/video.mp4']+ins+['-filter_complex',fc,'-map','0:v','-map','[a]','-c:v','copy','-c:a','aac','-b:a','192k',EPD+'/final.mp4'],check=True)
print('done',EPD+'/final.mp4')
