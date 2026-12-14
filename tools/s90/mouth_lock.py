"""قفل الفم (blend=clone افتراضياً: دمج Poisson يحافظ على حدّة اللحية والفك؛ blend=mix الطريقة القديمة): يثبّت منطقة الفم والفك على إطار مرجعي (فم مغلق) مع بقاء الرأس والعينين حيّين.
يُستخدم في الصمت قبل الكلام/بعده حين يتحرك الفم بلا صوت.
python3 mouth_lock.py VIDEO windows.json OUTDIR   ؛ windows: [{"id":..,"a":t,"b":t,"ref":t}] ← OUTDIR/<id>.mp4 يبدأ عند a"""
import sys,json,subprocess as sp,numpy as np,cv2,dlib,face_recognition_models as frm
V,WJ,OUT=sys.argv[1:4]
det=dlib.get_frontal_face_detector(); pred=dlib.shape_predictor(frm.pose_predictor_model_location())
def grab(t0,n):
    o=sp.run(['ffmpeg','-v','error','-ss',f'{t0:.3f}','-i',V,'-frames:v',str(n),'-f','rawvideo','-pix_fmt','bgr24','-'],capture_output=True).stdout
    return np.frombuffer(o,np.uint8).reshape(-1,1080,1920,3).copy()
def lm(f,rect=None):
    g=cv2.cvtColor(f,cv2.COLOR_BGR2GRAY)
    if rect is None:
        d=det(cv2.resize(g,(960,540)),0)
        if d: r=max(d,key=lambda r:r.area()); rect=dlib.rectangle(r.left()*2,r.top()*2,r.right()*2,r.bottom()*2)
        else: rect=max(det(g,1),key=lambda r:r.area())   # وجه صغير (لقطة متوسطة/واسعة)
    s=pred(g,rect); return np.array([(s.part(k).x,s.part(k).y) for k in range(68)],np.float32),rect
STABLE=[27,28,29,30,31,32,33,34,35,36,39,42,45]
for w in json.load(open(WJ)):
    if w.get('mode')=='cover': continue
    n=int(round((w['b']-w['a'])*25)); F=grab(w['a'],n); R=grab(w['ref'],1)[0]
    PR,rect=lm(R); out=[]
    # قطع اللقطة: توقف عند أول قفزة كبيرة بين إطارين (لا لصق فم على لقطة أخرى)
    sm=[cv2.resize(f,(96,54)).astype(np.float32) for f in F]
    for j in range(1,len(F)):
        if np.abs(sm[j]-sm[j-1]).mean()>18: F=F[:j]; print('  cut at frame',j); break
    for f in F:
        # حماية: لا لصق إن لم يكن الوجه نفسه (حجم/موضع مختلف = لقطة أخرى)
        small=rect.width()<160
        gg=cv2.cvtColor(f,cv2.COLOR_BGR2GRAY)
        d=det(gg,1) if small else det(cv2.resize(gg,(960,540)),0); k=1 if small else 2
        ok=False
        for r in d:
            cx,cy,w0=(r.left()+r.right())*k/2,(r.top()+r.bottom())*k/2,r.width()*k
            rc,rcy,rw=(rect.left()+rect.right())/2,(rect.top()+rect.bottom())/2,rect.width()
            if abs(cx-rc)<0.25*rw and abs(cy-rcy)<0.25*rw and 0.75<w0/rw<1.33: ok=True
        if not ok: out.append(f.copy()); print('  skip frame (face mismatch)'); continue
        P,_=lm(f,rect)
        M,_=cv2.estimateAffinePartial2D(PR[STABLE],P[STABLE])
        Rw=cv2.warpAffine(R,M,(1920,1080),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
        PRw=cv2.transform(PR[None],M)[0]
        if w.get('blend','lips')=='lips':
            # الشفاه فقط: الفك واللحية يبقيان من الإطار الحقيقي (لا تشوه فك)، والشفتان من المرجع المغلق
            hp=np.vstack([PRw[48:60],P[48:60]]).astype(np.int32)
            m=np.zeros((1080,1920),np.uint8); cv2.fillConvexPoly(m,cv2.convexHull(hp),255)
            io=np.linalg.norm(P[36:42].mean(0)-P[42:48].mean(0)); k=int(io*0.18)|1
            m=cv2.dilate(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(k,k)))
            m=cv2.GaussianBlur(m,(2*k+1,2*k+1),0).astype(np.float32)[...,None]/255
            out.append((Rw*m+f*(1-m)).astype(np.uint8)); continue
        if w.get('blend')=='clone':
            # دمج بمجال التدرّج (Poisson): نسيج المرجع داخل القناع كاملاً بلا خلط طبقتين ← لحية/فك حادّان بلا ظل
            hp=np.vstack([PRw[list(range(5,12))+list(range(48,60))],P[list(range(48,60))],PRw[[31,33,35]]]).astype(np.int32)
            m=np.zeros((1080,1920),np.uint8); cv2.fillConvexPoly(m,cv2.convexHull(hp),255)
            m=cv2.dilate(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(21,21)))
            x,y,ww,hh=cv2.boundingRect(m); c=(x+ww//2,y+hh//2)
            out.append(cv2.seamlessClone(Rw,f,m,c,cv2.NORMAL_CLONE)); continue
        pts=np.vstack([PRw[list(range(4,13))+list(range(48,60))],P[list(range(4,13))+list(range(48,60))],PRw[[31,33,35]]]).astype(np.int32)
        m=np.zeros((1080,1920),np.uint8); cv2.fillConvexPoly(m,cv2.convexHull(pts),255)
        m=cv2.dilate(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(41,41)))
        m=cv2.GaussianBlur(m,(45,45),0).astype(np.float32)[...,None]/255
        out.append((Rw*m+f*(1-m)).astype(np.uint8))
    p=sp.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','1920x1080','-r','25','-i','-','-c:v','libx264','-crf','15','-preset','veryfast','-pix_fmt','yuv420p',f"{OUT}/{w['id']}.mp4"],stdin=sp.PIPE)
    for f in out: p.stdin.write(f.tobytes())
    p.stdin.close(); p.wait(); print(w['id'],n,'frames')
