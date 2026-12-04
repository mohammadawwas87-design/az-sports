const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1920,height:1080}});
await p.goto('file://'+__dirname+'/episode.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(500);
const ts=process.argv.slice(2).map(Number);
for(const t of ts){await p.evaluate(t=>render(t),t);await p.screenshot({path:`/tmp/claude-0/-home-claude-az-sports/2f25d302-a497-516a-83c7-f6483c0c26a0/scratchpad/s_${t}.jpg`,type:'jpeg',quality:70});}
await b.close();})();
