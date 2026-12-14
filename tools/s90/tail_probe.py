"""قياس الفم في نافذة زمنية (ذيل صامت): حجم الوجه + فتح الفم لكل إطار. python3 tail_probe.py VIDEO t0 t1"""
import sys,subprocess as sp,numpy as np,cv2,dlib,face_recognition_models as frm
V,t0,t1=sys.argv[1],float(sys.argv[2]),float(sys.argv[3])
det=dlib.get_frontal_face_detector(); pred=dlib.shape_predictor(frm.pose_predictor_model_location())
o=sp.run(['ffmpeg','-v','error','-ss',f'{t0:.3f}','-t',f'{t1-t0:.3f}','-i',V,'-f','rawvideo','-pix_fmt','bgr24','-'],capture_output=True).stdout
F=np.frombuffer(o,np.uint8).reshape(-1,1080,1920,3)
res=[]
for f in F:
    g=cv2.cvtColor(f,cv2.COLOR_BGR2GRAY); d=det(g,1)
    if not d: res.append(None); continue
    r=max(d,key=lambda r:r.area()); s=pred(g,r); P=np.array([(s.part(k).x,s.part(k).y) for k in range(68)],float)
    io=np.linalg.norm(P[36:42].mean(0)-P[42:48].mean(0))
    op=np.mean([np.linalg.norm(P[a]-P[b]) for a,b in ((61,67),(62,66),(63,65))])/io
    res.append((round(r.width()),round(op,3)))
print(res)
