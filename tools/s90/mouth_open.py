"""فتح الفم عبر الزمن بعد تثبيت الوجه (تتبع منطقة العينين/الأنف). python3 mouth_open.py clip.mp4 [mx my]  (مركز الفم في 1280x704)"""
import sys,subprocess as sp,numpy as np,cv2
f=sys.argv[1]; mx,my=(int(sys.argv[2]),int(sys.argv[3])) if len(sys.argv)>3 else (640,322)
W,H=1280,704
o=sp.run(['ffmpeg','-v','error','-i',f,'-vf',f'scale={W}:{H},fps=25','-f','rawvideo','-pix_fmt','gray','-'],capture_output=True).stdout
A=np.frombuffer(o,np.uint8).reshape(-1,H,W)
tx,ty,tw,th=mx-90,my-150,180,110   # العينان والأنف
T=A[0][ty:ty+th,tx:tx+tw]
mw,mh=110,56
ref=None; out=[]
for fr in A:
  r=cv2.matchTemplate(fr[ty-60:ty+th+60,tx-60:tx+tw+60],T,cv2.TM_CCOEFF_NORMED); _,_,_,(dx,dy)=cv2.minMaxLoc(r); dx-=60; dy-=60
  m=fr[my-mh//2+dy:my+mh//2+dy, mx-mw//2+dx:mx+mw//2+dx].astype(float)
  # فتح الفم ≈ عدد البكسلات الداكنة جداً داخل الفم (التجويف)
  out.append(m)
ref=np.median(np.stack(out[:8]),0)
d=[np.abs(m-ref).mean() for m in out]
mv=[0.0]+[np.abs(out[i]-out[i-1]).mean() for i in range(1,len(out))]
np.save(f+'.motion.npy',np.array(mv))
np.save(f+'.mouth.npy',np.array(d))
for i in range(0,len(d),5):
  seg=d[i:i+5]; print(f'{i/25:5.1f}s '+' '.join(f'{v:4.1f}' for v in seg)+'  '+'#'*int(max(seg)))
