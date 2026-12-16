// معاينة سريعة: 12 إطاراً/ث بدقة 960×540 بلا صوت. الاستخدام: node rec-preview.js out.mp4
const {chromium}=require('playwright');const {spawn}=require('child_process');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:0.5});
await p.goto('file://'+__dirname+'/episode.html');await p.waitForTimeout(800);
const END=await p.evaluate(()=>window.END);const F=12,N=Math.round(END*F);
const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate',String(F),'-i','-','-c:v','libx264','-preset','veryfast','-crf','26','-pix_fmt','yuv420p',process.argv[2]]);
for(let i=0;i<N;i++){await p.evaluate(async t=>{render(t);if(window.engReady)await window.engReady();},i/F);ff.stdin.write(await p.screenshot({type:'jpeg',quality:80}));}
ff.stdin.end();await new Promise(r=>ff.on('close',r));await b.close();console.log('done',N);})();
