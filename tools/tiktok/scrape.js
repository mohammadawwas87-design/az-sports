// يُشغَّل في صفحة https://www.kooora.com/ (عبر javascript_tool) — يضغط «أمس/اليوم/غداً» ويجمع المباريات
(async () => {
  const parse = () => [...document.querySelectorAll('a.fco-match-card')].map(c => { const q = s => c.querySelector(s); const tm = [...c.querySelectorAll('.fco-match-card__team')]; const nm = e => (e.querySelector('.fco-long-name') || e).innerText.trim(); const im = e => { const i = e.querySelector('img'); return i ? i.src : null };
    return { comp: q('.fco-match-card__competition')?.innerText.trim(), state: c.dataset.state, st: q('.fco-match-card__state')?.innerText.trim(), home: nm(tm[0]), away: nm(tm[1]), hc: im(tm[0]), ac: im(tm[1]), sh: q('.fco-match-card__score--home')?.innerText.trim(), sa: q('.fco-match-card__score--away')?.innerText.trim(), extra: c.innerText.includes('بالركلات') ? 1 : null } });
  const out = {};
  const btns = [...document.querySelectorAll('button.fco-calendar-day')];
  for (const lbl of ['أمس', 'اليوم', 'غداً', 'بعد غد']) {
    let b = lbl === 'بعد غد' ? btns[btns.findIndex(e => e.innerText.trim() === 'غداً') + 1] : btns.find(e => e.innerText.trim() === lbl);
    if (!b) continue; b.click(); await new Promise(r => setTimeout(r, 3500)); out[lbl] = parse(); }
  window.__k = out; window.name = JSON.stringify([...new Set(Object.values(out).flat().flatMap(m => [m.hc, m.ac]).filter(Boolean).map(u => u.split('?')[0]))]);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(out)], { type: 'application/json' })); a.download = 'kooora_days.json'; document.body.appendChild(a); a.click();
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.length]));
})()
