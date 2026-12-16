# سدّ ثقوب الصمت الرقمي عند نقاط التركيب (قرار اجتماع 16 ديسمبر 06:40): جو الغرفة يُنسخ من أهدأ نافذة قريبة قبل الثقب
# الاستخدام: python3 fix_roomtone.py ../ep04-voice/11-final-sabiri.mp3 ../ep04-voice/12-final-roomtone.flac
import numpy as np,subprocess,sys
SR=48000;src,dst=sys.argv[1],sys.argv[2]
M=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',src,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,np.float32).copy()
z=np.abs(M)<3e-5;d=np.diff(np.r_[0,z.astype(int),0]);st=np.where(d==1)[0];en=np.where(d==-1)[0]
W=int(.15*SR);fade=int(.008*SR);n=0
for a,b in zip(st,en):
    if b-a<int(.01*SR) or a<SR*.5 or b+fade>len(M):continue   # نتجاهل بداية الملف ونهايته
    best=None
    for s in list(range(max(0,a-int(3*SR)),a-W,int(.01*SR)))+list(range(b,min(len(M)-W,b+int(3*SR)),int(.01*SR))):
        w=M[s:s+W];q=np.abs(w)<3e-5
        if np.convolve(q,np.ones(int(.003*SR)),'valid').max()>=int(.003*SR):continue   # نرفض أي نافذة فيها صمت رقمي ≥3 مللي ث
        r=np.sqrt((w**2).mean())
        if best is None or r<best[0]:best=(r,s)
    tone=M[best[1]:best[1]+W];L=b-a+2*fade
    fill=np.tile(tone,L//W+1)[:L].copy();fill[:fade]*=np.linspace(0,1,fade);fill[-fade:]*=np.linspace(1,0,fade)
    seg=slice(a-fade,b+fade);M[seg]=M[seg]+fill;n+=1
    print('%.3f ث: %d مللي ث، جو الغرفة %.1f dBFS'%(a/SR,(b-a)*1000/SR,20*np.log10(best[0])))
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-',dst],input=M.tobytes(),check=True)
print('سُدّ',n,'ثقباً ←',dst)
