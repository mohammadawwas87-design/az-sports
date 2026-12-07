// يصدّر غرافيك الحلقة: node render.js specs/<id>.json <outdir>
const {chromium}=require('playwright'),path=require('path'),fs=require('fs');
const spec=JSON.parse(fs.readFileSync(process.argv[2],'utf8')), out=process.argv[3];
const only=process.argv[4]; // اختياري: main فقط عند تحديث النسب
const jobs=only==='post'?[['post','',16.8,'jpeg'],['end','',2.0,'jpeg']]: // حلقة «بعد المباراة» (build_post.py)
 [['hook','',3.0,'jpeg'],['main','',15.3,'jpeg'],['end','',2.0,'jpeg'],['ovl','open',3.0,'png'],['ovl','hand',2.6,'png'],['ovl','cta',2.2,'png']].filter(j=>!only||j[0]===only);
(async()=>{const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.addInitScript(s=>{window.SPEC=s},spec);
for(const [m,k,dur,fmt] of jobs){const dir=`${out}/${m}${k}`; fs.rmSync(dir,{recursive:true,force:true}); fs.mkdirSync(dir,{recursive:true});
 await p.goto('file://'+path.resolve(__dirname,'gfx.html')+`?mode=${m}&k=${k}`); await p.evaluate(()=>document.fonts.ready);
 await p.evaluate(()=>Promise.all([...document.images].map(i=>i.complete?1:new Promise(r=>{i.onload=i.onerror=r}))));
 const n=Math.round(dur*30); for(let i=0;i<n;i++){await p.evaluate(t=>render(t),i/30);
  if(i===0) await p.waitForTimeout(150);
  await p.screenshot({path:`${dir}/f${String(i).padStart(4,'0')}.${fmt==='png'?'png':'jpg'}`,type:fmt,quality:fmt==='jpeg'?92:undefined,omitBackground:fmt==='png'});}}
await b.close();})();
