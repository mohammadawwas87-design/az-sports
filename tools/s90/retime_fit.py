"""إعادة توقيت لقطة Grok قطعةً قطعة لتطابق إيقاع الصوت: [0,s_on)→[0,a_on) ، [s_on,s_off]→[a_on,a_off] ، والباقي صمت.
python3 retime_fit.py clip.mp4 s_on s_off a_on a_off n_out out.mp4   (بالإطارات، 25/ث)"""
import sys,subprocess as sp,numpy as np,cv2
clip,s_on,s_off,a_on,a_off,n,out=sys.argv[1],*map(int,sys.argv[2:7]),sys.argv[7]
o=sp.run(['ffmpeg','-v','error','-i',clip,'-vf','fps=25,scale=1920:1080:flags=lanczos','-f','rawvideo','-pix_fmt','bgr24','-'],capture_output=True).stdout
F=np.frombuffer(o,np.uint8).reshape(-1,1080,1920,3)
def src(i):
    if i<a_on: return i*s_on/max(a_on,1)
    if i<=a_off: return s_on+(i-a_on)*(s_off-s_on)/max(a_off-a_on,1)
    return s_off+(i-a_off)
p=sp.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','1920x1080','-r','25','-i','-','-c:v','libx264','-crf','14','-preset','veryfast','-pix_fmt','yuv420p',out],stdin=sp.PIPE)
for i in range(n):
    x=min(src(i),len(F)-1); a=int(x); b=min(a+1,len(F)-1); w=x-a
    fr=cv2.addWeighted(F[a],1-w,F[b],w,0) if w>0.01 else F[a]   # مزج خفيف بين إطارين بدل التكرار
    p.stdin.write(fr.tobytes())
p.stdin.close(); p.wait(); print('ok',out,n)
