// يصوّر بطاقات التجميعة: node rec-cards.js open|bridge|close out.mp4
const {chromium}=require('playwright');const {spawn}=require('child_process');
(async()=>{const m=process.argv[2],out=process.argv[3];const b=await chromium.launch();const p=await b.newPage({viewport:{width:1920,height:1080}});
await p.goto('file://'+__dirname+'/cards.html?m='+m);await p.waitForTimeout(600);
const D=await p.evaluate(()=>window.DUR);const N=Math.round(D*30);
const ff=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','30','-i','-','-c:v','libx264','-preset','veryfast','-crf','18','-pix_fmt','yuv420p',out]);
for(let i=0;i<N;i++){await p.evaluate(t=>render(t),i/30);ff.stdin.write(await p.screenshot({type:'jpeg',quality:92}));}
ff.stdin.end();await new Promise(r=>ff.on('close',r));await b.close();})();
