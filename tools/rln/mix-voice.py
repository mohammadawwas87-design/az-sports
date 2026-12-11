import subprocess
Y0,DY=10.4,0.8;TRI=Y0+7*DY+0.2;FACT=17.3;END=21.6;D=23
ev=[('fx_trailer_boom_2.mp3',0.05,0.6),('whoosh_2.mp3',3.3,0.3),('ui_glass_swoosh_1.mp3',9.7,0.25)]
ev+=[('ui_text_hit_2.mp3',Y0+i*DY,0.3) for i in range(7)]
ev+=[('ui_gold_shimmer_2.mp3',TRI,0.35),('fx_trailer_boom_2.mp3',FACT,0.5),('audio_logo_2.mp3',END,0.55)]
vo=[('v01.mp3',0.15),('v02.mp3',3.45),('v03.mp3',10.45),('v04.mp3',17.45)]
ins=['-i','video.mp4','-stream_loop','-1','-i','bed.mp3'];fl=[f'[1:a]atrim=0:{D},afade=t=in:d=0.4,afade=t=out:st={D-0.8}:d=0.8,volume=0.07[b]'];lab=['[b]'];k=2
for f,t,v in ev:
  ins+=['-i',f];fl.append(f'[{k}:a]adelay={int(t*1000)}|{int(t*1000)},volume={v}[x{k}]');lab.append(f'[x{k}]');k+=1
for f,t in vo:
  ins+=['-i',f];fl.append(f'[{k}:a]aresample=48000,pan=stereo|c0=c0|c1=c0,highpass=f=80,acompressor=threshold=0.1:ratio=3,adelay={int(t*1000)}|{int(t*1000)},volume=1.6[x{k}]');lab.append(f'[x{k}]');k+=1
fl.append(''.join(lab)+f'amix=inputs={len(lab)}:normalize=0,alimiter=limit=0.95,atrim=0:{D}[a]')
subprocess.run(['ffmpeg','-v','error','-y',*ins,'-filter_complex',';'.join(fl),'-map','0:v','-map','[a]','-c:v','libx264','-preset','slow','-b:v','1100k','-maxrate','1300k','-bufsize','2600k','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k','-t',str(D),'-movflags','+faststart','rln-egypt-vo.mp4'],check=True)
