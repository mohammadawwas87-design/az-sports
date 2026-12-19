const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  for (const f of process.argv.slice(2)) {
    const [file,w,h] = f.split(':');
    await p.setViewportSize({width:+w, height:+h});
    await p.goto('file://' + process.cwd() + '/' + file);
    await p.screenshot({path: file.replace(/\.(svg|html)$/, '.png')});
  }
  await b.close();
})();
