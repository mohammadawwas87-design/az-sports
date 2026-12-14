"""مقطع فحص مرقّم الإطارات لإرساله لجيمناي (صوت + رقم إطار أصفر). python3 mk_check.py VIDEO t0 dur OUT.mp4"""
import sys,subprocess as sp
V,t0,d,out=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]),sys.argv[4]
sp.run(['ffmpeg','-v','error','-y','-ss',f'{t0:.3f}','-t',f'{d:.3f}','-i',V,'-vf',"drawtext=text='%{eif\\:(t)*25\\:d}':x=20:y=20:fontsize=48:fontcolor=yellow:borderw=3",'-c:v','libx264','-crf','20','-preset','veryfast','-c:a','aac',out],check=True)
print(out)
