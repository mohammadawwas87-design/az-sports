"""فحص فم كل مقطع MCU إطاراً إطاراً: صفحات مقرّبة للفم + مقاييس (حدة، زهري، قفزة). python3 qa_mouth.py v11.mp4 v11_segs.json qa/"""
import sys,json,subprocess as sp,numpy as np,cv2
V,SJ,OUT=sys.argv[1:4]
cas=cv2.CascadeClassifier(__import__('os').path.join(__import__('os').path.dirname(__file__),'haar_face.xml'))
def frames(t0,t1,w=1920,h=1080):
    o=sp.run(['ffmpeg','-v','error','-ss',f'{t0:.3f}','-t',f'{t1-t0:.3f}','-i',V,'-vf','fps=25','-f','rawvideo','-pix_fmt','bgr24','-'],capture_output=True).stdout
    return np.frombuffer(o,np.uint8).reshape(-1,h,w,3)
rep={}
for sid,s,sw,e in json.load(open(SJ)):
    A=frames(sw-0.12,e+0.12)
    g=cv2.cvtColor(A[len(A)//2],cv2.COLOR_BGR2GRAY)
    f=cas.detectMultiScale(g,1.1,5,minSize=(150,150))
    x,y,w,h=max(f,key=lambda r:r[2]*r[3]) if len(f) else (760,250,400,400)
    mx,my=x+w//2,y+int(h*0.80); cw,ch=int(w*0.62),int(h*0.36)
    crops=[a[my-ch//2:my+ch//2, mx-cw//2:mx+cw//2] for a in A]
    sharp=np.array([cv2.Laplacian(cv2.cvtColor(c,cv2.COLOR_BGR2GRAY),cv2.CV_64F).var() for c in crops])
    hsv=[cv2.cvtColor(c,cv2.COLOR_BGR2HSV) for c in crops]
    # «زهري» داخل الفم: درجة لون وردية فاتحة في وسط القص
    pink=np.array([((hh[...,0]>=165)|(hh[...,0]<=8))[ch//4:3*ch//4, cw//4:3*cw//4].mean()*((hh[...,1]>60)&(hh[...,2]>150))[ch//4:3*ch//4, cw//4:3*cw//4].mean() for hh in hsv])
    jump=np.r_[0,[np.abs(crops[i].astype(int)-crops[i-1]).mean() for i in range(1,len(crops))]]
    med=np.median(sharp)
    flags=[i for i in range(len(crops)) if sharp[i]<0.55*med or jump[i]>2.2*np.median(jump[1:])+4]
    rep[sid]=dict(t0=round(sw-0.12,2),n=len(crops),mouth=[int(mx),int(my),cw,ch],sharp_med=round(float(med),1),flags=flags,
                  low_sharp=[i for i in range(len(crops)) if sharp[i]<0.55*med],jumps=[i for i in range(len(crops)) if jump[i]>2.2*np.median(jump[1:])+4])
    # صفحة: 10 إطارات في الصف، رقم الإطار، إطار أحمر حول المعلَّم
    tiles=[]
    for i,c in enumerate(crops):
        t=cv2.resize(c,(320,int(320*ch/cw)))
        if i in flags: cv2.rectangle(t,(0,0),(t.shape[1]-1,t.shape[0]-1),(0,0,255),4)
        cv2.putText(t,str(i),(6,26),cv2.FONT_HERSHEY_SIMPLEX,0.9,(0,255,255),2)
        tiles.append(t)
    while len(tiles)%10: tiles.append(np.zeros_like(tiles[0]))
    rows=[np.hstack(tiles[r:r+10]) for r in range(0,len(tiles),10)]
    cv2.imwrite(f'{OUT}/{sid}.jpg',np.vstack(rows),[cv2.IMWRITE_JPEG_QUALITY,85])
    print(sid,rep[sid]['n'],'flags',flags)
json.dump(rep,open(f'{OUT}/report.json','w'),indent=1)
