import subprocess
Y0,DY=7.2,0.8;TRI=Y0+7*DY+0.2;FACT=14.0;END=16.5
ev=[('fx_trailer_boom_2.mp3',0.05,0.9),('whoosh_2.mp3',2.0,0.5),('ui_glass_swoosh_1.mp3',6.5,0.4)]
ev+=[('ui_text_hit_2.mp3',Y0+i*DY,0.55) for i in range(7)]
ev+=[('ui_gold_shimmer_2.mp3',TRI,0.6),('riser_2.mp3',FACT-1.6,0.35),('fx_trailer_boom_2.mp3',FACT,0.8),('audio_logo_2.mp3',END,0.7)]
ins=['-i','video.mp4','-stream_loop','-1','-i','bed.mp3'];fl=['[1:a]atrim=0:18,afade=t=in:d=0.4,afade=t=out:st=17.2:d=0.8,volume=0.16[b]'];lab=['[b]']
for k,(f,t,v) in enumerate(ev):
  ins+=['-i',f];i=k+2;fl.append(f'[{i}:a]adelay={int(t*1000)}|{int(t*1000)},volume={v}[e{k}]');lab.append(f'[e{k}]')
fl.append(''.join(lab)+f'amix=inputs={len(lab)}:normalize=0,alimiter=limit=0.95,atrim=0:18[a]')
subprocess.run(['ffmpeg','-v','error','-y',*ins,'-filter_complex',';'.join(fl),'-map','0:v','-map','[a]','-c:v','libx264','-preset','slow','-b:v','1350k','-maxrate','1600k','-bufsize','3000k','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k','-t','18','-movflags','+faststart','rln-egypt.mp4'],check=True)
