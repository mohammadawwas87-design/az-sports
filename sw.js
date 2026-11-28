// AZ SPORT — عامل خدمة بسيط: الصفحات من الشبكة أولاً، الملفات الثابتة من الذاكرة
const C = 'az-v2';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(['/', '/assets/css/style.css', '/assets/img/logo-128.jpg']).catch(() => {}))); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  if (r.mode === 'navigate') { e.respondWith(fetch(r).catch(() => caches.match(r).then(x => x || caches.match('/')))); return; }
  // (29) ملفات الشيفرة والتصميم ذات رقم إصدار ?v= لا تتغير: من الذاكرة فوراً
  if (/\.(js|css|json)$/.test(u.pathname) && u.searchParams.has('v')) {
    e.respondWith(caches.open(C).then(c => c.match(r).then(x => x || fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }))));
    return;
  }
  if (/\.(png|jpg|jpeg|webp|svg|woff2?)$/.test(u.pathname)) {
    e.respondWith(caches.open(C).then(c => c.match(r).then(x => x || fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }))));
  }
});
