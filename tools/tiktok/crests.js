// يُشغَّل بعد scrape.js في تبويب على https://cdn.sportfeeds.io/ (نفس التبويب بعد التنقل، window.name يحمل الروابط)
(async () => {
  let urls = []; try { urls = JSON.parse(window.name) } catch (e) {}
  const out = {};
  for (const u of urls) { const p = new URL(u).pathname; let b = null; for (const v of [p.replace('/small/', '/large/'), p]) { const r = await fetch(v).catch(() => null); if (r && r.ok) { b = await r.blob(); break; } } if (b) out[p.split('/').pop()] = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b) }); }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(out)], { type: 'application/json' })); a.download = 'kooora_crests.json'; document.body.appendChild(a); a.click();
  return Object.keys(out).length;
})()
