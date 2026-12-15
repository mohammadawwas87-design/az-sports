import sys,time
from playwright.sync_api import sync_playwright
views={'behind':(36,2.2,-6,44,1,-3),'wide':(28,16,-24,46,0,-2),'side':(42.5,1.2,-9,42.8,0.9,-3),'back':(40,1.6,-1.5,42.5,1,-4)}
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);pg=b.new_page(viewport={'width':1920,'height':1080})
    pg.on('console',lambda m: print('LOG',m.text[:300]) if m.type in('error','warning') else None)
    pg.on('pageerror',lambda e: print('ERR',str(e)[:400]))
    t=time.time();pg.goto('http://127.0.0.1:8765/test.html');pg.wait_for_function('window.ready',timeout=180000);print('load',round(time.time()-t,1))
    for k,v in views.items():
        t=time.time();pg.evaluate(f'shot{v}');pg.screenshot(path=f'/tmp/t3d_{k}.png');print(k,round(time.time()-t,1))
    b.close()
