import sys,io
from playwright.sync_api import sync_playwright
from PIL import Image
import numpy as np
spec=sys.argv[1]; out=sys.argv[2]; fr=[float(x) for x in sys.argv[3].split(',')]
face=sys.argv[4] if len(sys.argv)>4 and sys.argv[4]!='-' else None
NS=int(sys.argv[5]) if len(sys.argv)>5 else 6
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);pg=b.new_page(viewport={'width':1920,'height':1080})
    pg.on('pageerror',lambda e: print('ERR',str(e)[:400]))
    pg.goto(f'http://127.0.0.1:8765/play.html?spec={spec}');pg.wait_for_function('window.ready',timeout=400000)
    OUT=pg.evaluate('window.OUT');print('OUT',OUT)
    for i,f in enumerate(fr):
        T=OUT*f; acc=None
        for k in range(NS):
            pg.evaluate(f'render({T+(k/(NS-1)-0.5)*0.5/30 if NS>1 else T})')
            a=np.asarray(Image.open(io.BytesIO(pg.screenshot())).convert('RGB'),dtype=np.float32)
            acc=a if acc is None else acc+a
        Image.fromarray((acc/NS).astype('uint8')).save(f'{out}_{i}.png')
    if face:
        pid,t=face.split('@'); pg.evaluate(f"faceShot('{pid}',{t},0.0,0.9)");pg.screenshot(path=f'{out}_face.png')
    b.close()
