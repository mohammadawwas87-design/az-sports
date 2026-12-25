// node render-h.js w01 yt (horizontal weekly) [--stills 0.2,5,16] [--from S --to S]
// Renders frames of player.html and pipes them into ffmpeg -> <ep>/video-<variant>.mp4 (silent; mix.py adds audio)
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
(async () => {
  const [ep, variant] = process.argv.slice(2);
  const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
  const dir = path.join(__dirname, ep);
  const data = {
    episode: JSON.parse(fs.readFileSync(path.join(dir, 'episode.json'))),
    timeline: JSON.parse(fs.readFileSync(path.join(dir, `timeline-${variant}.json`))),
    epdir: ep,
  };
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.addInitScript(d => { window.__DATA = d; }, data);
  await page.goto('file://' + path.join(__dirname, 'player-h.html'));
  await page.evaluate(() => window.__ready);
  const stage = await page.$('#stage');
  if (arg('--stills')) {
    for (const s of arg('--stills').split(',')) {
      await page.evaluate(t => window.render(t), +s);
      await page.waitForTimeout(60);
      await stage.screenshot({ path: path.join(dir, `still-${variant}-${s}.png`) });
    }
    await browser.close(); return;
  }
  const fps = data.timeline.fps, t0 = +(arg('--from') || 0), t1 = +(arg('--to') || data.timeline.duration);
  const out = arg('--out') ? path.join(dir, arg('--out')) : path.join(dir, `video-${variant}.mp4`);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-i', '-',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const n = Math.round((t1 - t0) * fps);
  for (let f = 0; f < n; f++) {
    await page.evaluate(t => window.render(t), t0 + f / fps);
    const buf = await stage.screenshot({ type: 'jpeg', quality: 92 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (f % 250 === 0) process.stdout.write(`frame ${f}/${n}\n`);
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
  await browser.close();
  console.log('wrote', out);
})();
