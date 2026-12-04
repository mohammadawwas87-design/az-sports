# نسخة تيكتوك/انستغرام العمودية لحلقة «حدث في مثل هذا اليوم»: 720×1280، ≤ 3.8MB (حد أداة الرفع)، + ملف الوصف
# الاستخدام: python3 social.py ../episodes/ep1204 2026-12-04 <مجلد الطابور: az-sports/tools/tiktok/queue>
import json,sys,os,subprocess
EPD,DATE,Q=sys.argv[1],sys.argv[2],sys.argv[3]
ep=json.load(open(EPD+'/ep.json'));src=EPD+'/final.mp4'
D=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',src]))
out=os.path.join(Q,f'otd-{DATE}.mp4');AB=48;budget=3.6*8*1024/D;vb=int(budget-AB-6)
fc="[0:v]split[a][b];[a]scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,boxblur=20:2,eq=brightness=-0.08[bg];[b]crop=1350:1080:285:0,scale=720:576[fg];[bg][fg]overlay=0:352,hqdn3d=4:3:6:4,fps=24"
base=['ffmpeg','-v','error','-y','-i',src,'-filter_complex',fc,'-c:v','libx264','-preset','slow','-b:v',f'{vb}k','-passlogfile','/tmp/otdsocial']
subprocess.run(base+['-pass','1','-an','-f','null','/dev/null'],check=True)
subprocess.run(base+['-pass','2','-c:a','aac','-b:a',f'{AB}k','-ac','1','-movflags','+faststart',out],check=True)
sz=os.path.getsize(out)/1024/1024;assert sz<=3.8,f'too big {sz:.2f}MB'
ar=lambda s:str(s)
day=f"{ep['day']} {ep['month']}"
years=' • '.join(str(c['year']) for c in ep['cards'])
cap=f"""📜 حدث في مثل هذا اليوم | {day}
{ep['hook']}
🗓️ {years}
⚽ القصة كاملة على azsport.net

👇 {ep.get('question','وين كنت وقتها؟ وأي لحظة فيهم بتتذكرها؟ احكيلنا بالتعليقات')}

#حدث_في_مثل_هذا_اليوم #في_مثل_هذا_اليوم #{ep['day']}_{ep['month']} #تاريخ_كرة_القدم #ذاكرة_الكرة {' '.join(ep.get('tags',[]))} #كرة_القدم #football #OnThisDay #AZSPORT #ازسبورت"""
cap=' '.join(cap.split(' ')).replace('  ',' ')
open(os.path.join(Q,f'otd-{DATE}.txt'),'w').write(cap+'\n')
print('OK',out,f'{sz:.2f}MB');print(cap)
