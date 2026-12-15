import glob,os,base64,io,json
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont
F=ImageFont.truetype('fonts/Cairo.ttf',18)
import sys
fs=sorted(glob.glob('library/chars/*.fbx'))
if len(sys.argv)>1: fs=[f for f in fs if os.path.basename(f)[:-4] in sys.argv[1].split(',')];tiles=[];meta={}
with sync_playwright() as p:
  b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page()
  pg.goto('http://127.0.0.1:8765/headsheet.html');pg.wait_for_function('window.ok')
  for f in fs:
    try:
      rh=pg.evaluate(f"shoot('{f}','head')",);rb=pg.evaluate(f"shoot('{f}','body')")
    except Exception as e: print('fail',f,str(e)[:80]);continue
    a=Image.open(io.BytesIO(base64.b64decode(rh['d'].split(',')[1])));c=Image.open(io.BytesIO(base64.b64decode(rb['d'].split(',')[1])))
    t=Image.new('RGB',(600,330),(20,20,20));t.paste(a,(0,0));t.paste(c,(300,0));ImageDraw.Draw(t).text((6,302),os.path.basename(f)[:-4]+'  h='+rh['h'],font=F,fill='white')
    tiles.append(t);meta[os.path.basename(f)[:-4]]={'height':rh['h'],'meshes':rh['meshes']};print(f,flush=True)
  b.close()
json.dump(meta,open('library/chars/_meshes'+('_b' if len(sys.argv)>1 else '')+'.json','w'),indent=1)
W=4;S=Image.new('RGB',(600*W,330*((len(tiles)+W-1)//W)))
for i,t in enumerate(tiles):S.paste(t,((i%W)*600,(i//W)*330))
S.save('library/chars/_contact_sheet'+('_b' if len(sys.argv)>1 else '')+'.jpg',quality=85);print(len(tiles))
