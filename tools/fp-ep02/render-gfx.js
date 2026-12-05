// يصدّر غرافيك «توقعات الجماهير ح2» (نسخة رائد) إطاراً إطاراً: node render-gfx.js <outdir>
const {chromium}=require('playwright'),path=require('path'),fs=require('fs');
const jobs=[['main','',15.8,'jpeg'],['end','',2.8,'jpeg'],['ovl','open',3.0,'png'],['ovl','hand',3.2,'png'],['ovl','cta',2.2,'png']];
(async()=>{const out=process.argv[2]; const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1080,height:1920}});
for(const [m,k,dur,fmt] of jobs){const dir=`${out}/${m}${k}`; fs.mkdirSync(dir,{recursive:true});
 await p.goto('file://'+path.resolve(__dirname,'gfx.html')+`?mode=${m}&k=${k}`); await p.evaluate(()=>document.fonts.ready);
 const n=Math.round(dur*30); for(let i=0;i<n;i++){await p.evaluate(t=>render(t),i/30);
  await p.screenshot({path:`${dir}/f${String(i).padStart(4,'0')}.${fmt==='png'?'png':'jpg'}`,type:fmt,quality:fmt==='jpeg'?92:undefined,omitBackground:fmt==='png'});}}
await b.close();})();
