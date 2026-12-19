# بنّاء حلقة «حدث في مثل هذا اليوم» بنظام الحدث الواحد (حلقة 20 ديسمبر هي النموذج)
# الاستخدام: python3 build.py <cfg.json> <مجلد عمل>
# cfg: date, day, hook{badge,B,A,hB_n,hB_w,big,bigcap,hookY}, ev{...}, voice_dir
import json,sys,os,shutil,subprocess,re
cfg=json.load(open(sys.argv[1]));W=sys.argv[2];os.makedirs(W,exist_ok=True)
H=os.path.dirname(os.path.abspath(__file__));R=os.path.abspath(os.path.join(H,'../../..'))
X=f'{R}/tools/tiktok';V=f"{R}/tools/otd-voice/{cfg['date']}"
dur=lambda f:float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f],capture_output=True,text=True).stdout)
d1,d2=dur(f'{V}/01.mp3'),dur(f'{V}/02.mp3')
h=cfg['hook'];s=round(0.3+d1+0.3,2);v=round(s+0.3,2);e=cfg['ev']
ev={"y":e['y'],"comp":e['comp'],"title":e['title'],"res":e['res'],"a":e['a'],"b":e['b'],"eq":"–","s":s,"v":v,
    "big":round(v+e['big'],2),"res_t":round(v+e['res_t'],2),"det":[[i,t,round(v+tt,2)] for i,t,tt in e['det']]}
C={"ev":[ev],"close":round(v+d2+0.35,2)};C["total"]=round(C["close"]+5.6,2)
C["hook"]={"C0":0.1,"badge":round(0.3+h['badge'],2),"B":round(0.3+h['B'],2),"A":round(0.3+h['A'],2),"end":s}
t=open(f'{H}/episode.html').read()
t=re.sub(r'const CFG=\{.*?\};\n','const CFG='+json.dumps(C,ensure_ascii=False)+';\n',t,flags=re.S)
D=str(cfg['day'])
rep={'>كأس العالم للأندية</div>':'>'+h['hookY']+'</div>','<span class="d">20</span>':f'<span class="d">{D}</span>',
 '<span class="y" id="sy">2014</span>':f'<span class="y" id="sy">{e["y"]}</span>','<span class="n">1</span></div>':f'<span class="n">{h["big"]}</span></div>',
 'أول لقب عالمي للملكي بنظام البطولة':h['bigcap'],'<span class="n">2014</span><span class="w">مراكش تتوج ريال مدريد ملكا على أندية العالم</span>':f'<span class="n">{h["hB_n"]}</span><span class="w">{h["hB_w"]}</span>',
 '<div class="b">20 ديسمبر</div>':f'<div class="b">{D} ديسمبر</div>','20 ديسمبر… يوم حافل':f'{D} ديسمبر… يوم حافل'}
for a,b in rep.items():
    assert a in t,a; t=t.replace(a,b)
for f in ['bg_clean.jpg']: shutil.copy(f'{H}/../{f}',W)
shutil.copy(f'{X}/fonts/Cairo.ttf',W);shutil.copy(f'{R}/assets/img/logo-wide.png',W)
open(f'{W}/episode.html','w').write(t);json.dump(C,open(f'{W}/cfg.json','w'),ensure_ascii=False)
N=int(C['total']*30)
if len(sys.argv)>3 and sys.argv[3]=='preview':
    ts=sys.argv[4:]
    js=f"""const {{chromium}}=require('playwright');(async()=>{{const b=await chromium.launch();const p=await b.newPage({{viewport:{{width:1920,height:1080}}}});
await p.goto('file://{W}/episode.html');await p.waitForTimeout(800);for(const t of {json.dumps([float(x) for x in ts])}){{await p.evaluate(t=>render(t),t);await p.screenshot({{path:'{W}/p_'+t+'.jpg',type:'jpeg',quality:80}});}}await b.close();}})();"""
    open(f'{W}/shot.js','w').write(js);subprocess.run(['node',f'{W}/shot.js'],check=True,cwd=W);sys.exit()
js=f"""const {{chromium}}=require('playwright');const {{spawn}}=require('child_process');
(async()=>{{const b=await chromium.launch();const p=await b.newPage({{viewport:{{width:1920,height:1080}}}});
await p.goto('file://{W}/episode.html');await p.waitForTimeout(800);
const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','30','-i','-','-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','{W}/ep.mp4']);
for(let i=0;i<{N};i++){{await p.evaluate(t=>render(t),i/30);ff.stdin.write(await p.screenshot({{type:'jpeg',quality:90}}));}}
ff.stdin.end();await new Promise(r=>ff.on('close',r));await b.close();}})();"""
open(f'{W}/rec.js','w').write(js);subprocess.run(['node',f'{W}/rec.js'],check=True,cwd=W)
ms=lambda x:int(x*1000);HH=C['hook']
fc=(f"[0]adelay=300|300[a0];[1]adelay={ms(v)}|{ms(v)}[a1];[2]volume=0.35[s2];[3]adelay={ms(HH['badge'])}|{ms(HH['badge'])},volume=0.35[s3];"
 f"[4]adelay={ms(HH['B']-0.05)}|{ms(HH['B']-0.05)},volume=0.35[s4];[5]adelay={ms(HH['A']-0.05)}|{ms(HH['A']-0.05)},volume=0.3[s5];"
 f"[6]adelay={ms(s-0.05)}|{ms(s-0.05)},volume=0.35[s6];[7]adelay={ms(s+0.1)}|{ms(s+0.1)},volume=0.3[s7];[8]adelay={ms(ev['big']-0.05)}|{ms(ev['big']-0.05)},volume=0.35[s8];"
 f"[9]atrim=0:7,asetpts=PTS-STARTPTS,afade=t=in:d=0.6,afade=t=out:st=4.8:d=0.8,volume=0.35,adelay={ms(C['close'])}|{ms(C['close'])}[m];"
 f"[a0][a1]amix=2:normalize=0,loudnorm=I=-16:TP=-1.5[vo];[vo][s2][s3][s4][s5][s6][s7][s8][m]amix=9:normalize=0,atrim=0:{C['total']},alimiter=limit=0.9[out]")
S=f'{X}/sfx/'
subprocess.run(['ffmpeg','-v','error','-y','-i',f'{V}/01.mp3','-i',f'{V}/02.mp3']+sum([['-i',S+f] for f in ['whoosh_1.mp3','ui_text_hit_2.mp3','whoosh_2.mp3','fx_trailer_boom_2.mp3','whoosh_3.mp3','ui_text_hit_2.mp3','ui_gold_shimmer_2.mp3']],[])+['-i',f'{X}/bed.mp3','-filter_complex',fc,'-map','[out]','-ar','48000','-ac','2',f'{W}/mix.wav'],check=True)
subprocess.run(['ffmpeg','-v','error','-y','-i',f'{W}/ep.mp4','-i',f'{W}/mix.wav','-c:v','copy','-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart',f'{W}/final.mp4'],check=True)
subprocess.run(['ffmpeg','-v','error','-y','-i',f'{W}/final.mp4','-filter_complex',"[0:v]scale=-2:1280,crop=720:1280,boxblur=20:2,eq=brightness=-0.12[bg];[0:v]scale=720:-2[fg];[bg][fg]overlay=0:(H-h)/2,format=yuv420p",
 '-c:v','libx264','-preset','veryfast','-b:v','480k','-maxrate','600k','-bufsize','1200k','-c:a','aac','-b:a','96k','-movflags','+faststart',f'{W}/vert.mp4'],check=True)
subprocess.run(['ffmpeg','-v','error','-y','-i',f'{W}/final.mp4','-c:v','libx264','-preset','veryfast','-b:v','1400k','-maxrate','1700k','-bufsize','3000k','-c:a','aac','-b:a','128k','-movflags','+faststart',f'{W}/yt.mp4'],check=True)
subprocess.run(['ffmpeg','-v','error','-y','-ss',str(ev['res_t']+1.5),'-i',f'{W}/final.mp4','-frames:v','1','-q:v','3',f'{W}/poster.jpg'],check=True)
print('OK',C['total'],{f:os.path.getsize(f'{W}/{f}') for f in ['final.mp4','vert.mp4','yt.mp4','poster.jpg']})
