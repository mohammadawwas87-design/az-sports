"""مطابقة لقطة Grok مع صوت الجملة: يحسب فتح الفم في اللقطة (dlib) ويبحث عن نقطة البداية raw_from التي تجعل الفم مغلقاً في الصمت ويتكلم مع الصوت.
python3 grok_fit.py clip.mp4 speech_mask.json  (speech_mask: {"fps":25,"mask":[0,0,1,...]} لنافذة اللقطة)
يطبع أفضل raw_from ونسبة التطابق، ويحفظ clip.open.npy"""
import sys,json,subprocess as sp,numpy as np,cv2,dlib,face_recognition_models as frm
clip,mj=sys.argv[1:3]; M=np.array(json.load(open(mj))['mask'],bool)
det=dlib.get_frontal_face_detector(); pred=dlib.shape_predictor(frm.pose_predictor_model_location())
o=sp.run(['ffmpeg','-v','error','-i',clip,'-vf','fps=25,scale=1920:1080','-f','rawvideo','-pix_fmt','bgr24','-'],capture_output=True).stdout
F=np.frombuffer(o,np.uint8).reshape(-1,1080,1920,3); op=[]; rect=None
for i,f in enumerate(F):
    g=cv2.cvtColor(f,cv2.COLOR_BGR2GRAY)
    if rect is None or i%15==0:
        d=det(cv2.resize(g,(960,540)),0)
        if len(d): r=max(d,key=lambda r:r.area()); rect=dlib.rectangle(r.left()*2,r.top()*2,r.right()*2,r.bottom()*2)
    s=pred(g,rect); P=np.array([(s.part(k).x,s.part(k).y) for k in range(68)],float)
    io=np.linalg.norm(P[36:42].mean(0)-P[42:48].mean(0)); op.append(np.mean([np.linalg.norm(P[a]-P[b]) for a,b in ((61,67),(62,66),(63,65))])/io)
op=np.array(op); np.save(clip+'.open.npy',op)
mv=np.r_[0,np.abs(np.diff(op))]          # حركة الفم
talk=(op>0.05)|(mv>0.02)
n=len(M); best=None
for k in range(0,len(op)-n+1):
    t=talk[k:k+n]; sc=(t&M).sum()+((~t)&(~M)).sum()*1.0
    # عقوبة إضافية لفتح الفم قبل أول صوت
    on=np.argmax(M) if M.any() else n
    sc-=2*t[:on].sum()
    if best is None or sc>best[0]: best=(sc,k)
sc,k=best; t=talk[k:k+n]
print(json.dumps(dict(raw_from=round(k/25,2),agree=round(float(((t==M).mean())),3),open_before_onset=int(t[:np.argmax(M)].sum()) if M.any() else 0)))
print(' audio:',''.join('█' if x else '·' for x in M)); print(' mouth:',''.join('█' if x else '·' for x in t))
