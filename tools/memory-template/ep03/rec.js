// يصوّر episode.html بـ 30 إطاراً/ث إلى ep03-video.mp4 (بلا صوت). الاستخدام: node rec.js
const {chromium}=require('playwright');const {spawn}=require('child_process');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1920,height:1080}});
await p.goto('file://'+__dirname+'/episode.html');await p.waitForTimeout(800);
const END=await p.evaluate(()=>window.END);const N=Math.round(END*30);
const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','30','-i','-','-c:v','libx264','-preset','veryfast','-crf','18','-pix_fmt','yuv420p',process.argv[2]||'ep03-video.mp4']);
for(let i=0;i<N;i++){await p.evaluate(t=>render(t),i/30);ff.stdin.write(await p.screenshot({type:'jpeg',quality:92}));if(i%300==0)console.log(i,'/',N);}
ff.stdin.end();await new Promise(r=>ff.on('close',r));await b.close();console.log('done');})();
