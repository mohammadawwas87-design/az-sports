// يصدّر خطّاف «توقعات الجماهير ح2» 0–3 ث: 90 إطاراً 1080×1920 ثم MP4 مع مؤثرات صوتية مولّدة (بلا تعليق).
const {chromium}=require('playwright'); const path=require('path'); const fs=require('fs');
(async()=>{const out=process.argv[2]||'/tmp/hookframes'; fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto('file://'+path.resolve(__dirname,'hook.html')); await p.evaluate(()=>document.fonts.ready);
for(let i=0;i<90;i++){await p.evaluate(t=>render(t),i/30); await p.screenshot({path:`${out}/f${String(i).padStart(3,'0')}.png`});}
await b.close();})();
