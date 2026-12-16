// التصيير النهائي: 30 إطاراً/ث بدقة 1920×1080 بلا صوت (لقطات المحرك فيديوهات تُضبط إطاراً بإطار). الاستخدام: node rec.js ep04-video.mp4
// ثم الدمج مع الصوت: ffmpeg -i ep04-video.mp4 -i ../ep04-voice/10-final-spliced.mp3 -c:v copy -c:a aac -b:a 192k -shortest ep04-final.mp4 (مع الموسيقى حسب البند 3)
const {chromium}=require('playwright');const {spawn}=require('child_process');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1920,height:1080}});
await p.goto('file://'+__dirname+'/episode.html');await p.waitForTimeout(1500);
const END=await p.evaluate(()=>window.END);const N=Math.round(END*30);
const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','30','-i','-','-c:v','libx264','-preset','veryfast','-crf','18','-pix_fmt','yuv420p',process.argv[2]||'ep04-video.mp4']);
for(let i=0;i<N;i++){await p.evaluate(async t=>{render(t);if(window.engReady)await window.engReady();},i/30);ff.stdin.write(await p.screenshot({type:'jpeg',quality:92}));if(i%300==0)console.log(i,'/',N);}
ff.stdin.end();await new Promise(r=>ff.on('close',r));await b.close();console.log('done');})();
