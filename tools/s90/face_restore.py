"""ترميم النصف السفلي للوجه (أثر المزامنة الضبابي) بـ CodeFormer ثم دمجه بقناع الفك/الفم فقط.
python3 face_restore.py VIDEO t0 nframes OUT.mp4 [fidelity=0.7]   (يُشغَّل من /home/claude/cf حيث الأوزان)"""
import sys,os,subprocess as sp,numpy as np,cv2,torch,dlib,face_recognition_models as frm
from torchvision.transforms.functional import normalize
from codeformer.basicsr.utils import img2tensor,tensor2img
from codeformer.basicsr.utils.registry import ARCH_REGISTRY
from codeformer.facelib.utils.face_restoration_helper import FaceRestoreHelper
import codeformer.basicsr.archs.codeformer_arch  # تسجيل البنية
V,t0,n,OUT=sys.argv[1],float(sys.argv[2]),int(sys.argv[3]),sys.argv[4]; W=float(sys.argv[5]) if len(sys.argv)>5 else 0.7
torch.set_num_threads(os.cpu_count()); dev=torch.device('cpu')
net=ARCH_REGISTRY.get('CodeFormer')(dim_embd=512,codebook_size=1024,n_head=8,n_layers=9,connect_list=['32','64','128','256']).to(dev)
net.load_state_dict(torch.load('CodeFormer/weights/CodeFormer/codeformer.pth',map_location=dev)['params_ema']); net.eval()
det=dlib.get_frontal_face_detector(); pred=dlib.shape_predictor(frm.pose_predictor_model_location())
o=sp.run(['ffmpeg','-v','error','-ss',f'{t0:.3f}','-i',V,'-frames:v',str(n),'-f','rawvideo','-pix_fmt','bgr24','-'],capture_output=True).stdout
F=np.frombuffer(o,np.uint8).reshape(-1,1080,1920,3)
p=sp.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','1920x1080','-r','25','-i','-','-c:v','libx264','-crf','14','-preset','veryfast','-pix_fmt','yuv420p',OUT],stdin=sp.PIPE)
h=FaceRestoreHelper(1,face_size=512,crop_ratio=(1,1),det_model='retinaface_resnet50',save_ext='png',use_parse=False,device=dev)
for i,f in enumerate(F):
    h.clean_all()
    # نقاط الوجه الخمس من dlib (أسرع من retinaface): عين يسار، عين يمين، أنف، زاويتا الفم
    g=cv2.cvtColor(f,cv2.COLOR_BGR2GRAY); d=det(cv2.resize(g,(960,540)),0)
    if not d: p.stdin.write(f.tobytes()); continue
    r=max(d,key=lambda r:r.area()); r=dlib.rectangle(r.left()*2,r.top()*2,r.right()*2,r.bottom()*2)
    s_=pred(g,r); P=np.array([(s_.part(j).x,s_.part(j).y) for j in range(68)],np.float32)
    # العمل على قصّة حول الوجه فقط (أسرع بكثير من الإطار كاملاً)
    fw=r.width(); cx,cy=(r.left()+r.right())//2,(r.top()+r.bottom())//2; S=max(int(fw*2.2),520)   # ≥512 كي لا يكبّر المساعد الصورة فتنزاح النقاط
    x0=min(max(0,cx-S//2),1920-S); y0=min(max(0,cy-S//2),1080-S); x1,y1=x0+S,y0+S
    C=f[y0:y1,x0:x1].copy(); o_=np.array([x0,y0],np.float32)
    h.read_image(C); h.all_landmarks_5=[np.array([P[36:42].mean(0),P[42:48].mean(0),P[30],P[48],P[54]],np.float32)-o_]
    h.det_faces=[np.array([r.left()-x0,r.top()-y0,r.right()-x0,r.bottom()-y0,1.0])]
    h.align_warp_face()
    for cf in h.cropped_faces:
        t=img2tensor(cf/255.,bgr2rgb=True,float32=True); normalize(t,(0.5,)*3,(0.5,)*3,inplace=True)
        with torch.no_grad(): out=net(t.unsqueeze(0),w=W,adain=True)[0]
        h.add_restored_face(tensor2img(out,rgb2bgr=True,min_max=(-1,1)).astype('uint8'))
    h.get_inverse_affine(None); RC=h.paste_faces_to_input_image(); RC=RC if RC.shape[:2]==(y1-y0,x1-x0) else cv2.resize(RC,(x1-x0,y1-y0),interpolation=cv2.INTER_AREA); R=f.copy(); R[y0:y1,x0:x1]=RC
    # قناع النصف السفلي فقط (من تحت الأنف حتى الذقن) كي تبقى العينان والهوية أصلية
    P=P.astype(np.int32)
    hull=cv2.convexHull(np.vstack([P[2:15],P[[31,32,33,34,35]]]))
    m=np.zeros((1080,1920),np.uint8); cv2.fillConvexPoly(m,hull,255)
    io=np.linalg.norm(P[36:42].mean(0)-P[42:48].mean(0)); kk=int(io*0.25)|1
    m=cv2.GaussianBlur(m,(2*kk+1,2*kk+1),0).astype(np.float32)[...,None]/255
    p.stdin.write((R.astype(np.float32)*m+f*(1-m)).astype(np.uint8).tobytes())
    if i%10==0: print(i,flush=True)
p.stdin.close(); p.wait(); print('done',OUT)
