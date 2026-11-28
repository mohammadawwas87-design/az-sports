// AZ SPORT — عامل خدمة بسيط: الصفحات من الشبكة أولاً، الملفات الثابتة من الذاكرة
const C = 'az-v3';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(['/', '/assets/css/style.css', '/assets/img/logo-128.jpg']).catch(() => {}))); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C && x !== 'az-meta').map(x => caches.delete(x)))).then(() => self.clients.claim())); });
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
// (ق) إشعارات الأهداف: الخادم يرسل تنبيهاً بلا محتوى، والتطبيق يجلب آخر حدث ويعرضه
self.addEventListener('push', e => {
  e.waitUntil(fetch('/api/push/recent', { cache: 'no-store' }).then(r => r.json()).catch(() => ({ events: [] })).then(async d => {
    const favs = await caches.open('az-meta').then(c => c.match('/favs')).then(r => r ? r.json() : []).catch(() => []);
    const ids = favs.map(t => +t.id);
    const ev = (d.events || []).find(x => !ids.length || x.teams.some(t => ids.includes(+t))) || (d.events || [])[0];
    return self.registration.showNotification(ev ? 'AZ SPORT ⚽' : 'AZ SPORT', { body: ev ? ev.text : 'تحديث جديد لفرقك', icon: '/assets/img/icon-192.png', badge: '/assets/img/icon-192.png', tag: ev ? 'g' + ev.id : 'az', renotify: true, data: { url: ev ? ev.url : '/' }, dir: 'rtl', lang: 'ar' });
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil(clients.matchAll({ type: 'window' }).then(L => { for (const c of L) if ('focus' in c) { c.navigate(url); return c.focus(); } return clients.openWindow(url); }));
});
