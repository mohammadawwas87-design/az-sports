"""فحص المزامنة آلياً: موجة الصوت النظيف مقابل فتح الفم (معالم dlib 68) إطاراً إطاراً.
القواعد (محمد 14 ديسمبر): الفم يفتح مع أول صوت ويغلق مع آخره؛ لا حركة/فتح بلا صوت؛ لا إغلاق طويل أثناء الكلام؛ لا لسان/زهري؛ لا قفزات شكل.
python3 lipqa.py VIDEO lines.json OUTDIR
lines.json: [{"id":"Y03","t0":233.5,"t1":237.3,"wav":"...","wav_at":233.9}]  (t0..t1 نافذة الفحص بخط الفيديو، wav يبدأ عند wav_at)"""
import sys,json,subprocess as sp,numpy as np,cv2,dlib,face_recognition_models as frm
V,LJ,OUT=sys.argv[1:4]; import os; os.makedirs(OUT,exist_ok=True)
det=dlib.get_frontal_face_detector(); pred=dlib.shape_predictor(frm.pose_predictor_model_location())
FPS=25
def frames(t0,t1):
    o=sp.run(['ffmpeg','-v','error','-ss',f'{t0:.3f}','-t',f'{t1-t0:.3f}','-i',V,'-vf','fps=25','-f','rawvideo','-pix_fmt','bgr24','-'],capture_output=True).stdout
    return np.frombuffer(o,np.uint8).reshape(-1,1080,1920,3)
def speech_mask(wav,at,t0,n):
    a=np.frombuffer(sp.run(['ffmpeg','-v','error','-i',wav,'-ac','1','-ar','16000','-f','s16le','-'],capture_output=True).stdout,np.int16)/32768.
    a[:int(0.06*16000)]=0                      # نقرة بداية mp3
    hop=160; e=np.array([np.sqrt((a[i:i+hop]**2).mean()) for i in range(0,len(a)-hop,hop)]); db=20*np.log10(e+1e-9)
    act=db>db.max()-28
    m=np.zeros(n,bool)
    for i in range(n):
        t=t0+i/FPS-at; j0=int(t*100); j1=j0+4
        if 0<=j1 and j0<len(act): m[i]=act[max(0,j0):max(0,j1)].any()
    return m
res={}
for L in json.load(open(LJ)):
    F=frames(L['t0'],L['t1']); n=len(F)
    sm=speech_mask(L['wav'],L['wav_at'],L['t0'],n)
    op=np.full(n,np.nan); pk=np.zeros(n); pts=[None]*n; rect=None
    # حصر الفحص في لقطة MCU: قطع = فرق كبير بين إطارين؛ نأخذ المقطع الذي يحوي أكثر كلام
    smF=[cv2.resize(f,(96,54)).astype(np.float32) for f in F]
    cuts=[0]+[j for j in range(1,n) if np.abs(smF[j]-smF[j-1]).mean()>18]+[n]
    segs=[(cuts[k],cuts[k+1]) for k in range(len(cuts)-1)]
    S0,S1=max(segs,key=lambda ab:(sm[ab[0]:ab[1]].sum(),ab[1]-ab[0]))
    inshot=np.zeros(n,bool); inshot[S0:S1]=True
    if os.environ.get('ALLSEG'): inshot[:]=True; S0,S1=0,n
    for i,f in enumerate(F):
        if not inshot[i]: continue
        g=cv2.cvtColor(f,cv2.COLOR_BGR2GRAY); small=cv2.resize(g,(960,540))
        if rect is None or i%10==0 or i in cuts:
            d=det(small,0)
            if len(d): r=max(d,key=lambda r:r.area()); rect=dlib.rectangle(r.left()*2,r.top()*2,r.right()*2,r.bottom()*2)
        if i==S0 and rect is None: pass
        if rect is None: continue
        s=pred(g,rect); P=np.array([(s.part(k).x,s.part(k).y) for k in range(68)],float); pts[i]=P
        io=np.linalg.norm(P[36:42].mean(0)-P[42:48].mean(0))
        op[i]=np.mean([np.linalg.norm(P[a]-P[b]) for a,b in ((61,67),(62,66),(63,65))])/io
        poly=P[60:68].astype(np.int32); m=np.zeros(g.shape,np.uint8); cv2.fillPoly(m,[poly],1)
        if m.sum()>30:
            hsv=cv2.cvtColor(f,cv2.COLOR_BGR2HSV)[m==1].astype(int)
            m2=cv2.erode(m,np.ones((5,5),np.uint8))
            if m2.sum()>20:
                hh=cv2.cvtColor(f,cv2.COLOR_BGR2HSV)[m2==1].astype(int)
                pk[i]=(((hh[:,0]<=14)|(hh[:,0]>=160))&(hh[:,1]>=25)&(hh[:,1]<=95)&(hh[:,2]>=140)).mean()
    shape=np.r_[0,[np.abs((pts[i][48:68]-pts[i][48:68].mean(0))-(pts[i-1][48:68]-pts[i-1][48:68].mean(0))).mean()/ (np.linalg.norm(pts[i][36:42].mean(0)-pts[i][42:48].mean(0))+1e-6) if pts[i] is not None and pts[i-1] is not None else 0 for i in range(1,n)]]
    OPEN=0.06; issues=[]
    on=np.where(sm)[0]; first,last=(on[0],on[-1]) if len(on) else (None,None)
    for i in range(n):
        t=round(L['t0']+i/FPS,2)
        if np.isnan(op[i]): continue
        if not sm[i] and op[i]>OPEN and (first is None or i<first-1 or i>last+1): issues.append((t,i,'فم مفتوح/يتحرك بلا صوت',round(op[i],3)))
        if pk[i]>0.35 and op[i]>0.05: issues.append((t,i,'لسان/زهري داخل الفم',round(pk[i],2)))
        if shape[i]>0.06: issues.append((t,i,'قفزة شكل',round(shape[i],3)))
    # إغلاق طويل أثناء الكلام: ≥4 إطارات كلام متتالية والفم مغلق
    run=0
    for i in range(n):
        if sm[i] and not np.isnan(op[i]) and op[i]<0.025: run+=1
        else:
            if run>=4: issues.append((round(L['t0']+(i-run)/FPS,2),i-run,f'فم مغلق أثناء الكلام {run} إطارات',0))
            run=0
    if first is not None and not np.isnan(op[first]):
        k=first
        while k<n and not np.isnan(op[k]) and op[k]<OPEN*0.6: k+=1
        if k-first>2: issues.append((round(L['t0']+first/FPS,2),first,f'الفم يفتح متأخراً {k-first} إطارات عن الصوت',0))
    # صفحة: قص الفم + شريط الصوت (أخضر=كلام) + قيمة الفتح
    tiles=[]
    for i,f in enumerate(F):
        P=pts[i]
        if P is None: c=np.zeros((90,160,3),np.uint8)
        else:
            cx,cy=P[48:68].mean(0).astype(int); w=int(np.ptp(P[:,0])*0.55); h=int(w*0.56)
            c=cv2.resize(f[max(0,cy-h//2):cy+h//2,max(0,cx-w//2):cx+w//2],(160,90))
        bar=np.zeros((10,160,3),np.uint8); bar[:]=(0,170,0) if sm[i] else (40,40,40)
        c=np.vstack([c,bar]); cv2.putText(c,f'{i}',(3,14),cv2.FONT_HERSHEY_SIMPLEX,0.45,(0,255,255),1)
        if not np.isnan(op[i]): cv2.putText(c,f'{op[i]:.2f}',(110,14),cv2.FONT_HERSHEY_SIMPLEX,0.4,(255,255,255),1)
        if any(x[1]==i for x in issues): cv2.rectangle(c,(0,0),(159,99),(0,0,255),2)
        tiles.append(c)
    while len(tiles)%12: tiles.append(np.zeros_like(tiles[0]))
    cv2.imwrite(f"{OUT}/{L['id']}.jpg",np.vstack([np.hstack(tiles[r:r+12]) for r in range(0,len(tiles),12)]),[cv2.IMWRITE_JPEG_QUALITY,85])
    res[L['id']]=dict(n=n,shot=[S0,S1],issues=issues,open=[None if np.isnan(x) else round(float(x),3) for x in op],speech=sm.astype(int).tolist(),pink=pk.round(2).tolist())
    print(L['id'],n,'issues',len(issues),[x[2]+'@'+str(x[1]) for x in issues][:12])
json.dump(res,open(f'{OUT}/lipqa.json','w'),ensure_ascii=False,indent=1,default=lambda o: o.item() if hasattr(o,'item') else str(o))
