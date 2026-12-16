import sys,io,os,time
from playwright.sync_api import sync_playwright
from PIL import Image
import numpy as np
spec,out,t0,t1,NS=sys.argv[1],sys.argv[2],float(sys.argv[3]),float(sys.argv[4]),int(sys.argv[5]); SH=float(sys.argv[6]) if len(sys.argv)>6 else 0.5
I0=int(sys.argv[7]) if len(sys.argv)>7 else 0; I1=int(sys.argv[8]) if len(sys.argv)>8 else 10**9
os.makedirs(out,exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);pg=b.new_page(viewport={'width':1920,'height':1080})
    pg.goto(f'http://127.0.0.1:8765/play.html?spec={spec}');pg.wait_for_function('window.ready',timeout=400000)
    pg.evaluate(f'render({t0})'); pg.wait_for_timeout(4000); pg.evaluate(f'render({t0+0.5})'); pg.wait_for_timeout(1500)   # warm-up: textures (kits) finish loading before the first saved frame
    N=int((t1-t0)*30); st=time.time()
    for i in range(max(0,I0),min(N,I1)):
        if os.path.exists(f'{out}/{i:04d}.jpg'): continue
        T=t0+i/30; acc=None; n=0
        sc=pg.evaluate(f'render({T})')
        for k in range(NS):
            tk=T+(k/(NS-1)-0.5)*SH/30 if NS>1 else T
            if pg.evaluate(f'render({tk})')!=sc: continue      # never blend across a camera cut
            a=np.asarray(Image.open(io.BytesIO(pg.screenshot(type='jpeg',quality=95))).convert('RGB'),dtype=np.float32)
            acc=a if acc is None else acc+a; n+=1
        if n==0:
            pg.evaluate(f'render({T})'); acc=np.asarray(Image.open(io.BytesIO(pg.screenshot(type='jpeg',quality=95))).convert('RGB'),dtype=np.float32); n=1
        Image.fromarray((acc/n).astype('uint8')).save(f'{out}/{i:04d}.jpg',quality=93)
        if i%15==0: print(i,N,round(time.time()-st),flush=True)
    b.close()
