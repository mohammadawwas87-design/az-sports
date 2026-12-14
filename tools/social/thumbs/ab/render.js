const {chromium}=require('playwright');const fs=require('fs');
const variants={
 'mem02-b36.jpg':'<div class="g" style="font-size:190px">36</div><div class="w" style="font-size:92px">مباراة..</div><div class="w" style="font-size:92px">انتهت هنا</div>',
 'mem02-c21.jpg':'<div class="w" style="font-size:104px">سقطت</div><div class="w" style="font-size:104px">الأرجنتين</div><div class="g" style="font-size:150px;direction:ltr">2–1</div>'
};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:720}});
const html=fs.readFileSync('ab.html','utf8');
for(const [f,v] of Object.entries(variants)){fs.writeFileSync('tmp.html',html.replace('VAR',v));
await p.goto('file://'+process.cwd()+'/tmp.html');await p.waitForTimeout(400);
await p.locator('#c').screenshot({path:f,type:'jpeg',quality:92});}
await b.close();})();
