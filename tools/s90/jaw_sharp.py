"""كشف تشوه/ضبابية الفك (أثر المزامنة): نسبة حدّة منطقة الفك واللحية إلى منطقة العينين لكل إطار.
python3 jaw_sharp.py VIDEO lines.json OUT.json   ← لكل جملة: قائمة (زمن، النسبة). نسبة منخفضة = فك ضبابي/ملصوق."""
import sys,json,subprocess as sp,numpy as np,cv2,dlib,face_recognition_models as frm
V,LJ,OUT=sys.argv[1:4]
det=dlib.get_frontal_face_detector(); pred=dlib.shape_predictor(frm.pose_predictor_model_location())
def lapvar(g,poly):
    m=np.zeros(g.shape,np.uint8); cv2.fillPoly(m,[poly.astype(np.int32)],1)
    L=cv2.Laplacian(g,cv2.CV_32F); v=L[m==1]; return float(v.var()) if v.size>50 else np.nan
res={}
for L in json.load(open(LJ)):
    o=sp.run(['ffmpeg','-v','error','-ss',f"{L['t0']:.3f}",'-t',f"{L['t1']-L['t0']:.3f}",'-i',V,'-f','rawvideo','-pix_fmt','gray','-'],capture_output=True).stdout
    F=np.frombuffer(o,np.uint8).reshape(-1,1080,1920); out=[]; rect=None
    for i,g in enumerate(F):
        if rect is None or i%8==0:
            d=det(cv2.resize(g,(960,540)),0)
            if d: r=max(d,key=lambda r:r.area()); rect=dlib.rectangle(r.left()*2,r.top()*2,r.right()*2,r.bottom()*2)
            else: rect=None; out.append(None); continue
        s=pred(g,rect); P=np.array([(s.part(k).x,s.part(k).y) for k in range(68)],float)
        up=np.vstack([P[17:27],P[[45,46,47,42,39,40,41,36]]])            # حواجب + عيون
        jaw=np.vstack([P[4:13],P[[54,55,56,57,58,59,48]]])                 # الفك تحت الشفاه
        u=lapvar(g,cv2.convexHull(up.astype(np.float32))[:,0]); j=lapvar(g,cv2.convexHull(jaw.astype(np.float32))[:,0])
        out.append(round(j/u,3) if u and u==u and j==j else None)
    res[L['id']]=dict(t0=L['t0'],r=out)
    v=[x for x in out if x]; print(L['id'],'median %.2f min %.2f'%(np.median(v),min(v)) if v else 'noface')
json.dump(res,open(OUT,'w'))
