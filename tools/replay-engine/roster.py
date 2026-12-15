from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont
import numpy as np
F=ImageFont.truetype('fonts/Cairo.ttf',34);F2=ImageFont.truetype('fonts/Cairo.ttf',24)
R=[('dawsari','KSA','SALEM','سالم الدوسري 10'),('abed','KSA',None,'نواف العابد 18'),('buraikan','KSA','FIRAS','فراس البريكان 9'),('shehri','KSA','SHEHRI','صالح الشهري 11'),('depaul','ARG','DE PAUL','رودريغو دي بول 7'),('paredes','ARG','PAREDES','لياندرو باريديس 5'),('romero','ARG','ROMERO','كريستيان روميرو 13'),('otamendi','ARG','OTAMENDI','نيكولاس أوتاميندي 19'),('emi','GK','E. MARTINEZ','إيميليانو مارتينيز 23')]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':1280,'height':720})
    pg.on('pageerror',lambda e: print('ERR',str(e)[:300]))
    import sys
    pg.goto('http://127.0.0.1:8765/roster.html?donors='+(sys.argv[1] if len(sys.argv)>1 else ''));pg.wait_for_function('window.ready',timeout=300000)
    only=sys.argv[2].split(',') if len(sys.argv)>2 else None
    for key,kit,name,ar in R:
        if only and key not in only: continue
        x,y,z=pg.evaluate(f"build('{key}','{kit}',{repr(name) if name else 'null'})")
        pg.evaluate(f'shot({x+0.55},{y+0.08},{z-1.1},{x},{y+0.06},{z},30)');pg.screenshot(path='/tmp/r_f.png')
        pg.evaluate(f'shot({x},1.1,{z-3.4},{x},1.0,{z},30)');pg.screenshot(path='/tmp/r_b.png')
        pg.evaluate(f'shot({x},1.15,{z+3.4},{x},1.0,{z},30)');pg.screenshot(path='/tmp/r_k.png')
        im=Image.open('/tmp/r_f.png');a=np.array(im).astype(int)
        m=(a[...,0]>a[...,1]+12)&(a[...,1]>=a[...,2]-5)&(a[...,0]>55);ys,xs=np.nonzero(m);cx=int(np.median(xs)) if len(xs) else 640
        cx=max(290,min(990,cx));face=im.crop((cx-290,150,cx+290,720)).resize((560,550))
        def crop(path):
            im2=Image.open(path);a2=np.array(im2).astype(int);mm=(abs(a2[...,0]-a2[...,1])<25)&(a2[...,0]>150)  # whites of kit
            xs2=np.nonzero(mm)[1];c=int(np.median(xs2)) if len(xs2)>4000 else 960;c=max(330,min(950,c))
            return im2.crop((c-330,40,c+330,720)).resize((540,556))
        S=Image.new('RGB',(560+540+540+40,640),(12,12,12));S.paste(face,(0,70));S.paste(crop('/tmp/r_b.png'),(580,70));S.paste(crop('/tmp/r_k.png'),(1140,70))
        ImageDraw.Draw(S).text((840,12),ar,font=F,fill='white',anchor='ma')
        S.save(f'/home/claude/out/roster_{key}.png');print(key)
    b.close()
