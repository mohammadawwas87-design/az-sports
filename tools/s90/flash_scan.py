"""كشف الومضات: لقطات طولها ≤ N إطارات بين قطعين (قاعدة 7). python3 flash_scan.py VIDEO [N=3]"""
import sys,subprocess as sp,numpy as np
V=sys.argv[1]; N=int(sys.argv[2]) if len(sys.argv)>2 else 3
p=sp.Popen(['ffmpeg','-v','error','-i',V,'-vf','scale=96:54','-f','rawvideo','-pix_fmt','bgr24','-'],stdout=sp.PIPE)
prev=None; cuts=[]; i=0
while True:
    b=p.stdout.read(96*54*3)
    if len(b)<96*54*3: break
    f=np.frombuffer(b,np.uint8).astype(np.float32)
    if prev is not None and np.abs(f-prev).mean()>18: cuts.append(i)
    prev=f; i+=1
C=[0]+cuts+[i]
for k in range(1,len(C)-1):
    a,b=C[k],C[k+1]
    # ومضة معزولة: لقطة قصيرة محاطة بلقطتين طويلتين (سلاسل القطع المتتالية = انتقال/غرافيك وليست ومضة)
    if b-a<=N and C[k]-C[k-1]>N and (k+2>=len(C) or C[k+2]-b>N): print(f'flash {b-a} frames at {a/25:.2f}s (frame {a})')
print('cuts',len(cuts),'frames',i)
