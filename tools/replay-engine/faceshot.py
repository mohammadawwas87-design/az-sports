import sys,time
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);pg=b.new_page(viewport={'width':1280,'height':720})
    pg.on('pageerror',lambda e: print('ERR',str(e)[:400]))
    pg.on('console',lambda m: print('LOG',m.text[:300]) if m.type=='error' else None)
    pg.goto('http://127.0.0.1:8765/face.html'+(sys.argv[1] if len(sys.argv)>1 else ''));pg.wait_for_function('window.ready',timeout=240000)
    h=pg.evaluate('head(A)');print('head',h)
    x,y,z=h
    import os
    pg.evaluate('(()=>{})()')
    views={'face':(x,y+0.05,z-1.3,x,y+0.04,z,30),'q34':(x+0.55,y+0.05,z-0.6,x,y+0.03,z,30),'body':(x,1.1,z-3.4,x,1.0,z,30),'bodyold':(x+2.0,1.1,z-3.4,x+2.0,1.0,z,30),'back':(x,1.15,z+3.4,x,1.0,z,30)}
    for k,v in views.items():
        pg.evaluate(f'shot{v}');pg.screenshot(path=f'/tmp/f_{k}.png')
    b.close()
