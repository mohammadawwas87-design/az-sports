// نشر انستغرام عبر الواجهة الرسمية (Instagram API with Instagram Login) — حساب azsportnet
// التوكن: سرّ IG_TOKEN في Cloudflare (لا يُكتب في المستودع). بعد أول تجديد يُحفظ التوكن المجدَّد في KV (ig:tok)
// ويُفضَّل على السرّ، لأن الخزنة لا تستطيع تعديل أسرارها بنفسها.
// الطابور: tools/social/ig-queue.json في المستودع (يُنشر مع الخزنة). كل عنصر:
//   { "id": "فريد", "at": "ISO وقت النشر", "type": "image|carousel|reel|story|story_video",
//     "url": "/assets/... أو رابط كامل", "urls": [...للكاروسيل], "caption": "..." }
// النتيجة تُحفظ في KV (igq:<id>) وتُقرأ من /ig/status?id=<id> — لا يُعاد نشر عنصر نُشر أو فشل نهائياً.

// توكن يبدأ بـ IG ← graph.instagram.com؛ توكن فيسبوك (EA…، تسجيل الدخول الموحّد) ← graph.facebook.com عبر الصفحة المرتبطة
const GI = 'https://graph.instagram.com/v21.0', GF = 'https://graph.facebook.com/v21.0';
const base = tok => /^EA/.test(tok) ? GF : GI;
const SITE = 'https://azsport.net';

async function token(env) {
  const kv = env.ARTICLES && await env.ARTICLES.get('ig:tok');
  return String(kv || env.IG_TOKEN || '').trim().replace(/^['"]|['"]$/g, '');
}

// تهدئة: إذا حظرت ميتا الوصول (حد/نشاط غير معتاد) نوقف كل الطلبات 30 دقيقة بدل التكرار كل دقيقة
const BLOCK = new Request('https://az-sports-cache/ig-block');
const isBlock = m => /access blocked|unusual activity|rate limit|too many|\(#4\)|\(#17\)|\(#32\)|\(#613\)|\(#368\)/i.test(String(m || ''));
async function noteErr(msg) { if (isBlock(msg)) await caches.default.put(BLOCK, new Response(String(msg).slice(0, 200), { headers: { 'Cache-Control': 'public, max-age=1800' } })).catch(() => null); }
async function gget(path, tok, params = {}) {
  const u = new URL(base(tok) + path); for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  u.searchParams.set('access_token', tok);
  const r = await fetch(u); const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) { const m = (j.error && j.error.message) || ('HTTP ' + r.status); await noteErr(m); throw new Error(m); }
  return j;
}
async function gpost(path, tok, params) {
  const b = new URLSearchParams(params); b.set('access_token', tok);
  const r = await fetch(base(tok) + path, { method: 'POST', body: b });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) { const m = (j.error && (j.error.error_user_msg || j.error.message)) || ('HTTP ' + r.status); await noteErr(m); throw new Error(m); }
  return j;
}

const abs = u => /^https?:\/\//.test(u) ? u : SITE + (u.startsWith('/') ? u : '/' + u);

async function me(env) {
  const tok = await token(env); if (!tok) throw new Error('لا يوجد توكن');
  const MEC = new Request('https://az-sports-cache/ig-me');
  const cc = await caches.default.match(MEC); if (cc) { const o = await cc.json().catch(() => null); if (o && o.user_id) return { tok, ...o }; }
  const cached = env.ARTICLES && await env.ARTICLES.get('ig:me', { type: 'json' });
  if (cached && cached.user_id) { await caches.default.put(MEC, new Response(JSON.stringify(cached), { headers: { 'Cache-Control': 'public, max-age=86400' } })).catch(() => null); return { tok, ...cached }; }
  let o;
  if (/^EA/.test(tok)) {
    // حساب انستغرام المهني المرتبط بإحدى صفحات فيسبوك التي يملك التوكن صلاحيتها
    const pg = await gget('/me/accounts', tok, { fields: 'name,instagram_business_account{id,username}', limit: '50' });
    const hit = (pg.data || []).map(p => p.instagram_business_account).filter(Boolean);
    // مستخدم نظام في محفظة أعمال: الصفحات والحسابات تأتي من المحفظة لا من /me/accounts
    if (!hit.length) {
      const bz = await gget('/me/businesses', tok, { fields: 'id,name', limit: '20' }).catch(() => ({ data: [] }));
      for (const b of bz.data || []) {
        for (const ep of ['/owned_pages', '/client_pages']) {
          const op = await gget('/' + b.id + ep, tok, { fields: 'name,instagram_business_account{id,username}', limit: '50' }).catch(() => ({ data: [] }));
          for (const p of op.data || []) if (p.instagram_business_account) hit.push(p.instagram_business_account);
        }
      }
      // حساب انستغرام مُشارَك مباشرة كأصل عبر تسجيل الدخول الموحّد (بدون صفحة فيسبوك)
      if (!hit.length) {
        const d = await gget('/' + (env.IG_USER_ID || '17841450034427486'), tok, { fields: 'id,username' }).catch(() => null);
        if (d && d.id) hit.push(d);
      }
      if (!hit.length) {
        const pm = await gget('/me/permissions', tok).catch(() => ({ data: [] }));
        const who = await gget('/me', tok, { fields: 'id,name' }).catch(() => ({}));
        throw new Error('لا حساب انستغرام ظاهر للتوكن | المستخدم: ' + (who.name || '?') + ' | محافظ: ' + (bz.data || []).map(b => b.name).join('،') + ' | صلاحيات: ' + (pm.data || []).filter(x => x.status === 'granted').map(x => x.permission).join(','));
      }
    }
    const ig = hit.find(a => a.username === 'azsportnet') || hit[0];
    if (!ig) throw new Error('التوكن صالح لكن لا يوجد حساب انستغرام مرتبط بصفحة فيسبوك ضمن صلاحياته (' + (pg.data || []).length + ' صفحة)');
    o = { user_id: ig.id, username: ig.username };
  } else {
    const j = await gget('/me', tok, { fields: 'user_id,username' });
    o = { user_id: j.user_id, username: j.username };
  }
  await caches.default.put(new Request('https://az-sports-cache/ig-me'), new Response(JSON.stringify(o), { headers: { 'Cache-Control': 'public, max-age=86400' } })).catch(() => null);
  if (env.ARTICLES) await env.ARTICLES.put('ig:me', JSON.stringify(o), { expirationTtl: 86400 }).catch(() => null);
  return { tok, ...o };
}

// الفيديو يحتاج وقتاً للمعالجة قبل النشر
async function waitReady(id, tok, maxMs = 25000) {
  const t0 = Date.now();
  while (Date.now() - t0 < maxMs) {
    const s = await gget('/' + id, tok, { fields: 'status_code' });
    if (s.status_code === 'FINISHED') return true;
    if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') throw new Error('فشل معالجة الوسائط: ' + s.status_code);
    await new Promise(z => setTimeout(z, 4000));
  }
  return false;
}

// يبني الحاوية ويرجع معرّفها (بدون نشر)
async function createContainer(it, uid, tok) {
  const cap = String(it.caption || '').slice(0, 2200);
  const isVid = u => /\.(mp4|mov)(\?|$)/i.test(u);
  switch (it.type) {
    case 'image': return (await gpost(`/${uid}/media`, tok, { image_url: abs(it.url), caption: cap })).id;
    case 'story': return (await gpost(`/${uid}/media`, tok, isVid(it.url) ? { media_type: 'STORIES', video_url: abs(it.url) } : { media_type: 'STORIES', image_url: abs(it.url) })).id;
    case 'story_video': return (await gpost(`/${uid}/media`, tok, { media_type: 'STORIES', video_url: abs(it.url) })).id;
    case 'reel': return (await gpost(`/${uid}/media`, tok, { media_type: 'REELS', video_url: abs(it.url), caption: cap, share_to_feed: 'true' })).id;
    case 'carousel': {
      const kids = [];
      for (const u of (it.urls || []).slice(0, 10)) kids.push((await gpost(`/${uid}/media`, tok, isVid(u) ? { media_type: 'VIDEO', video_url: abs(u), is_carousel_item: 'true' } : { image_url: abs(u), is_carousel_item: 'true' })).id);
      if (kids.length < 2) throw new Error('الكاروسيل يحتاج عنصرين على الأقل');
      for (const k of kids) await waitReady(k, tok, 20000);
      return (await gpost(`/${uid}/media`, tok, { media_type: 'CAROUSEL', children: kids.join(','), caption: cap })).id;
    }
  }
  throw new Error('نوع غير معروف: ' + it.type);
}

// خطوة واحدة لكل عنصر في كل دقيقة: إنشاء الحاوية، ثم (في دقيقة لاحقة إن لزم) النشر — حتى لا يطول تشغيل واحد
// حالة العنصر: KV أساساً، ونسخة في الكاش احتياطاً حين يُستنفد حد كتابات KV اليومي (حتى لا تُعاد الحاوية كل دقيقة)
const stReq = key => new Request('https://az-sports-cache/igst/' + encodeURIComponent(key));
async function loadSt(KV, key) {
  const k = await KV.get(key, { type: 'json' }).catch(() => null); if (k) return k;
  const c = await caches.default.match(stReq(key)); return c ? await c.json().catch(() => null) : null;
}
async function saveSt(KV, key, st) {
  await caches.default.put(stReq(key), new Response(JSON.stringify(st), { headers: { 'Cache-Control': 'public, max-age=172800' } })).catch(() => null);
  await KV.put(key, JSON.stringify(st), { expirationTtl: 60 * 86400 }).catch(() => null);
}
async function step(env, it) {
  const KV = env.ARTICLES, key = 'igq:' + it.id;
  const st = (await loadSt(KV, key)) || { tries: 0 };
  if (st.done || st.failed) return;
  // حماية من التكرار حتى لو فشلت كتابة KV (حد الكتابات اليومي): نتحقق من انستغرام نفسه ومن علامة في الكاش
  const flag = new Request('https://az-sports-cache/igpub/' + encodeURIComponent(it.id));
  if (await caches.default.match(flag)) return;
  try {
    const { tok, user_id } = await me(env);
    if (!st.container && /^(image|carousel|reel)$/.test(it.type) && it.caption) {   // فحص التكرار مرة واحدة قبل إنشاء الحاوية فقط
      const cap = String(it.caption).trim(), since = Date.parse(it.at || 0) - 36e5;
      const md = await gget('/' + user_id + '/media', tok, { fields: 'id,caption,timestamp,permalink', limit: '15' }).catch(() => null);
      const hit = md && (md.data || []).find(x => String(x.caption || '').trim() === cap && Date.parse(x.timestamp) >= since);
      if (hit) {
        await caches.default.put(flag, new Response('1', { headers: { 'Cache-Control': 'public, max-age=172800' } }));
        await saveSt(KV, key, { ...st, done: true, media_id: hit.id, permalink: hit.permalink, at: hit.timestamp, dedup: true });
        return;
      }
    }
    if (!st.container) { st.container = await createContainer(it, user_id, tok); st.created = new Date().toISOString(); }
    const s = await gget('/' + st.container, tok, { fields: 'status_code' });
    if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') throw new Error('فشل معالجة الوسائط: ' + s.status_code);
    if (s.status_code && s.status_code !== 'FINISHED') { st.state = s.status_code; await saveSt(KV, key, st); return; }
    const p = await gpost(`/${user_id}/media_publish`, tok, { creation_id: st.container });
    st.done = true; st.media_id = p.id; st.at = new Date().toISOString();
    await caches.default.put(flag, new Response('1', { headers: { 'Cache-Control': 'public, max-age=172800' } })).catch(() => null);
    try { const m = await gget('/' + p.id, tok, { fields: 'permalink' }); st.permalink = m.permalink; } catch (e) {}
  } catch (e) {
    st.err = String(e.message || e).slice(0, 300);
    if (isBlock(st.err)) st.state = 'blocked';           // حظر مؤقت من ميتا: لا يُحسب محاولة فاشلة، يُعاد تلقائياً بعد رفعه
    else { st.tries++; if (st.tries >= 3) st.failed = true; }
    delete st.container;   // حاوية جديدة في المحاولة القادمة
  }
  await saveSt(KV, key, st);
}

async function queue(env) {
  if (!env.ASSETS) return [];
  const r = await env.ASSETS.fetch(new Request(SITE + '/tools/social/ig-queue.json'));
  if (!r.ok) return [];
  const q = await r.json().catch(() => []);
  return Array.isArray(q) ? q : [];
}

// تجديد التوكن (صلاحيته 60 يوماً): مرة كل 7 أيام
async function refresh(env) {
  const KV = env.ARTICLES, last = Number(await KV.get('ig:refreshed') || 0);
  if (Date.now() - last < 7 * 86400e3) return;
  const tok = await token(env); if (!tok || /^EA/.test(tok)) return;   // توكن مستخدم النظام في فيسبوك لا ينتهي
  const u = new URL('https://graph.instagram.com/refresh_access_token');
  u.searchParams.set('grant_type', 'ig_refresh_token'); u.searchParams.set('access_token', tok);
  const r = await fetch(u); const j = await r.json().catch(() => ({}));
  if (j.access_token) { await KV.put('ig:tok', j.access_token); await KV.put('ig:refreshed', String(Date.now())); await KV.delete('ig:refresh_err'); }
  else await KV.put('ig:refresh_err', JSON.stringify({ at: new Date().toISOString(), err: (j.error && j.error.message) || 'unknown' }));
}

export async function igCron(env) {
  if (!env.ARTICLES || !(await token(env))) return;
  if ((await env.ARTICLES.get('ig:kill')) === '1') return;   // زر الإيقاف
  if (await caches.default.match(BLOCK)) return;              // تهدئة بعد حظر من ميتا
  const now = Date.now();
  // نافذة 2 يوم: المنشورات المعلّقة بسبب الحظر تبقى قابلة للنشر بعد رفعه
  const due = (await queue(env)).filter(it => it && it.id && it.type && !it.manual && Date.parse(it.at || 0) <= now && now - Date.parse(it.at || 0) < 2 * 86400e3);
  let n = 0;
  for (const it of due) {
    if (n >= 3) break;
    const st = await loadSt(env.ARTICLES, 'igq:' + it.id);
    if (st && st.failed && isBlock(st.err)) { st.failed = false; st.tries = 0; await saveSt(env.ARTICLES, 'igq:' + it.id, st); }   // فشل بسبب الحظر فقط → يُعاد
    else if (st && (st.done || st.failed)) continue;   // المنشور سابقاً لا يحجز مكاناً
    await step(env, it); n++;
  }
  const mi = new Date().getUTCMinutes(), h = new Date().getUTCHours();
  if (h === 2 && mi === 17) await refresh(env).catch(() => null);
  if (h === 20 && mi === 3) await snapshot(env).catch(() => null);
}

// لقطة يومية لأرقام الحساب (للتقرير الأسبوعي) — KV ig:snap:<YYYY-MM-DD>، تبقى 120 يوماً
async function accountNumbers(env) {
  const m = await me(env);
  const a = await gget('/' + m.user_id, m.tok, { fields: 'followers_count,follows_count,media_count' });
  return { m, followers: a.followers_count ?? null, following: a.follows_count ?? null, posts: a.media_count ?? null };
}
async function snapshot(env) {
  const { followers, posts } = await accountNumbers(env);
  const d = new Date().toISOString().slice(0, 10);
  await env.ARTICLES.put('ig:snap:' + d, JSON.stringify({ d, followers, posts }), { expirationTtl: 86400 * 120 });
}

// أرقام الحساب وآخر المنشورات (للقياس) — بدون أي سرّ، مخزّنة 10 دقائق
async function stats(env) {
  const ck = new Request('https://az-sports-cache/ig-stats');
  const hc = await caches.default.match(ck); if (hc) return await hc.json();
  const { m, followers, following, posts } = await accountNumbers(env);
  const md = await gget('/' + m.user_id + '/media', m.tok, { fields: 'id,caption,media_type,media_product_type,timestamp,like_count,comments_count,permalink', limit: '30' }).catch(() => ({ data: [] }));
  const media = [];
  for (const x of md.data || []) {
    const o = { id: x.id, title: String(x.caption || '').split('\n')[0].slice(0, 80), type: x.media_product_type || x.media_type, at: x.timestamp, likes: x.like_count ?? null, comments: x.comments_count ?? null, url: x.permalink };
    const ins = media.length >= 8 ? null : await gget('/' + x.id + '/insights', m.tok, { metric: 'reach,views,saved,shares' }).catch(() => null);
    if (ins) for (const v of ins.data || []) o[v.name] = (v.values && v.values[0] && v.values[0].value) ?? v.total_value?.value ?? null;
    media.push(o);
  }
  const snaps = [];
  for (let i = 0; i < 35; i++) {
    const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    const s = await env.ARTICLES.get('ig:snap:' + d, { type: 'json' }); if (s) snaps.push(s);
  }
  const out = { t: Date.now(), username: m.username, followers, following, posts, media, snaps };
  await caches.default.put(ck, new Response(JSON.stringify(out), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' } }));
  return out;
}

// نقاط قراءة عامة لا تكشف أي سرّ
export async function igPublic(url, env, json) {
  if (url.pathname === '/ig/health') {
    try {
      const m = await me(env);
      return json({ ok: true, username: m.username, kill: (await env.ARTICLES.get('ig:kill')) === '1', refreshed: Number(await env.ARTICLES.get('ig:refreshed') || 0) || null, refresh_err: await env.ARTICLES.get('ig:refresh_err', { type: 'json' }) });
    } catch (e) { const t = await token(env); return json({ ok: false, error: String(e.message || e).slice(0, 200), token_len: t.length, token_kind: /^IG/.test(t) ? 'instagram' : /^EA/.test(t) ? 'facebook' : 'other' }, 200); }
  }
  if (url.pathname === '/ig/stats') {
    if (await caches.default.match(BLOCK)) return json({ ok: false, error: 'تهدئة مؤقتة بعد حظر من ميتا' }, 200);
    try { return json(await stats(env)); } catch (e) { return json({ ok: false, error: String(e.message || e).slice(0, 200) }, 200); }
  }
  if (url.pathname === '/ig/status') {
    const id = String(url.searchParams.get('id') || '').slice(0, 120);
    if (!id) return json({ error: 'id مطلوب' }, 400);
    const st = await loadSt(env.ARTICLES, 'igq:' + id);
    if (!st) return json({ id, state: 'pending' });
    return json({ id, done: !!st.done, failed: !!st.failed, state: st.done ? 'published' : st.failed ? 'failed' : (st.state || 'processing'), permalink: st.permalink || null, at: st.at || null, err: st.err || null });
  }
  return null;
}
