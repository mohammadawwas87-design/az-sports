import asyncio,sys,os,subprocess,tempfile
from playwright.async_api import async_playwright
L=os.path.dirname(os.path.abspath(__file__))
async def main(mode,times):
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
    pg=await b.new_page(viewport={'width':1920,'height':1080})
    await pg.goto('file://'+L+'/otd.html');await pg.wait_for_timeout(800)
    if mode=='still':
      for t in times:
        await pg.evaluate(f'seek({t})');await pg.screenshot(path=f'/tmp/otd_{t}.jpg',type='jpeg',quality=80)
    else:
      dur=float(await pg.evaluate('DUR'));tmp=tempfile.mkdtemp();n=int(dur*30)
      for i in range(n):
        await pg.evaluate(f'seek({i/30})');await pg.screenshot(path=f'{tmp}/{i:04d}.jpg',type='jpeg',quality=93)
      subprocess.run(['ffmpeg','-v','error','-y','-framerate','30','-i',f'{tmp}/%04d.jpg','-c:v','libx264','-preset','veryfast','-crf','17','-pix_fmt','yuv420p',L+'/otd_video.mp4'],check=True)
    await b.close()
asyncio.run(main(sys.argv[1],[float(x) for x in sys.argv[2:]]))
