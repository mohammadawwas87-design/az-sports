#!/usr/bin/env python3
"""يبني حلقة «توقعات الجماهير» كاملة من spec واحد (القالب المعتمد ح2 v3/النهائية، 28.1 ث، 1080×1920).
الاستعمال: python3 build.py specs/<id>.json [out.mp4]
- يرسم الغرافيك (render.js) ثم يركّب: خطّاف 3 ث · رائد الافتتاح 3 ث · رائد التسليم 2.6 ث + الكرة · المواجهة/السؤال/الكشف 15.3 ث (+الكرة قبل الكشف) · رائد الختام 2.2 ث · الشعار 2 ث.
- الصوت: مزيج الحلقة النهائية المعتمدة نفسه (التسجيلات الثابتة + المؤثرات على نفس التوقيتات) لأن التوقيتات متطابقة.
- يرفض البناء إن لم تكن النسب موجودة (لا نسب مختلقة)."""
import json,subprocess,sys,os,tempfile
HERE=os.path.dirname(os.path.abspath(__file__)); EP=os.path.join(HERE,'..','fp-ep02')
spec_p=sys.argv[1]; spec=json.load(open(spec_p))
if not spec.get('pct'): sys.exit('لا نسب في spec: لا بناء')
# توحيد الأسماء (الأولوية 6): تهجئة مخالفة للقاموس تمنع البناء والنشر
if subprocess.run([sys.executable,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','names-lint.py'),spec_p]).returncode: sys.exit('مخالفة تسمية: لا بناء')
p=spec['pct']; assert p['h']+p['x']+p['a']==100, 'مجموع النسب ليس 100'
out=sys.argv[2] if len(sys.argv)>2 else os.path.join(HERE,'out',spec['id']+'-pre-v.mp4')
os.makedirs(os.path.dirname(out),exist_ok=True)
W=tempfile.mkdtemp(prefix='fp_'); 
subprocess.run(['node',os.path.join(HERE,'render.js'),spec_p,W],check=True,cwd=HERE)
R=os.path.join(EP,'raed')
# معالجة رائد: إطار 3:4 مكبّر Lanczos + حدّة خفيفة + خفض الأزرق + دفء، فوق خلفية من اللقطة نفسها مموّهة، وإطار ذهبي
RAED=("[{i}:v]trim=start={ss}:duration={d},setpts=PTS-STARTPTS,fps=30,split[r{n}a][r{n}b];"
 "[r{n}a]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=28:2,eq=brightness=-0.22:saturation=0.8[bg{n}];"
 "[r{n}b]crop=ih*3/4:ih,scale=1080:1440:flags=lanczos,unsharp=5:5:0.45,colorbalance=bs=-0.10:bm=-0.06:rm=0.05:rh=0.03,eq=saturation=0.95,"
 "drawbox=x=0:y=0:w=iw:h=ih:color=0xC9A24A@0.95:t=5[fg{n}];"
 "[bg{n}][fg{n}]overlay=0:240[rc{n}];[rc{n}][{o}:v]overlay=0:0:shortest=1,format=yuv420p,setsar=1[s{n}]")
inputs=['-framerate','30','-i',f'{W}/hook/f%04d.jpg',
 '-i',f'{R}/raed-1-opening.mp4','-framerate','30','-i',f'{W}/ovlopen/f%04d.png',
 '-i',f'{R}/raed-2-handoff.mp4','-framerate','30','-i',f'{W}/ovlhand/f%04d.png',
 '-framerate','30','-i',f'{W}/main/f%04d.jpg',
 '-i',f'{R}/raed-3-closing.mp4','-framerate','30','-i',f'{W}/ovlcta/f%04d.png',
 '-framerate','30','-i',f'{W}/end/f%04d.jpg',
 '-i',os.path.join(EP,'ball-transition.mp4'),
 '-i',os.path.join(EP,'fp-ep02-raed-final.mp4')]
fc=["[0:v]fps=30,format=yuv420p,setsar=1[s0]",
 RAED.format(i=1,ss=0.2,d=3.0,n=1,o=2),
 RAED.format(i=3,ss=1.0,d=2.6,n=2,o=4),
 "[5:v]fps=30,format=yuv420p,setsar=1[s3]",
 RAED.format(i=6,ss=3.8,d=2.2,n=4,o=7),
 "[8:v]fps=30,format=yuv420p,setsar=1[s5]",
 "[s0][s1][s2][s3][s4][s5]concat=n=6:v=1:a=0[base]",
 # الكرة: قبل القطع إلى البطاقات (8.6 ث) وقبل الكشف (8.6+5.8=14.4 ث)
 "[9:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,colorkey=0x000000:0.025:0.05,format=yuva420p,split[b1][b2]",
 "[b1]setpts=PTS-STARTPTS+6.87/TB[bb1]","[b2]setpts=PTS-STARTPTS+12.67/TB[bb2]",
 "[base][bb1]overlay=0:0:eof_action=pass[v1]","[v1][bb2]overlay=0:0:eof_action=pass,format=yuv420p[v]"]
cmd=['ffmpeg','-v','error','-y',*inputs,'-filter_complex',';'.join(fc),'-map','[v]','-map','10:a',
 '-c:v','libx264','-preset','veryfast','-crf','21','-c:a','aac','-b:a','160k','-t','28.1','-movflags','+faststart',out]
subprocess.run(cmd,check=True)
# نسخة الموقع الأفقية 1920×1080 (العمودي في الوسط فوق خلفية منه مموّهة) + البوستر من شاشة المواجهة
hz=out.replace('-pre-v.mp4','-pre.mp4'); po=out.replace('-pre-v.mp4','-pre.jpg')
subprocess.run(['ffmpeg','-v','error','-y','-i',out,'-filter_complex',
 '[0:v]split[a][b];[a]scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,boxblur=30:2,eq=brightness=-0.25[bg];[b]scale=-2:1080[fg];[bg][fg]overlay=(W-w)/2:0,format=yuv420p[v]',
 '-map','[v]','-map','0:a','-c:v','libx264','-preset','veryfast','-crf','23','-c:a','copy','-movflags','+faststart',hz],check=True)
subprocess.run(['ffmpeg','-v','error','-y','-ss','10','-i',hz,'-frames:v','1','-q:v','3',po],check=True)
print(out); print(hz); print(po)
