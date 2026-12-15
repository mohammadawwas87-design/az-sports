import json
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':1920,'height':1080})
    pg.goto('http://127.0.0.1:8765/clips.html');pg.wait_for_function('window.ready',timeout=180000)
    dur=pg.evaluate('window.dur');print(json.dumps(dur))
    rows=[]
    for k,d in dur.items():
        ims=[]
        for i in range(10):
            t=d*i/9.0; pg.evaluate(f"snap('{k}',{t})"); pg.screenshot(path='/tmp/c.png')
            im=Image.open('/tmp/c.png').crop((560,140,1360,1040)).resize((180,200)); ImageDraw.Draw(im).text((3,3),f'{k} {t:.2f}',fill='yellow'); ims.append(im)
        r=Image.new('RGB',(1800,200)); [r.paste(im,(i*180,0)) for i,im in enumerate(ims)]; rows.append(r)
    o=Image.new('RGB',(1800,200*len(rows))); [o.paste(r,(0,i*200)) for i,r in enumerate(rows)]; o.save('/tmp/clips.jpg')
    b.close()
