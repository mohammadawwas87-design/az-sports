const {chromium}=require('playwright');const {spawn}=require('child_process');const fs=require('fs');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto('file://'+process.cwd()+'/'+(process.argv[3]||'short.html')+'');await p.waitForTimeout(800);
fs.writeFileSync('ticks.json',JSON.stringify(await p.evaluate(()=>window.TICKS)));
const N=+process.argv[2]||450;
const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','30','-i','-','-c:v','libx264','-preset','veryfast','-crf','18','-pix_fmt','yuv420p','video.mp4']);
for(let i=0;i<N;i++){await p.evaluate(t=>render(t),i/30);ff.stdin.write(await p.screenshot({type:'jpeg',quality:92}));}
ff.stdin.end();await new Promise(r=>ff.on('close',r));await b.close();})();
