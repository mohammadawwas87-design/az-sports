import json,subprocess as sp,numpy as np,cv2,sys
A,B,out=sys.argv[1:4]
rep=json.load(open('qa/report.json')); S=json.load(open('long_spans.json'))
def fr(V,t0,n):
    o=sp.run(['ffmpeg','-v','error','-ss',f'{t0:.3f}','-i',V,'-frames:v',str(n),'-vf','fps=25','-f','rawvideo','-pix_fmt','bgr24','-'],capture_output=True).stdout
    return np.frombuffer(o,np.uint8).reshape(-1,1080,1920,3)
rows=[]
for k,spans in S.items():
    mx,my,cw,ch=rep[k]['mouth']; t0=rep[k]['t0']
    for a,b in spans:
        a2=max(0,a-2); n=b-a2+3
        for V,tag in ((A,'old'),(B,'new')):
            F=fr(V,t0+a2/25,n); tiles=[]
            for i,f in enumerate(F[:n]):
                c=cv2.resize(f[my-ch//2:my+ch//2,mx-cw//2:mx+cw//2],(160,int(160*ch/cw)))
                cv2.putText(c,str(a2+i),(3,14),cv2.FONT_HERSHEY_SIMPLEX,0.45,(0,255,255),1)
                if a<=a2+i<=b: cv2.rectangle(c,(0,0),(c.shape[1]-1,c.shape[0]-1),(0,200,0) if tag=='new' else (0,0,255),2)
                tiles.append(c)
            row=np.hstack(tiles); lab=np.zeros((row.shape[0],110,3),np.uint8); cv2.putText(lab,f'{k} {tag}',(4,30),cv2.FONT_HERSHEY_SIMPLEX,0.6,(255,255,255),1)
            row=np.hstack([lab,row]); rows.append(row)
W=max(r.shape[1] for r in rows); rows=[np.pad(r,((0,4),(0,W-r.shape[1]),(0,0))) for r in rows]
img=np.vstack(rows); h=img.shape[0]; parts=3
for p in range(parts): cv2.imwrite(f'{out}_{p}.jpg',img[p*h//parts:(p+1)*h//parts])
print(img.shape)
