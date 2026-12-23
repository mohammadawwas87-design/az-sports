# شورت يوتيوب عمودي لحلقة الحدث الواحد (مبني على short-2026-12-13-ksa.html)
# python3 build_short.py <cfg.json> <مجلد عمل>
import json,sys,os,shutil,subprocess
c=json.load(open(sys.argv[1]));W=sys.argv[2];os.makedirs(W,exist_ok=True)
H=os.path.dirname(os.path.abspath(__file__));R=os.path.abspath(os.path.join(H,'../../..'));X=f'{R}/tools/tiktok/sfx/'
h=open(f'{H}/../short-2026-12-13-ksa.html').read()
y=c['date'][:4] if 'year' not in c else c['year']
wt=c['WT'];G=c['GOAL']
R_=[('<span class="d">13</span><span class="m">ديسمبر</span><span class="y">1984</span>',f'<span class="d">{c["day"]}</span><span class="m">ديسمبر</span><span class="y">{c["year"]}</span>'),
('<div id="cap">ركلات الترجيح… والحلم الآسيوي</div>',f'<div id="cap">{c["cap"]}</div>'),
('<div class="t">السعودية <i>×</i> إيران</div><div class="s">كأس آسيا · نصف النهائي · سنغافورة 1984</div>',f'<div class="t">{c["card_t"]}</div><div class="s">{c["card_s"]}</div>'),
('<span class="w" id="w1">الأخضر</span> <span class="w" id="w2">في نهائي آسيا</span><br><span class="w" id="w3">لأول مرة</span><small id="w4">السعودية <span class="ltr">1 – 1</span> إيران · ترجيح <span class="ltr">5 – 4</span></small>',
 f'<span class="w" id="w1">{c["w"][0]}</span> <span class="w" id="w2">{c["w"][1]}</span><br><span class="w" id="w3">{c["w"][2]}</span><small id="w4">{c["w"][3]}</small>'),
('fact:9.8,',f'fact:{c["fact"]},'),(', GOAL=5;',f', GOAL={G};'),
('const WT=[9.8,11.4,13.0,14.5], DONE=15.9;',f'const WT={json.dumps(wt[:4])}, DONE={wt[4]};'),
('#d1{display:none}',('#ctr .dg{width:260px}' if G>9 else '#d1{display:none}')+'#dash,#zero{display:none!important}')]
if G>=5: R_.append(('TT.splice(0,TT.length,0.6,1.8,2.95,4.1,5.2);\n','' if G>5 else 'TT.splice(0,TT.length,0.6,1.8,2.95,4.1,5.2);\n'))
else: R_.append(('TT.splice(0,TT.length,0.6,1.8,2.95,4.1,5.2);',f'TT.splice(0,TT.length,...{json.dumps([round(0.6+i*(4.6/(G-1)),2) for i in range(G)] if G>1 else [5.2])});'))
for a,b in R_:
    assert a in h,a[:50]; h=h.replace(a,b)
for f in [f'{H}/../bg_clean.jpg',f'{H}/../rec-short.js',f'{R}/tools/tiktok/fonts/Cairo.ttf',f'{R}/assets/img/logo-wide.png']: shutil.copy(f,W)
open(f'{W}/short.html','w').write(h)
subprocess.run(['node','rec-short.js','585','short.html'],check=True,cwd=W)
s0,s1=c['voice_seg']
subprocess.run(['ffmpeg','-v','error','-y','-i',f"{R}/tools/otd-voice/{c['date']}/02.mp3",'-af',f'atrim={s0}:{s1},asetpts=PTS-STARTPTS,afade=t=in:d=0.05,loudnorm=I=-15:TP=-1.5,aresample=48000','-ac','2',f'{W}/vo.wav'],check=True)
ticks=json.load(open(f'{W}/ticks.json'));A=',aresample=48000,aformat=channel_layouts=stereo'
ins=['-f','lavfi','-t','19.5','-i','anullsrc=r=48000:cl=stereo','-i',f'{W}/vo.wav','-i',X+'fx_trailer_boom_2.mp3','-i',X+'audio_logo_2.mp3']
fc=f"[1]adelay=5600|5600[vo];[2]volume=0.45{A},adelay=5150|5150[b];[3]volume=0.4{A},adelay=18000|18000[l];";lab=[]
for i,t in enumerate(ticks):
    ins+=['-i',X+'ui_text_hit_2.mp3'];ms=int(t*1000);fc+=f"[{4+i}]atrim=0:0.25,volume={0.3 if i>=len(ticks)-3 else 0.12}{A},adelay={ms}|{ms}[t{i}];";lab.append(f'[t{i}]')
for j,t in enumerate(wt):
    ins+=['-i',X+'ui_gold_shimmer_2.mp3'];ms=int(t*1000);fc+=f"[{4+len(ticks)+j}]atrim=0:0.6,volume=0.12{A},adelay={ms}|{ms}[p{j}];";lab.append(f'[p{j}]')
fc+="[0][vo][b][l]"+''.join(lab)+f"amix={4+len(lab)}:normalize=0:duration=first,alimiter=limit=0.9[out]"
subprocess.run(['ffmpeg','-v','error','-y']+ins+['-filter_complex',fc,'-map','[out]','-ar','48000','-ac','2',f'{W}/mix.wav'],check=True)
subprocess.run(['ffmpeg','-v','error','-y','-i',f'{W}/video.mp4','-i',f'{W}/mix.wav','-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','160k','-t','19.5','-movflags','+faststart',f'{W}/short.mp4'],check=True)
# بطاقة الجسر (اجتماع 23 ديسمبر 09:40): "bridge": true في cfg فقط حين يوجد طويل مطابق للقصة يُربط بـ Related video
if c.get('bridge'):
    shutil.copy(f'{H}/bridge_card.html',W)
    js="const{chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});await p.goto('file://'+process.argv[1]+'/bridge_card.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);await p.screenshot({path:process.argv[1]+'/bridge.png'});await b.close()})()"
    subprocess.run(['node','-e',js,W],check=True,cwd=W)
    os.replace(f'{W}/short.mp4',f'{W}/short_main.mp4')
    BD=2.5
    subprocess.run(['ffmpeg','-v','error','-y','-i',f'{W}/short_main.mp4','-loop','1','-t',str(BD),'-i',f'{W}/bridge.png',
        '-f','lavfi','-t',str(BD),'-i','anullsrc=r=48000:cl=stereo','-filter_complex',
        f"[0:v]fps=30,format=yuv420p,setsar=1[a];[1:v]scale=1080:1920,fps=30,format=yuv420p,setsar=1,fade=t=in:st=0:d=0.2[b];[a][0:a][b][2:a]concat=n=2:v=1:a=1[v][au]",
        '-map','[v]','-map','[au]','-c:v','libx264','-preset','veryfast','-crf','18','-c:a','aac','-b:a','160k','-movflags','+faststart',f'{W}/short.mp4'],check=True)
print('OK',os.path.getsize(f'{W}/short.mp4'))
