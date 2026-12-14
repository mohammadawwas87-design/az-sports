"""بكرة تكبير الفك للمراجعة: لكل جملة يقصّ النصف السفلي للوجه (من الأنف حتى تحت الذقن) ويكبّره مع رقم الإطار.
python3 jaw_reel.py VIDEO lines.json lipqa.json OUTDIR"""
import sys,json,subprocess as sp,numpy as np,cv2,dlib,face_recognition_models as frm,os
V,LJ,QJ,OUT=sys.argv[1:5]; os.makedirs(OUT,exist_ok=True)
det=dlib.get_frontal_face_detector(); pred=dlib.shape_predictor(frm.pose_predictor_model_location())
Q=json.load(open(QJ))
for L in json.load(open(LJ)):
    S0,S1=Q[L['id']]['shot']; s=L['t0']+S0/25-0.005; e=L['t0']+S1/25-0.045
    o=sp.run(['ffmpeg','-v','error','-ss',f'{(s+e)/2:.3f}','-i',V,'-frames:v','1','-f','rawvideo','-pix_fmt','gray','-'],capture_output=True).stdout
    g=np.frombuffer(o,np.uint8).reshape(1080,1920); d=det(g,1)
    if not d: print(L['id'],'no face'); continue
    r=max(d,key=lambda r:r.area()); sh=pred(g,r); P=np.array([(sh.part(k).x,sh.part(k).y) for k in range(68)])
    w=P[16,0]-P[0,0]; x0=int(P[0,0]-0.2*w); x1=int(P[16,0]+0.2*w); y0=int(P[29,1]); y1=int(P[8,1]+0.45*w)
    W=(x1-x0)//2*2; H=(y1-y0)//2*2
    sp.run(['ffmpeg','-v','error','-y','-ss',f'{s:.3f}','-t',f'{e-s:.3f}','-i',V,'-vf',
        f"crop={W}:{H}:{x0}:{y0},scale=720:-2,drawtext=text='{L['id']} %{{eif\\:t*25\\:d}}':x=10:y=10:fontsize=34:fontcolor=yellow:borderw=3",
        '-c:v','libx264','-crf','16','-preset','veryfast','-c:a','aac',f"{OUT}/{L['id']}.mp4"],check=True)
    print(L['id'],W,H)
