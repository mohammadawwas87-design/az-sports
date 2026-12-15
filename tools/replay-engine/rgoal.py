import sys,os,time
from playwright.sync_api import sync_playwright
mode=sys.argv[1]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':1920,'height':1080})
    pg.on('pageerror',lambda e: print('ERR',str(e)[:500]))
    pg.goto('http://127.0.0.1:8765/goal53.html');pg.wait_for_function('window.ready',timeout=300000)
    OUT=pg.evaluate('window.OUT');print('OUT',OUT)
    if mode=='keys':
        for T in [float(x) for x in sys.argv[2].split(',')]:
            pg.evaluate(f'render({T})');pg.screenshot(path=f'/tmp/g_{T}.png')
    else:
        os.makedirs('fr',exist_ok=True);N=int(OUT*30);t0=time.time()
        for i in range(N):
            pg.evaluate(f'render({i/30})');pg.screenshot(path=f'fr/{i:04d}.png')
            if i%30==0:print(i,N,round(time.time()-t0),flush=True)
    b.close()
