const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();
for(const [name,h,dt,dh,fb,stk] of [['post',1350,170,1020,50,0],['story',1920,250,1020,120,1]]){
const p=await b.newPage({viewport:{width:1080,height:h}});await p.goto('file://'+__dirname+'/card.html');
await p.evaluate(([h,dt,dh,fb,stk])=>{const r=document.documentElement.style;r.setProperty('--h',h+'px');r.setProperty('--dt',dt+'px');r.setProperty('--dh',dh+'px');r.setProperty('--fb',fb+'px');if(!stk)document.getElementById('sticker').remove();},[h,dt,dh,fb,stk]);
await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);await p.screenshot({path:__dirname+`/audience-archive-001-${name}.png`});}
await b.close();})();
