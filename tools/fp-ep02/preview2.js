const {chromium}=require('playwright'),path=require('path');
(async()=>{const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1080,height:1920}}); const out=process.argv[2];
const shots=[['hook','',1.6],['hook','',2.7],['main','',2.2],['main','',5],['main','',7.6],['main','',12],['main','',15],['ovl','open',2]];
let i=0; for(const [m,k,t] of shots){await p.goto('file://'+path.resolve(__dirname,'gfx2.html')+`?mode=${m}&k=${k}`); await p.evaluate(()=>document.fonts.ready); await p.evaluate(t=>render(t),t); await p.waitForTimeout(150); await p.screenshot({path:`${out}/p${i++}.png`});}
await b.close();})();
