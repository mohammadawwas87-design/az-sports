const {chromium}=require('playwright');const {spawn}=require('child_process');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto('file://'+process.cwd()+'/ep.html');await p.waitForTimeout(600);
const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','30','-i','-','-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','video.mp4']);
for(let i=0;i<690;i++){await p.evaluate(t=>render(t),i/30);ff.stdin.write(await p.screenshot({type:'jpeg',quality:90}));}
ff.stdin.end();await new Promise(r=>ff.on('close',r));await b.close();})();
