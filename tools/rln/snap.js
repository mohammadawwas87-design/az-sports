const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto('file://'+process.cwd()+'/ep.html');await p.waitForTimeout(600);
for(const t of process.argv.slice(2)){await p.evaluate(x=>render(x),+t);await p.screenshot({path:`s_${t}.jpg`,type:'jpeg',quality:80});}
await b.close();})();
