import { EmailMessage } from 'cloudflare:email';
import MANUAL from '../data/manual-scores.json';   // نتائج يدوية موثّقة لمباريات لا يغطيها أي مزوّد (مصدران متفقان على الأقل)
import KOOORA from '../data/kooora-news.json';   // أخبار كووورة المعاد صياغتها كلياً (قرار المالك 7 ديسمبر): تُنشر تلقائياً عبر koooraImport
import RPMANUAL from '../data/manual-reports.json';   // تقارير مكتوبة يدوياً من بيانات المباريات حين يتوقف التوليد الآلي (قرار محمد 15 ديسمبر 2026): تُنشر مرة واحدة عبر manualReportsImport
import { igCron, igPublic } from './instagram.js';
import { breakingApi, digestApi } from './breaking.js';   // شريط العاجل   // نشر انستغرام عبر الواجهة الرسمية
import { stadiumFix, encInit, encCron, encSSR, encApi, encAdmin, encSitemap, dbLock, dbUnlock, playerCron } from './encyclopedia.js';
/**
 * AZ SPORTS — الخزنة الوسيطة (Cloudflare Worker)
 *
 * تسأل مزوّدي البيانات بنفسها، تحفظ الجواب مؤقتاً، وكل زوار الموقع يقرأون منها.
 * المفاتيح لا تُكتب هنا أبداً، بل توضع في Cloudflare كـ "Secret":
 *   API_FOOTBALL_KEY   ← المصدر الرئيسي (كل دوريات العالم، 100 طلب يومياً)
 *   FOOTBALL_DATA_KEY  ← اختياري: احتياطي + تحديث كل دقيقة للدوريات الكبرى
 *
 * توزيع الأدوار:
 *   GET /matches?date=2026-11-28  → الرئيسية: جدول اليوم لكل الدوريات         (API-Football + نتائج football-data كل دقيقة)
 *   GET /match?id=af123           → صفحة المباراة: الأحداث والتشكيلة والإحصائيات (API-Football، طلب واحد ومحفوظ)
 *   GET /standings?code=PL        → صفحة البطولة: الترتيب والهدافون           (football-data.org)
 *   GET /standings?league=307     → ترتيب الدوريات العربية                      (API-Football، يُحفظ 6 ساعات)
 *   GET /team?name=Arsenal        → ملف الفريق: الملعب والتأسيس والشعار        (TheSportsDB، مجاني بلا مفتاح)
 *   GET /news?team=8633           → الأخبار بعناوين عربية                     (تيفو، tifo.elyoxe.com)
 *   GET /players?comp=47          → الهدافون والصناع والأعلى تقييماً           (تيفو)
 *   GET /player?id=737066         → ملف اللاعب وسجل مبارياته                  (تيفو)
 *   GET /names                    → أسماء الأندية بالعربي لتكميل قاموسنا       (تيفو)
 *   GET /tmatch?id=1000021474     → المباراة كاملة: أحداث، تشكيلة، xG، خريطة تسديد (تيفو)
 *   GET /tteam?id=101919          → النادي: التشكيلة والمباريات والانتقالات      (تيفو)
 *   GET /tstandings?comp=536      → جدول الترتيب بأسماء عربية                    (تيفو)
 *   GET /arabs                    → اللاعبون العرب في أوروبا وأرقامهم            (تيفو)
 *   GET /transfers                → الصفقات والإشاعات                           (تيفو)
 *   GET /watch?id=6580842         → القنوات الناقلة والمعلقون والبث الرسمي       (تيفو / كووورة)
 *   GET /extra?comp=536&kind=sim  → محاكاة اللقب والهبوط، تشكيلة الجولة         (تيفو)
 *   GET /comps                    → كل البطولات المتاحة                         (تيفو)
 *   GET /search                   → فهرس البحث: أندية، لاعبون، بطولات            (تيفو)
 *   GET /videos                   → ملخصات وأهداف المباريات                     (ScoreBat، مفتاح SCOREBAT_TOKEN)
 *   GET /articles , /article?id=  → أخبار تحرير AZ SPORT                         (مخزن ARTICLES في Cloudflare)
 *   POST /admin/article           → نشر خبر (كلمة سر ADMIN_PASSWORD)
 *   GET /health                   → فحص أن الخزنة تعمل والمفاتيح موجودة
 *
 * شرط تيفو: رابط ظاهر إلى tifo.elyoxe.com قرب بياناتهم، وعدم الطلب أسرع من كل 10 ثوانٍ.
 */

const AF_BASE = 'https://v3.football.api-sports.io';
// كل طلبات API-Football في الخادم تمر بطابور واحد متتالٍ (فاصل 300ms): رفض «Too many requests per minute» كان يأتي من تزامن طلب الجدول اليومي والمباشر والأرشيف في الدقيقة نفسها فيتجمّد المباشر (12 ديسمبر)
let AFQ = Promise.resolve(), AFQ_LAST = 0;
function afFetch0(u, o, dx) { const q0 = Date.now(); const p = AFQ.then(async () => { if (dx) { dx.q = (dx.q || 0) + Date.now() - q0; dx.at1 = dx.at1 || new Date().toISOString(); } const w = AFQ_LAST + 300 - Date.now(); if (w > 0) await new Promise(z => setTimeout(z, w)); AFQ_LAST = Date.now(); return fetch(u, o); }); AFQ = Promise.race([p, new Promise(z => setTimeout(z, 15e3))]).then(() => null, () => null); return p; }   // طلب معلّق لا يوقف الطابور أكثر من 15 ثانية
// رفض لحظي من API-Football («Too many requests per minute» مع بقاء 448 من 450 في الدقيقة — فحص 16 ديسمبر: نحو ربع الطلبات تُرفض رغم الاستهلاك الضئيل، فتظهر صفحة المباراة «أعد المحاولة» ويعود الجدول والمباريات من تيفو المجمّد):
// كل الطلبات تُعاد هنا حتى 5 محاولات بمهلات متزايدة مع تفاوت عشوائي (1.5 ← 3 ← 5 ← 8 ثوانٍ تقريباً) خارج الطابور حتى لا يتوقف بقية الطلبات أثناء الانتظار
// مدة «ذاكرة الفشل» لـ API-Football: 30 دقيقة فقط لأخطاء الحساب (المفتاح/حصة اليوم/إيقاف الحساب)، و30 ثانية لغيرها (رفض لحظي، 5xx، خطأ في معامل طلب واحد مثل اسم فريق في البحث).
// فحص 16 ديسمبر: صفحة فريق واحدة يُرفض طلبها لحظياً كانت تضع af-fail نصف ساعة فتعرض كل صفحات المباريات بيانات أساسية بلا أحداث ولا تشكيلة
const afFailTtl = e => /token|"requests"|request limit for the day|suspend/i.test(String(e || '')) && !/rateLimit|per minute/i.test(String(e || '')) ? 1800 : 30;
async function afFetch(u, o, dx) {   // dx (اختياري): تشخيص التوقيت — انتظار الطابور q (ms) وعدد المحاولات tries ووقت أول طلب at1
  const waits = [1500, 3000, 5000, 8000];
  for (let i = 0; ; i++) {
    if (dx) dx.tries = i + 1;
    const r = await afFetch0(u, o, dx);
    let limited = r.status === 429, txt = null;
    if (!limited && r.ok) { txt = await r.text(); limited = /"rateLimit"/.test(txt.slice(0, 1000)); }
    if (limited && i < waits.length) { await new Promise(z => setTimeout(z, waits[i] + Math.floor(Math.random() * 700))); continue; }
    return txt == null ? r : new Response(txt, { status: r.status, statusText: r.statusText, headers: r.headers });
  }
}
const FD_BASE = 'https://api.football-data.org/v4';
const TSDB_BASE = 'https://www.thesportsdb.com/api/v1/json/123';  // المفتاح العام المجاني
const TIFO = 'https://tifo.elyoxe.com/v1';
const TZ = 'Asia/Riyadh';          // اليوم يُحسب بتوقيت مكة (UTC+3)
const TZ_OFFSET_H = 3;


// سجلات الأخطاء: كتابة واحدة كل 30 دقيقة لكل مفتاح على الأكثر (حد كتابات KV اليومي)
async function logErr(env, key, val) {
  if (!env.ARTICLES) return;
  const flag = new Request('https://az-sports-cache/errlog/' + encodeURIComponent(key));
  if (await caches.default.match(flag)) return;
  await caches.default.put(flag, new Response('1', { headers: { 'Cache-Control': 'public, max-age=1800' } }));
  await env.ARTICLES.put(key, typeof val === 'string' ? val : JSON.stringify(val));
}
export default {
  // يُشغَّل كل ساعة من إعداد Cron في Cloudflare
  async scheduled(event, env, ctx) {
    env = memoEnv(env); ENV0 = env;
    encInit({ sparql, wdApi, tifo, cached, json, hx, nkey, arN });
    // كل دقيقة: مراقبة الأهداف وإرسال الإشعارات؛ كل ساعة: غرفة الأخبار
    if (event.cron === '* * * * *') { ctx.waitUntil(goalWatch(env, ctx).catch(() => null));
      ctx.waitUntil(igCron(env).catch(e => logErr(env, 'ig:cron_err', String(e && e.message || e).slice(0, 300))));
      // مباشر API-Football: المهمة المجدولة وحدها تطلبه (مرتين في الدقيقة، عند الثانية 15 و45 بعيداً عن طلب الجدول اليومي عند الثانية 0) وتحفظه في KV للزوار
      if (env.API_FOOTBALL_KEY) for (const w of [15e3, 45e3]) ctx.waitUntil(new Promise(z => setTimeout(z, w)).then(() => afLiveNow(env)).catch(() => null));
      // أرشيف الجداول القادمة (14 يوماً): نسخة واحدة على الأكثر في كل دقيقة، عند الثانية 25
      ctx.waitUntil(new Promise(z => setTimeout(z, 25e3)).then(() => snapSchedule(env)).catch(() => null)); ctx.waitUntil(afSync(env).catch(e => logErr(env, 'afsync:err', ({ at: new Date().toISOString(), err: String(e && e.stack || e).slice(0, 500) }))));
      const mi = new Date(event.scheduledTime).getUTCMinutes();
      if (mi % 30 === 10) ctx.waitUntil(leagueBackfill(env).catch(() => null));
      // غرف التحرير: غرفة واحدة في كل تشغيل (دقائق DESK_MIN) حتى لا تتجاوز حد الطلبات
      const di = DESK_MIN.indexOf(mi); if (di >= 0 && DESKS[di]) ctx.waitUntil(deskRun(env, DESKS[di]).catch(() => null));
      if (mi % 10 === 9) ctx.waitUntil(plVerify(env).catch(e => logErr(env, 'pl:verr', String(e && e.message || e).slice(0, 300))));   // تحقق الأسماء المشكوك فيها
      if (mi % 10 === 7) ctx.waitUntil(plFillBatch(env, ctx).catch(e => logErr(env, 'pl:err', String(e && e.message || e).slice(0, 300))));   // قاموس الأسماء المعرّبة
      if (mi % 10 === 1) ctx.waitUntil(playerCron(env).catch(e => logErr(env, 'encpl:err', String(e && e.message || e).slice(0, 300))));   // الموسوعة: استيراد اللاعبين البارزين وإثراء ملفاتهم (6 مرات في الساعة)
      if (mi % 10 === 3) ctx.waitUntil(koooraImport(env).catch(e => logErr(env, 'kooora:err', String(e && e.message || e).slice(0, 300))));
      if (mi % 10 === 5) ctx.waitUntil(manualReportsImport(env).catch(e => logErr(env, 'rpman:err', String(e && e.message || e).slice(0, 300)))); }
    // كل مهمة في تشغيل مستقل حتى لا تتجاوز حد الطلبات الفرعية لكل تشغيل
    else if (event.cron === '35 * * * *') ctx.waitUntil(Promise.all([encCron(env, false), retract(env), stadiumFix(env).catch(() => null)]).catch(() => null));
    else if (event.cron === '20 * * * *') { ctx.waitUntil(reportsCron(env, ctx, false).catch(() => null));
      // نتائج المباريات الناقصة بالبحث: في التشغيل الساعي لأن بحث Gemini قد يتجاوز مهلة تشغيل «كل دقيقة» القصيرة (لم يكتمل تشغيل 20:03 في 12 ديسمبر)
      ctx.waitUntil(autoScores(env, ctx).catch(e => logErr(env, 'as:err', { at: new Date().toISOString(), err: String(e && e.stack || e).slice(0, 300) }))); }
    else ctx.waitUntil(runAutopilot(env, ctx, false));
  },

  // سياسة التسمية في AZ SPORT (قرار المالك): لا يظهر اسم «إسرائيل» في أي محتوى يقدّمه الخادم
  async fetch(request, env, ctx) {
    // طلب HEAD لصفحات الخادم (الموسوعة/الأخبار/المباراة/التقارير) كان يعيد 404 فيظنها فاحصو الروابط مكسورة: نخدمه كـ GET بلا جسم
    if (request.method === 'HEAD' && /^\/(encyclopedia|reports|news|match|live|player)(\.html)?(\/.*)?$/.test(new URL(request.url).pathname)) {
      const g = await this.fetch(new Request(request.url, { method: 'GET', headers: request.headers }), env, ctx);
      return new Response(null, { status: g.status, statusText: g.statusText, headers: g.headers });
    }
    const res = await this.fetch0(request, env, ctx);
    const ct = res.headers.get('Content-Type') || '';
    if (!/json|text\/html/.test(ct) || res.status === 304 || !res.body) return res;
    const txt = await res.text(), fixed = namePolicy(txt);
    if (fixed === txt) return new Response(txt, res);
    const h = new Headers(res.headers); h.delete('Content-Length'); h.delete('ETag');
    return new Response(fixed, { status: res.status, statusText: res.statusText, headers: h });
  },
  async fetch0(request, env, ctx) {
    env = memoEnv(env); ENV0 = env;
    const url = new URL(request.url);
    encInit({ sparql, wdApi, tifo, cached, json, hx, nkey, arN });
    if (request.method === 'GET' && url.pathname.startsWith('/ig/')) { const r = await igPublic(url, env, json); if (r) return r; }
    // موسوعة AZ SPORT (صفحات مبنية من الخادم)
    if (env.ASSETS && request.method === 'GET' && /^\/encyclopedia(\.html)?(\/.*)?$/.test(url.pathname)) {
      if (url.pathname === '/encyclopedia.html') return Response.redirect(url.origin + '/encyclopedia', 301);
      try { return await encSSR(request, env, url); } catch (e) { return env.ASSETS.fetch(new Request(url.origin + '/encyclopedia', request)); }
    }
    // (ن) صفحات تُجهَّز من الخادم لمحركات البحث ومعاينة الروابط (واتساب/إكس)، ثم يكمل JavaScript كالمعتاد
    if (env.ASSETS && request.method === 'GET' && /^\/results(\.html)?(\/(yesterday|tomorrow|\d{4}-\d{2}-\d{2}))?\/?$/.test(url.pathname)) {
      try { return await resultsPage(request, env, ctx, url); } catch (e) { return env.ASSETS.fetch(new Request(url.origin + '/results', request)); }
    }
    if (env.ASSETS && request.method === 'GET' && /^\/(news|match|live|player|team|competition)(\.html)?$/.test(url.pathname)) {
      try { return await ssr(request, env, ctx, url); } catch (e) { return env.ASSETS.fetch(request); }
    }
    // تقارير AZ SPORT: الصفحة الرئيسية للقسم وصفحة كل تقرير
    if (env.ASSETS && request.method === 'GET' && /^\/reports(\.html)?(\/.*)?$/.test(url.pathname)) {
      if (/^\/reports\.html$/.test(url.pathname)) return Response.redirect(url.origin + '/reports', 301);
      try { return await reportSSR(request, env, url); } catch (e) { return env.ASSETS.fetch(request); }
    }
    // على azsport.net: الموقع يُقدَّم كملفات، وكل طلبات البيانات تمر عبر /api/...
    if (url.pathname.startsWith('/api/')) url.pathname = url.pathname.slice(4);
    if (request.method === 'GET' && url.pathname === '/breaking' && env.ARTICLES) return breakingApi(env, json);
    if (request.method === 'GET' && url.pathname === '/digest' && env.ARTICLES) return digestApi(env, json, url);
    if (request.method === 'OPTIONS') return cors(new Response(null, { status: 204 }));

    // (ق) الحسابات والإشعارات
    if (url.pathname.startsWith('/auth/') || url.pathname.startsWith('/me') || url.pathname.startsWith('/push/')) {
      if (!env.ARTICLES) return json({ error: 'غير متاح' }, 503);
      return accounts(request, url, env, ctx);
    }
    // (28) خريطة الموقع لمحركات البحث
    if (url.pathname === '/sitemap.xml') return sitemap(env);
    if (url.pathname === '/news-sitemap.xml') return newsSitemap(env);
    if (url.pathname === '/reports' || url.pathname === '/report') return reportsPublic(url, env);
    if (url.pathname.startsWith('/enc/')) return encApi(url, env);
    if ((url.pathname === '/desks' || url.pathname === '/desk') && env.ARTICLES) return desksPublic(url, env);
    if (url.pathname === '/contact' && request.method === 'POST') return contactForm(request, env);
    if (url.pathname === '/hit' && request.method === 'POST') return statsHit(request, env);
    // توقعات الجماهير: تصويت زوار AZ SPORT (زائر أو مسجّل) + مؤشر خارجي مرجعي
    if (url.pathname === '/fans' && request.method === 'GET') return fansList(request, url, env, ctx);
    if (url.pathname === '/fans/vote' && request.method === 'POST') return fansVote(request, env, ctx);

    if (url.pathname === '/afsync' && env.ARTICLES && /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('day') || '')) { // تشخيص المطابقة: أسماء API-Football المحفوظة ليوم (KV فقط، بلا طلبات جديدة)
      const k = await env.ARTICLES.get('afday:' + url.searchParams.get('day'), 'json');
      const pid = url.searchParams.get('id'), pm = pid && k && k.matches ? k.matches.find(m => m.id === pid) : null;   // تشخيص ترجمة مباراة واحدة: ?id=af123
      if (pm) { const tr = await teamTr(env); return json({ raw: pm, ar: afToAr(pm, tr), tid: [TR_TID[pm.home.id] || null, TR_TID[pm.away.id] || null] }); }
      return json({ at: k && k.at, list: k && k.matches ? k.matches.map(m => [m.utcDate, m.home.name, m.away.name, m.status, m.competition && m.competition.name].join(' | ')) : [] });
    }
    if (url.pathname === '/afsync' && env.ARTICLES) { // حالة الخطة الاحتياطية (بدون أسرار)
      const t = today(), o = { down: await env.ARTICLES.get('tifo:down') }, tr = (await env.ARTICLES.get('tr:teams', 'json')) || {};
      for (const d of [shift(t, -1), t, shift(t, 1)]) { const k = await env.ARTICLES.get('afday:' + d, 'json'); o[d] = k ? { at: k.at, n: k.matches.length, dx: k.dx || null } : null; }
      o.tr = Object.keys(tr).length; o.last = await env.ARTICLES.get('tr:last', 'json'); o.err = await env.ARTICLES.get('afsync:err', 'json'); o.sample = Object.entries(tr).slice(0, 8);
      const lvk = await env.ARTICLES.get('aflive', 'json'), idm = await env.ARTICLES.get('idmap', 'json'); o.live = lvk ? { at: lvk.fetchedAt, n: (lvk.matches || []).length } : null; o.ids = idm ? Object.keys(idm).length : 0; o.snap = await env.ARTICLES.get('snap:meta', 'json'); return json(o);
    }
    if (url.pathname === '/afstatus' && env.API_FOOTBALL_KEY) { // حالة حصة API-Football (طلب /status لا يُحتسب من الحصة)
      const r = await afFetch(`${AF_BASE}/status`, { headers: { 'x-apisports-key': env.API_FOOTBALL_KEY } }).then(x => x.json()).catch(e => ({ error: String(e) }));
      const h = await afFetch(`${AF_BASE}/timezone`, { headers: { 'x-apisports-key': env.API_FOOTBALL_KEY } }).then(x => Object.fromEntries([...x.headers].filter(([k]) => /ratelimit|requests/i.test(k)))).catch(e => ({ e: String(e) }));
      const q = r.response || {}; return json({ plan: q.subscription && q.subscription.plan, end: q.subscription && q.subscription.end, requests: q.requests, errors: r.errors, rate: h });
    }
    if (url.pathname === '/health') {
      return json({ ok: true, apiFootballKey: Boolean(env.API_FOOTBALL_KEY), footballDataKey: Boolean(env.FOOTBALL_DATA_KEY), writer: Boolean(gemKey(env)) });
    }

    if (url.pathname === '/autoscores' && env.ARTICLES) {   // حالة الجلب الآلي للنتائج الناقصة (قراءة فقط)
      const [res, tried, last, err] = await Promise.all([env.ARTICLES.get('as:res', 'json'), env.ARTICLES.get('as:tried', 'json'), env.ARTICLES.get('as:last', 'json'), env.ARTICLES.get('as:err')]);
      return json({ cap: AS_CAP, used: +((await env.ARTICLES.get('as:use:' + new Date().toISOString().slice(0, 10))) || 0), last, crash: err, results: res || {}, tried: tried || {} }, 200, 60);
    }
    if (url.pathname === '/coverage' && env.ARTICLES) {
      const date = url.searchParams.get('date') || today();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ error: 'صيغة التاريخ غير صحيحة' }, 400);
      return coverage(date, env, ctx);
    }
    if (url.pathname === '/matches') {
      const date = url.searchParams.get('date') || today();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ error: 'صيغة التاريخ غير صحيحة' }, 400);
      if (!env.API_FOOTBALL_KEY && !env.FOOTBALL_DATA_KEY) return json({ error: 'لا يوجد مفتاح في إعدادات Cloudflare' }, 500);
      return matches(date, env, ctx);
    }

    if (url.pathname === '/match') {
      const id = (url.searchParams.get('id') || '').replace(/^af/, '');
      if (!/^\d+$/.test(id)) return json({ error: 'رقم المباراة غير صحيح' }, 400);
      if (!env.API_FOOTBALL_KEY) return json({ error: 'مفتاح API-Football غير مضاف' }, 500);
      return matchDetails(id, env, ctx);
    }

    if (url.pathname === '/standings' && url.searchParams.get('league')) {
      const league = url.searchParams.get('league');
      if (!/^\d+$/.test(league)) return json({ error: 'رقم البطولة غير صحيح' }, 400);
      if (!env.API_FOOTBALL_KEY) return json({ error: 'مفتاح API-Football غير مضاف' }, 500);
      const d = await cached('ast', league, 21600, () => fetchAFStandings(league, env), ctx);
      return d.error ? json(d, 502) : json(d, 200, 1800);
    }

    if (url.pathname === '/standings') {
      const code = (url.searchParams.get('code') || '').toUpperCase();
      if (!/^[A-Z0-9]{2,4}$/.test(code)) return json({ error: 'رمز البطولة غير صحيح' }, 400);
      if (!env.FOOTBALL_DATA_KEY) return json({ error: 'مفتاح football-data غير مضاف' }, 500);
      const d = await cached('st', code, 1800, () => fetchStandings(code, env), ctx);
      return d.error ? json(d, 502) : json(d, 200, 600);
    }

    if (url.pathname === '/team') {
      const name = (url.searchParams.get('name') || '').trim().slice(0, 60);
      if (!name) return json({ error: 'اسم الفريق مطلوب' }, 400);
      const d = await cached('tm', encodeURIComponent(name.toLowerCase()), 604800, () => fetchTeam(name), ctx);
      return d.error ? json(d, 502) : json(d, 200, 3600);
    }

    if (url.pathname === '/news') {
      const team = url.searchParams.get('team');
      if (team && !/^\d+$/.test(team)) return json({ error: 'رقم الفريق غير صحيح' }, 400);
      const d = await cached('nw', team || 'all', 600, () => fetchNews(team), ctx);
      return d.error ? json(d, 502) : json(d, 200, 300);
    }

    if (url.pathname === '/players') {
      const comp = url.searchParams.get('comp') || '47';
      if (!/^\d+$/.test(comp)) return json({ error: 'رقم البطولة غير صحيح' }, 400);
      let afErr = null;
      if (TF2AF[comp] && env.API_FOOTBALL_KEY && await tfDownNow()) { const a = await cached('pl-af2', comp, 3600, () => afPlayersTF(comp), ctx); if (!a.error) return json(a, 200, 1800); afErr = a.error; }
      const d = await cached('pl', comp, 21600, () => fetchPlayers(comp), ctx); if (afErr && !d.error) d.afError = afErr;
      return d.error ? json(d, 502) : json(d, 200, 1800);
    }

    if (url.pathname === '/afleagues' && env.API_FOOTBALL_KEY) { // البطولات المتاحة لكل دولة عند API-Football ومدى التغطية (يُحفظ يوماً)
      const c = (url.searchParams.get('country') || '').replace(/[^A-Za-z -]/g, '').slice(0, 40);
      if (!c) return json({ error: 'country مطلوب' }, 400);
      const d = await cached('afl', c.toLowerCase(), 86400, async () => ({ leagues: (await afGet(env, '/leagues?country=' + encodeURIComponent(c))).map(x => { const cur = (x.seasons || []).find(z => z.current) || (x.seasons || []).slice(-1)[0] || {}, cv = (cur.coverage || {}), fx = cv.fixtures || {};
        return { id: x.league.id, name: x.league.name, type: x.league.type, logo: x.league.logo, ar: arComp(null, x.league.name, ccOf(c)), seasons: (x.seasons || []).length, from: ((x.seasons || [])[0] || {}).year, current: cur.year,
          cov: { events: !!fx.events, lineups: !!fx.lineups, stats: !!fx.statistics_fixtures, standings: !!cv.standings, players: !!cv.players, topScorers: !!cv.top_scorers, injuries: !!cv.injuries, predictions: !!cv.predictions } }; }) }), ctx);
      return json(d, 200, 86400);
    }
    if (url.pathname === '/pextra' && env.API_FOOTBALL_KEY) { // ألقاب وانتقالات وغيابات اللاعب (API-Football، تحفظ 7 أيام)
      const name = (url.searchParams.get('name') || '').slice(0, 80), dob = (url.searchParams.get('dob') || '').slice(0, 10);
      if (!name) return json({ error: 'الاسم مطلوب' }, 400);
      const d = await cached('pex3', encodeURIComponent(name + '|' + dob), 604800, () => playerExtra(env, name, dob), ctx);
      if (d && Array.isArray(d.trophies)) d.trophies = d.trophies.filter((t, i, A) => t.season ? A.findIndex(x => x.en === t.en && x.season === t.season) === i : !A.some(x => x.en === t.en && x.season)).map(t => trophyAr(t.en, t.season) ? Object.assign({}, t, { league: trophyAr(t.en, t.season) }) : t);
      return json(d, 200, 86400);
    }
    if (url.pathname === '/player') {
      const id = url.searchParams.get('id');
      if (!/^\d+$/.test(id || '')) return json({ error: 'رقم اللاعب غير صحيح' }, 400);
      let d0 = await cached('py', id, 21600, () => fetchPlayer(id), ctx);
      // تيفو بلا ملف لبعض اللاعبين («تيفو 404»، فحص 15 ديسمبر: 21 لاعباً في الأهلي والزمالك منهم حمزة علاء ومحمد صبحي): ملف أساسي من تشكيلة فريقه (tid من صفحة الفريق) ثم إكمال API-Football
      const tq = url.searchParams.get('tid');
      if (d0.error && /404/.test(d0.error) && /^\d+$/.test(tq || '')) {
        const t = await cached('tt', tq, 21600, () => fetchTifoTeam(tq), ctx).catch(() => null);
        const sp = t && !t.error && [].concat(...(t.squad || []).map(g => (g.players || []).map(x => ({ ...x, grp: g.group })))).find(x => String(x.id) === id);
        if (sp) d0 = { id: +id, name: sp.name, team: +tq, position: sp.position || (sp.grp === 'keepers' ? 'GK' : null), number: sp.number || null, dob: null, season: null, minutes: null, rating: null,
          goals: sp.goals != null ? sp.goals : null, assists: sp.assists != null ? sp.assists : null, shots: null, chances: null, matches: [], credit: 'tifo.elyoxe.com', fromSquad: true };
      }
      // حارس بلا مركز في تيفو (ضمن مجموعة keepers) كان يأخذ «مدافع» من API-Football (محمد باعيو، الكوكب المراكشي — فحص 26 ديسمبر): مجموعة تيفو تتقدّم
      // ما ينقص من تيفو يُكمَّل من API-Football في كل طلب (طلباته محفوظة بـ afMemo أياماً)، فلا يبقى ملف ناقص 6 ساعات إن تعذّر الإكمال مرة
      const d = d0.error ? d0 : await afPlayerFill(env, ctx, d0);
      return d.error ? json(d, 502) : json(d, 200, d.afMiss ? 300 : 1800);
    }

    if (url.pathname === '/tmatch' || url.pathname === '/tteam' || url.pathname === '/tstandings') {
      const id = url.searchParams.get('id') || url.searchParams.get('comp') || '';
      // فحص 1 يناير 2027: أرقام تيفو الجديدة منذ 19 ديسمبر بصيغة 365:… (مباريات tf365: المضافة من تيفو) كانت تُرفض هنا فتعرض صفحتها «أعد المحاولة»
      if (url.pathname === '/tmatch' && /^365:\d+$/.test(id)) return tifoMatch(id, ctx, env);
      if (!/^\d+$/.test(id)) return json({ error: 'رقم غير صحيح' }, 400);
      if (url.pathname === '/tmatch') return tifoMatch(id, ctx, env);
      let afE = null;
      // تيفو متوقف: نسخة API-Football بمفتاح مستقل، ولا نحفظ النسخة المجمّدة إن فشل الطلب (حتى لا تبقى 30 دقيقة)
      if (url.pathname === '/tstandings' && TF2AF[id] && env.API_FOOTBALL_KEY && await tfDownNow()) { const a = await cached('ts-af2', id, 900, async () => { const r = await fetchTifoStandings(id); if (r.src !== 'af') throw new Error('af-fail: ' + (r.afError || '')); return r; }, ctx); if (!a.error) return json(a, 200, 600); afE = a.error; }
      const [tag, ttl, fn] = url.pathname === '/tteam' ? ['tt', 21600, () => fetchTifoTeam(id)] : ['ts', 1800, () => fetchTifoStandings(id)];
      const d = await cached(tag, id, ttl, fn, ctx); if (afE && !d.error) d.afError = afE;
      // صفحة الفريق: تعريب لاعبي التشكيلة الناقصين في الخلفية (يظهر في الزيارة التالية)
      if (tag === 'tt' && !d.error && d.squad) ctx.waitUntil(plFill(env, [].concat(...d.squad.map(g => g.players || [])).map(p => ({ id: p.id, name: p.name }))).catch(() => null));
      return d.error ? json(d, /404/.test(d.error) ? 404 : 502) : json(d, 200, afE ? 60 : 600);
    }

    if (url.pathname === '/arabs') {
      const d = await cached('ar', 'all', 43200, fetchArabs, ctx);
      return d.error ? json(d, 502) : json(d, 200, 3600);
    }

    if (url.pathname === '/transfers') {
      const d = await cached('tr', 'all', 3600, fetchTransfers, ctx);
      return d.error ? json(d, 502) : json(d, 200, 900);
    }

    if (url.pathname === '/pinfo') {
      // معلومات اللاعب وصورته من ويكي داتا (مجاني بدون مفتاح)، مطابقة بتاريخ الميلاد لتجنب الخلط بين الأسماء
      const name = (url.searchParams.get('name') || '').trim().slice(0, 60), dob = (url.searchParams.get('dob') || '').slice(0, 10);
      if (!name) return json({ error: 'الاسم مطلوب' }, 400);
      if (dob && !/^\d{4}-\d{2}-\d{2}$/.test(dob)) return json({ error: 'تاريخ غير صحيح' }, 400);
      // ملف كامل (المسيرة والقدم والوزن) بمفتاح حفظ مستقل عن wdp2 الذي تستخدمه الصور والأسماء
      const d = await cached('wdf2', encodeURIComponent(name.toLowerCase() + '|' + dob), 604800, () => wdPlayerByName(name, dob, true), ctx);
      return d.error ? json(d, 404) : json(d, 200, 86400);
    }
    if (url.pathname === '/wplayer') {
      const id = url.searchParams.get('id') || '';
      if (!/^Q\d+$/.test(id)) return json({ error: 'رقم غير صحيح' }, 400);
      const d = await cached('wdqf2', id, 604800, async () => { const e = await wdEntities([id]); return e[0] && isFootballer(e[0]) ? wdProfile(e[0], null, true) : { error: 'غير موجود' }; }, ctx);
      return d.error ? json(d, 404) : json(d, 200, 86400);
    }
    if (url.pathname === '/press-preview' && env.ARTICLES) {
      // للفحص: الوقائع والسياق التي سيُكتب منها الخبر التالي (بلا ذكاء اصطناعي وبلا نشر)
      const t0 = Date.now(), c = await pressPick(env.ARTICLES); if (!c) return json({ none: true });
      const PN = (await playerNamesAr(env)).map || {}, ctxF = await contextFacts(env, c.ents, PN).catch(e => ['ERR ' + e.message]);
      const t1 = Date.now(), tags = await enrichTags(c.ents.map(e => ({ kind: e.kind, id: e.id, name: e.name })), c.s.title, (c.s.sources || []).map(x => x.title), env).catch(e => ['ERR ' + e.message]);
      return json({ title: c.s.title, cat: c.cat, context: ctxF, tags, ms: { context: t1 - t0, tags: Date.now() - t1 } });
    }
    // (ص) مصدر إضافي مجاني بلا مفتاح للدوريات غير الموجودة عند تيفو (البرتغالي، الهولندي، التركي، البلجيكي، الاسكتلندي…)
    if (url.pathname === '/xleague') {
      const lg = url.searchParams.get('l') || '', kind = url.searchParams.get('kind') || 'standings';
      if (!XLEAGUES[lg] || !['standings', 'scoreboard'].includes(kind)) return json({ error: 'دوري غير مدعوم' }, 400);
      const d = await cached('xl2-' + kind, lg, kind === 'standings' ? 3600 : 120, () => xLeague(lg, kind, ctx), ctx);
      return d.error ? json(d, 502) : json(d, 200, kind === 'standings' ? 1800 : 60);
    }
    if (url.pathname === '/digest-facts') {
      const kind = url.searchParams.get('kind'), comp = +(url.searchParams.get('comp') || 47);
      if (kind === 'round' && WEEKLY_COMPS.includes(comp)) return json((await roundFacts(comp, Math.min(10, +(url.searchParams.get('back') || 0)))) || { error: 'لا نتائج كافية' });
      if (kind === 'arabs' && env.ARTICLES) return json((await arabsFacts(env.ARTICLES, (await playerNamesAr(env)).map || {}, false)) || { error: 'لا بيانات' });
      return json({ error: 'طلب غير صحيح' }, 400);
    }
    // (26) قاموس أسماء اللاعبين العربية من ويكي داتا (يُبنى على دفعات ويُخزَّن)
    if (url.pathname === '/pnames') {
      const KV = env.ARTICLES; if (!KV) return json({ names: {} });
      const b = url.searchParams.get('build');
      if (b != null) {
        if (!/^\d{1,3}$/.test(b)) return json({ error: 'رقم دفعة غير صحيح' }, 400);
        if (await KV.get('pnb2:' + b)) return json({ skipped: true, batch: +b });
        try { const r = await buildNamesBatch(KV, +b, ctx); await KV.put('pnb2:' + b, '1', { expirationTtl: 2592000 }); return json(r); }
        catch (e) { return json({ error: String(e.message || e).slice(0, 120), batch: +b }, 502); }
      }
      if (url.searchParams.get('doubt') != null) { const ai = await plAiRaw(env); return json({ doubt: Object.keys(ai).filter(k => ai[k] && ai[k][1] && (ai[k][2] === 1 || ai[k].length === 2 || url.searchParams.get('doubt') === 'all')).slice(0, 400).map(k => [+k, ai[k][0], ai[k][1]]) }); }   // للمراجعة اليدوية
      if (url.searchParams.get('status') != null) { const ai = await plAiRaw(env), v0 = Object.values(ai); return json({ ai: v0.filter(x => x && x[1]).length, tried: v0.filter(x => x && !x[1]).length, doubt: v0.filter(x => x && x[1] && (x[2] === 1 || x.length === 2)).length, verified: Object.keys(await plOk(env)).length, last: JSON.parse((await KV.get('pl:last')) || 'null'), verify: JSON.parse((await KV.get('pl:verify:last')) || 'null'), verifyErr: await KV.get('pl:verr'), fillErr: await KV.get('pl:err') }); }
      const v = JSON.stringify({ ...(await plAiAr(env)), ...JSON.parse((await KV.get('pn:wd')) || '{}') }).replace(/_/g, ' ');   // تسميات ويكي داتا قد تحمل «_» بدل المسافة   // ويكي داتا أولاً ثم قاموس التعريب
      return cors(new Response(v || '{}', { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } }));
    }
    // (27) تعريب الملاعب والمدربين
    if (url.pathname === '/label') {
      const kind = url.searchParams.get('kind'), name = (url.searchParams.get('name') || '').trim().slice(0, 80);
      if (!name || !['venue', 'coach', 'club'].includes(kind)) return json({ error: 'طلب غير صحيح' }, 400);
      const d = await cached('lb4-' + kind, encodeURIComponent(name.toLowerCase()), 2592000, () => wdLabel(kind, name), ctx);
      return json(d, 200, 86400);
    }
    // (34) سؤال اليوم من بيانات حقيقية
    if (url.pathname === '/quiz') {
      const day = uaeNow().toISOString().slice(0, 10);
      const d = await cached('qz', day, 86400, () => dailyQuiz(day, env), ctx);
      return d.error ? json(d, 502) : json(d, 200, 1800);
    }
    // صورة ملعب النادي (ويكيميديا كومنز) لخلفية بطاقات الأخبار
    if (url.pathname === '/scene') {
      const id = url.searchParams.get('id') || '';
      if (!/^\d+$/.test(id)) return json({ error: 'رقم غير صحيح' }, 400);
      const d = await cached('scn', id, 2592000, async () => {
        const nm = await cached('nm', 'all', 86400, fetchNames, ctx), t = (nm.teams || {})[id];
        if (!t) return { image: null };
        return clubScene(t[0]);
      }, ctx);
      return json(d, 200, 86400);
    }
    // (38) أكبر مباريات الأيام السبعة القادمة (حسب مراكز الفريقين + الديربيات)
    if (url.pathname === '/bigmatches') {
      const d = await cached('bm', today(), 10800, () => bigMatches(ctx), ctx);
      return d.error ? json(d, 502) : json(d, 200, 1800);
    }
    if (url.pathname === '/onthisday') {
      // لاعبون وُلدوا في مثل هذا اليوم (ويكي داتا) — بتوقيت الإمارات
      const md = url.searchParams.get('md') || new Date(Date.now() + 4 * 3600e3).toISOString().slice(5, 10);
      if (!/^\d{2}-\d{2}$/.test(md)) return json({ error: 'تاريخ غير صحيح' }, 400);
      const d = await cached('otd2', md, 86400, () => wdBornOn(md), ctx);
      return d.error ? json(d, 502) : json(d, 200, 21600);
    }
    if (url.pathname === '/pphoto') {
      // صورة لاعب تيفو من ويكيميديا كومنز (مطابقة بتاريخ الميلاد)
      const id = url.searchParams.get('id') || '';
      if (!/^\d+$/.test(id)) return json({ error: 'رقم غير صحيح' }, 400);
      const d = await cached('pph', id, 2592000, async () => {
        const p = await cached('py', id, 21600, () => fetchPlayer(id), ctx);
        if (!p || p.error || !p.name) return { image: null };
        const w = await cached('wdp2', encodeURIComponent(p.name.toLowerCase() + '|' + (p.dob || '')), 2592000, () => wdPlayerByName(p.name, p.dob || ''), ctx);
        return { image: (w && w.image) || null };
      }, ctx);
      return json(d, 200, 86400);
    }
    if (url.pathname === '/psearch') {
      const qq = (url.searchParams.get('q') || '').trim().slice(0, 40);
      if (qq.length < 2) return json({ players: [] });
      const d = await cached('wds2', encodeURIComponent(qq.toLowerCase()), 604800, () => wdSearch(qq), ctx);
      return d.error ? json(d, 502) : json(d, 200, 86400);
    }

    // الدوري الأول لدولة ما في API-Football (لبطولات لا يغطيها تيفو)؛ محفوظ 30 يوماً
    // حالة غرف التحرير (بلا أسرار: هل المفتاح مضاف، وآخر تشغيل، واستهلاك اليوم)
    if (url.pathname === '/aidesks') {
      const out = []; for (const D of DESKS) out.push({ key: D.key, name: D.name, every: D.every, keyAdded: !!env[D.env], secretName: D.env, ready: !!env[D.env] && (D.comps.length > 0 || !!D.match),
        today: +((await env.ARTICLES.get('dk:' + D.key + ':' + uaeDay())) || 0), cap: Math.ceil(24 / D.every), last: JSON.parse((await env.ARTICLES.get('dk:last:' + D.key)) || 'null') });
      return json({ desks: out }, 200, 60);
    }
    if (url.pathname === '/lgtable') {
      const id = url.searchParams.get('comp') || ''; if (!/^\d+$/.test(id)) return json({ error: 'رقم غير صحيح' }, 400);
      const x = JSON.parse((await env.ARTICLES.get('lg:' + id)) || 'null');
      if (!x || !Object.keys(x.matches || {}).length) { ctx.waitUntil(lgWant(env, id)); return json({ pending: true }, 202); }
      // سجل غير مكتمل: كل زيارة (مرة في الدقيقة كحد أقصى) تضيف دفعة أيام جديدة لتسريع الاكتمال
      if (!x.done && !LG_BASE[id]) ctx.waitUntil((async () => { if (await env.ARTICLES.get('lg:lock')) return; await env.ARTICLES.put('lg:lock', '1', { expirationTtl: 60 }); await leagueBackfill(env); })().catch(() => null));
      return json(leagueTable(x), 200, x.done ? 600 : 60);
    }
    if (url.pathname === '/afleague') {
      const cc = (url.searchParams.get('cc') || '').toUpperCase(), c2 = cc.length === 2 ? cc : CC3[cc];
      if (!c2 || !env.API_FOOTBALL_KEY) return json({ error: 'غير متاح' }, 400);
      const d = await cached('afg', c2, 2592000, async () => {
        const cache = caches.default, failKey = new Request('https://az-sports-cache/af-fail');
        if (await cache.match(failKey)) return { error: 'API-Football متوقف مؤقتاً' };
        const r = await afFetch(`${AF_BASE}/leagues?code=${c2}&type=league&current=true`, { headers: { 'x-apisports-key': env.API_FOOTBALL_KEY } });
        const j = r.ok ? await r.json() : null;
        if (!j || (j.errors && Object.keys(j.errors).length)) { ctx.waitUntil(cache.put(failKey, new Response('af', { headers: { 'Cache-Control': 'public, max-age=' + afFailTtl(j ? JSON.stringify(j.errors) : r.status) } }))); return { error: 'API-Football' }; }
        const L = (j.response || []).map(x => x.league).filter(l => !/women|youth|u-?\d\d|reserve|cup/i.test(l.name));
        const top = L.find(l => /premier|super|first division|primera|liga 1|ligue 1|division 1|^1\./i.test(l.name)) || L.sort((a, b) => a.id - b.id)[0];
        return top ? { id: top.id, name: top.name } : { error: 'لا يوجد دوري' };
      }, ctx);
      return d.error ? json(d, 404) : json(d, 200, 86400);
    }
    if (url.pathname === '/afteam') {
      const name = (url.searchParams.get('name') || '').trim().slice(0, 60);
      if (!name) return json({ error: 'الاسم مطلوب' }, 400);
      if (!env.API_FOOTBALL_KEY) return json({ error: 'مفتاح API-Football غير مضاف' }, 500);
      return afTeam(name, env, ctx);
    }

    if (url.pathname === '/watch') {
      const id = url.searchParams.get('id') || '';
      if (!/^(365:)?\d+$/.test(id)) return json({ error: 'رقم غير صحيح' }, 400);   // أرقام تيفو 365:… (فحص 1 يناير 2027): كان الرفض يترك «جارٍ البحث عن القنوات الناقلة…» ظاهراً للأبد
      const [tv, st] = await Promise.all([cached('tv', 'all', 3600, () => tifo('tv/commentators.json'), ctx), cached('st', 'all', 300, () => tifo('streams.json'), ctx)]);
      const out = [];
      for (const c of Object.values((tv && tv.commentators) || {})) for (const r of (c.recent || []).concat(c.next || [])) if (String(r[0]) === id) out.push({ commentator: c.name, channel: r[1] });
      const streams = ((st && st.matches) || {})[id] || [];
      return json({ tv: out, streams, credit: 'tifo.elyoxe.com' }, 200, 600);
    }

    if (url.pathname === '/extra') {
      const comp = url.searchParams.get('comp') || '', kind = url.searchParams.get('kind') || '';
      if (!/^\d+$/.test(comp) || !['sim', 'team-of-round', 'live-table', 'records', 'facts', 'referees', 'attendance', 'alltime', 'xg', 'bump', 'cards', 'shots', 'fixtures'].includes(kind)) return json({ error: 'طلب غير صحيح' }, 400);
      if (kind === 'fixtures' && TF2AF[comp] && env.API_FOOTBALL_KEY && await tfDownNow()) { const a = await fxCached(+comp, ctx).catch(() => null); if (a && a.src === 'af') return json(a, 200, 900); }
      const d = await cached('ex-' + kind, comp, 21600, () => tifo(`comp/${comp}/${kind}.json`), ctx);
      return d.error ? json(d, 404) : json(d, 200, 1800);
    }

    if (url.pathname === '/comps') {
      const d = await cached('cp', 'all', 21600, async () => {
        const i = await tifo('index.json');
        return { comps: (i.competitions || []).map(c => ({ id: c.id, name: c.name_ar, en: c.name_en, country: c.country && c.country.name_ar, iso: c.country && c.country.iso2, kind: c.kind, scope: c.scope, season: c.season, matches: c.matches, finished: c.finished, next: c.next_kickoff, standings: !!(c.files && c.files.standings) })) };
      }, ctx);
      return d.error ? json(d, 502) : json(d, 200, 3600);
    }

    if (url.pathname === '/search') {
      const d = await cached('sx', 'all', 86400, buildSearch, ctx);
      return d.error ? json(d, 502) : json(d, 200, 21600);
    }

    if (url.pathname === '/videos') {
      if (!env.SCOREBAT_TOKEN) return json({ error: 'no-token', videos: [] }, 200);
      const d = await cached('vd', 'all', 900, async () => {
        const r = await fetch('https://www.scorebat.com/video-api/v3/feed/?token=' + encodeURIComponent(env.SCOREBAT_TOKEN));
        if (!r.ok) return { error: 'ScoreBat ' + r.status };
        const j = await r.json();
        return { videos: (j.response || []).slice(0, 80).map(v => ({ title: v.title, comp: v.competition, date: v.date, thumb: v.thumbnail, url: v.matchviewUrl, embed: (v.videos || [])[0] ? v.videos[0].embed : null, clips: (v.videos || []).map(x => ({ title: x.title, embed: x.embed })) })) };
      }, ctx);
      return d.error ? json(d, 502) : json(d, 200, 600);
    }

    if (url.pathname === '/articles' || url.pathname === '/article' || url.pathname.startsWith('/admin/') || url.pathname === '/img' || url.pathname === '/autopilot-status' || url.pathname === '/autopilot-kick' || url.pathname === '/articles-classify' || url.pathname === '/editor') return newsroom(request, url, env, ctx);

    if (url.pathname === '/names') {
      const d = await cached('nm', 'all', 86400, fetchNames, ctx);
      return d.error ? json(d, 502) : json(d, 200, 43200);
    }

    return json({ error: 'غير موجود' }, 404);
  }
};

/* ---------- تيفو: الأخبار واللاعبون والأسماء العربية ---------- */
async function tifo(path) {
  // ملفات المباريات تتغير كل دقيقة: لا نسمح لذاكرة Cloudflare أن تحتفظ بها أكثر من 15 ثانية
  const live = /^(match|live|matches|all\/)/.test(path), u = `${TIFO}/${path}` + (live ? (path.includes('?') ? '&' : '?') + '_=' + Math.floor(Date.now() / 15000) : '');
  const r = await fetch(u, { headers: { 'User-Agent': 'AZ-SPORTS (+https://azsport.net/)' }, cf: live ? { cacheTtl: 15, cacheEverything: true } : undefined });
  if (!r.ok) throw new Error('تيفو ' + r.status);
  return r.json();
}

// مصادر عربية معروفة: نعرض أخبارها فقط، ونخفي ما مصدره مجهول
const TRUSTED = ['العربية', 'الجزيرة', 'سكاي نيوز عربية', 'بي إن سبورتس', 'beIN', 'كووورة', 'الشرق الأوسط', 'الرياضية', 'في الجول', 'يلا كورة', 'البيان', 'الاتحاد', 'الخليج', 'الإمارات اليوم', 'الرياض', 'عكاظ', 'اليوم السابع', 'المصري اليوم', 'الأهرام', 'هسبريس', 'الشروق', 'الوطن', 'سبق', 'الراية', 'القبس', 'Goal', 'جول', 'سبورت 360', 'الأيام', 'النهار', 'العين الإخبارية', 'إرم'];
function trusted(src) { return src && (src.tier && src.tier !== 'aggregator' || TRUSTED.some(t => (src.name || '').includes(t))); }

async function fetchNews(team) {
  const d = await tifo(team ? `news/e/team-${team}.json` : 'news/latest.json');
  const stories = (d.stories || []).filter(s => s.title_lang === 'ar' && (s.sources || []).some(trusted)).slice(0, 40).map(s => {
    const src = s.sources.find(trusted);
    return { id: s.id, kind: s.kind, title: s.title, image: s.image, at: s.last_at || s.first_at, source: { name: src.name, url: src.url },
      tags: (s.entities || []).concat(s.mentions || []).slice(0, 4).map(e => ({ kind: e.kind, id: e.id, name: e.name })) };
  });
  return { generated: d.generated, credit: 'tifo.elyoxe.com', stories };
}

async function fetchPlayers(comp) {
  return fetchPlayers0(comp);
}
async function fetchPlayers0(comp) {
  const [st, pl] = await Promise.all([tifo(`comp/${comp}/stats.json`), tifo(`comp/${comp}/players.json`).catch(() => null)]);
  const row = r => ({ id: r.player?.id, name: r.player?.name, team: { id: r.team?.id, name: r.team?.name, name_ar: r.team?.name_ar, logo: r.team?.logo }, value: r.value, matches: r.matches, minutes: r.minutes });
  const lists = {};
  for (const k of ['goals', 'assists', 'goals_assists']) lists[k] = ((st.lists || {})[k] || []).slice(0, 20).map(row);
  let rated = [];
  if (pl && pl.players) {
    rated = Object.entries(pl.players).filter(([, p]) => p.stats?.rating?.value != null && p.minutes >= (pl.min_minutes || 270))
      .sort((a, b) => b[1].stats.rating.value - a[1].stats.rating.value).slice(0, 20)
      .map(([id, p]) => ({ id: +id, name: p.name, team: { id: p.team }, value: p.stats.rating.value, minutes: p.minutes }));
  }
  return { comp: +comp, season: st.season, credit: 'tifo.elyoxe.com', lists, rated };
}

async function fetchPlayer(id) {
  const [p, log] = await Promise.all([tifo(`player/${id}.json`), tifo(`player/${id}/log.json`).catch(() => null)]);
  const f = log && log.fields || [];
  const matches = (log && log.matches || []).slice(0, 15).map(m => Object.fromEntries(f.filter(k => k !== 'stats').map((k, i) => [k, m[f.indexOf(k)]])));
  return { id: p.id, name: p.name, team: p.team, position: p.position, number: p.number, dob: p.dob, season: p.season,
    minutes: p.minutes, rating: p.rating, goals: p.goals, assists: p.assists, shots: p.shots != null ? Math.round(+p.shots) : null, chances: p.chances_created != null ? Math.round(+p.chances_created) : null, matches, credit: 'tifo.elyoxe.com' };
}

// ملف اللاعب (قرار محمد 13 ديسمبر 2026): المركز والرقم وتاريخ الميلاد والطول والوزن من API-Football حين لا يرسلها تيفو.
// المطابقة: فريق API-Football من idmap (أو بحث باسم الفريق) ← اللاعب في تشكيلته بالاسم (مرشح وحيد فقط) ← تحقق العمر. كل طلب عبر afMemo وafGet (الطابور afFetch) ويحترم af-fail.
const AF_POS = { Goalkeeper: 'GK', Defender: 'DF', Midfielder: 'MF', Attacker: 'FW' };
const nmK = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z\s.]/g, ' ').replace(/\s+/g, ' ').trim();
function afSquadPick(name, list) {
  const n = nmK(name), w = n.split(' '), last = w[w.length - 1];
  let c = list.filter(x => nmK(x.name) === n); if (c.length === 1) return c[0];
  c = list.filter(x => { const a = nmK(x.name).split(' '), al = a[a.length - 1]; if (!al || al !== last) return false; if (a.length === 1 || w.length === 1) return a.length === w.length; const f = a[0].replace(/\./g, ''); return !!f && w[0].startsWith(f); });
  return c.length === 1 ? c[0] : null;
}
async function afPlayerFill(env, ctx, p) {
  if (!p || p.error || !env || !env.API_FOOTBALL_KEY || p.team == null || (p.position && p.number && p.dob)) return p;
  try {
    const miss = r => Object.assign({}, p, { afMiss: r });
    if (await caches.default.match(new Request('https://az-sports-cache/af-fail'))) return miss('af-fail');
    let tid = null;
    if (env.ARTICLES) { await teamTr(env); tid = ID_MEM[p.team] || null; }
    if (!tid) {
      const t = await cached('tt', String(p.team), 21600, () => fetchTifoTeam(p.team), ctx).catch(() => null);
      const q = t && !t.error && nmK(t.name).replace(/\./g, '').trim(); if (!q || q.length < 3) return miss('team-name');
      // فحص 23 ديسمبر: «Al Fateh FC» عند تيفو لا يطابق «Al-Fateh» في بحث API-Football فبقيت ملفات لاعبي الفتح ناقصة: إن فشل البحث بالاسم كاملاً نعيده بلا لاحقة النادي (FC/SC/CF…) ونطابق بالطريقة نفسها
      const sfx = x => x.replace(/\b(fc|cf|sc|afc|ac|fk|sk|cd|club)\b/g, ' ').replace(/\s+/g, ' ').trim();
      const find = async (qq, f) => { const s = await afMemo('afts/' + encodeURIComponent(qq), 2592000, () => afGet(env, '/teams?search=' + encodeURIComponent(qq), 3));
        const L = (s || []).filter(x => x.team && !x.team.national), m = L.filter(x => f(nmK(x.team.name).replace(/\./g, '')) === qq);
        const cc = (CC3[t.country] || '').toLowerCase(), one = A => { if (A.length === 1) return A[0]; const B = cc ? A.filter(x => ccOf(x.team.country) === cc) : []; return B.length === 1 ? B[0] : null; };   // أكثر من فريق بالاسم نفسه (الفتح السعودي وغيره): نحسم بدولة الفريق عند تيفو
        return one(m) || one(L); };
      let hit = await find(q, x => x); const qs = sfx(q); if (!hit && qs !== q && qs.length >= 3) hit = await find(qs, sfx);
      if (!hit) return miss('team-search'); tid = hit.team.id;
    }
    const sq = await afMemo('afsq/' + tid, 604800, async () => ((await afGet(env, '/players/squads?team=' + tid, 3))[0] || {}).players || []);
    const pick = afSquadPick(p.name, sq); if (!pick) return miss('squad:' + sq.length);
    const d = await afMemo('afpd/' + pick.id, 2592000, async () => { const r = (await afGet(env, '/players?id=' + pick.id + '&season=' + afSeason(), 3))[0], pl = (r && r.player) || {};
      return { dob: (pl.birth && pl.birth.date) || null, height: parseInt(pl.height) || null, weight: parseInt(pl.weight) || null }; });
    // تحقق إضافي: العمر في التشكيلة يجب أن يطابق تاريخ الميلاد (وتاريخ تيفو إن وُجد)، وإلا نترك الملف كما هو حتى لا ننسب بيانات لاعب آخر
    const age = d.dob ? Math.floor((Date.now() - Date.parse(d.dob)) / 31557600000) : null;
    if (d.dob && pick.age && Math.abs(age - pick.age) > 1) return miss('age');
    if (p.dob && d.dob && p.dob !== d.dob) return miss('dob');
    const out = Object.assign({}, p), add = [];
    if (!out.position && AF_POS[pick.position]) { out.position = AF_POS[pick.position]; add.push('position'); }
    if (!out.number && pick.number) { out.number = pick.number; add.push('number'); }
    if (!out.dob && d.dob) { out.dob = d.dob; add.push('dob'); }
    out.af = { id: pick.id, height: d.height, weight: d.weight, fields: add };
    return out;
  } catch (e) { return Object.assign({}, p, { afMiss: 'err: ' + String(e.message || e).slice(0, 80) }); }
}

/* ---------- تيفو: المباراة كاملة ---------- */
// مباراة من ملف تيفو اليومي (اليوم وأمس وغداً وقبل أمس) بصيغة ملف المباراة التفصيلي
// ملف تيفو اليومي؛ إن تعذّر (تيفو متوقف) نستخدم النسخة المحفوظة لذلك اليوم من أرشيف الجداول
async function tfDayOrSnap(d, t, env, ctx) {
  const day = await cached('tf2', d, d === t ? 60 : d < t ? 3600 : 1800, () => fetchTifoDay(d), ctx).catch(() => null);
  if (day && day.matches && day.matches.length) return day;
  const sn = env && env.ARTICLES ? await env.ARTICLES.get('tfday:' + d, { type: 'json', cacheTtl: 300 }).catch(() => null) : null;
  return sn && sn.matches && sn.matches.length ? { matches: sn.matches, fetchedAt: sn.at, snapshot: true } : day;
}
async function tfFromDay(id, ctx, env) {
  const t = today(), back = { SCHEDULED: 'scheduled', IN_PLAY: 'live', PAUSED: 'ht', FINISHED: 'finished', AWARDED: 'awarded', POSTPONED: 'postponed', CANCELLED: 'cancelled', SUSPENDED: 'suspended' };
  for (const d of [t, shift(t, -1), shift(t, 1), shift(t, -2)]) {
    const day = await tfDayOrSnap(d, t, env, ctx);
    const x = day && day.matches && day.matches.find(z => z.id === 'tf' + id); if (!x) continue;
    const tm = s => ({ id: x[s].tid, name: x[s].en || x[s].name, name_ar: x[s].name });
    return { id: /^\d+$/.test(id) ? +id : id, kickoff_utc: x.utcDate, status: back[x.status] || 'scheduled', minute: x.minute, score: x.score && x.score.home != null ? x.score : null,
      comp_name_ar: x.competition && x.competition.name, ccode: x.competition && x.competition.country, home: tm('home'), away: tm('away'), events: [], stats: [] };
  }
  return null;
}
// صفحة المباراة: نضيف النتيجة اليدوية الموثّقة (الهدّافون والتشكيلتان والمصادر) حين لا يملك المزوّد نتيجة
async function tifoMatch(id, ctx, env) {
  const res = await tifoMatch0(id, ctx, env), mn = MANUAL['tf' + id];
  if (!mn || !mn.score) return res;
  const d = await res.clone().json().catch(() => null);
  if (!d || d.error || ((d.status === 'finished' || d.status === 'awarded') && d.score && d.score.home != null)) return res;
  d.status = 'finished'; d.score = { home: mn.score.home, away: mn.score.away };
  d.manual = { scorers: mn.scorers || [], lineups: mn.lineups || null, sources: mn.sources || [] };
  return json(d);
}
async function tifoMatch0(id, ctx, env) {
  const cache = caches.default, key = new Request('https://az-sports-cache/tm/' + id);
  const hit = await cache.match(key);
  if (hit) {
    // نسخة محفوظة لمباراة جارية أو قريبة الموعد لا نثق بها: نجلب من جديد
    const hd = await hit.clone().json().catch(() => null), hk = hd && Date.parse(hd.kickoff) || 0;
    // غير منتهية وموعدها قريب أو مضى خلال 24 ساعة: لا نثق بالنسخة المحفوظة
    const hot = hd && ((hd.status !== 'finished' && hd.status !== 'awarded' && hd.status !== 'postponed' && hd.status !== 'cancelled' && Date.now() > hk - 9e5 && Date.now() < hk + 864e5) || ((hd.status === 'finished' || hd.status === 'awarded') && !hd.score && Date.now() < hk));   // «منتهية» بلا نتيجة قبل موعدها: نسخة خاطئة لا تُحفظ أسبوعاً
    if (!hot) return cors(new Response(hit.body, hit));
  }
  let m;
  try { m = await tifo('match/' + id + '.json'); } catch (e) {
    // ملف المباراة غير متاح (تيفو متوقف أو لم يُنشئه بعد): نبني الصفحة من قائمة اليوم ثم نكمل الحالة والنتيجة من API-Football
    m = await tfFromDay(id, ctx, env).catch(() => null);
    if (!m) return json({ error: 'تعذّر تحميل بيانات المباراة حالياً' }, /404/.test(e.message) ? 404 : 502);
    if (env && env.ARTICLES) { const tr = await teamTr(env).catch(() => ({})); for (const sd of [m.home, m.away]) if (!/[\u0600-\u06FF]/.test(sd.name_ar || '') && tr[sd.name] && /[\u0600-\u06FF]/.test(tr[sd.name])) sd.name_ar = tr[sd.name]; }
  }
  // ملف المباراة التفصيلي قد يتأخر في بعض المناطق؛ ملف «المباشر الآن» أسرع تحديثاً، فنأخذ منه الحالة والدقيقة والنتيجة
  if (m.status !== 'finished' && Math.abs(Date.now() - Date.parse(m.kickoff_utc)) < 108e5) {
    const lv = await tifo('all/live.json').catch(() => null), l = lv && (lv.matches || []).find(x => String(x.id) === String(id));
    if (l) {
      const lm = parseInt(l.minute) || 0, mm = parseInt(m.minute) || 0, ls = l.home && l.home[2] != null ? { home: l.home[2], away: l.away[2] ?? 0 } : null;
      if (lm >= mm || l.minute === 'HT' || (ls && (!m.score || ls.home + ls.away > (m.score.home || 0) + (m.score.away || 0)))) {
        m.status = l.status === 'ht' || l.minute === 'HT' ? 'ht' : l.status || m.status; if (l.minute && l.minute !== 'HT') m.minute = l.minute;
        if (ls) m.score = ls; m.stale = mm < lm - 2;
      }
    }
  }
  // المصدر المعتمد للحالة والنتيجة: API-Football (نفس ما تعرضه الرئيسية وقائمة المباريات) حتى لا تختلف الصفحتان
  let afSrc = null;
  const ko0 = Date.parse(m.kickoff_utc) || 0;
  if (env && env.API_FOOTBALL_KEY && m.status !== 'finished' && m.status !== 'awarded' && Date.now() > ko0 - 6e4 && Date.now() < ko0 + 864e5) {
    try {
      let src = [];
      if (Date.now() < ko0 + 108e5) { const lv = await afLiveRead(env, ctx); if (lv && lv.matches) src = src.concat(lv.matches); }
      const day = localDay(m.kickoff_utc), kd = env.ARTICLES ? await env.ARTICLES.get('afday:' + day, 'json') : null;
      if (kd && kd.matches) src = src.concat(kd.matches);
      if (!src.some(x => (x.utcDate || '').slice(0, 16) === (m.kickoff_utc || '').slice(0, 16))) { const a = await cachedAF(day, today(), env, ctx); if (a && a.matches) src = src.concat(a.matches); }
      const one = [{ utcDate: m.kickoff_utc, status: 'SCHEDULED', home: { name: (m.home && (m.home.name_ar || m.home.name)) || '', en: m.home && m.home.name }, away: { name: (m.away && (m.away.name_ar || m.away.name)) || '', en: m.away && m.away.name }, score: null }];
      if (src.length && fuzzyOverlay(one, src.filter(x => x.status !== 'SCHEDULED'), true, env.ARTICLES ? await teamTr(env).catch(() => null) : null)) {
        const r = one[0], ST = { IN_PLAY: 'live', PAUSED: 'ht', FINISHED: 'finished', AWARDED: 'awarded', POSTPONED: 'postponed', CANCELLED: 'cancelled', SUSPENDED: 'suspended' };
        if (ST[r.status]) { m.status = ST[r.status]; m.minute = r.status === 'PAUSED' ? null : (r.minute != null ? String(r.minute) : m.minute); m.score = r.score; m.stale = false; afSrc = 'API-Football'; }
      }
    } catch (e) {}
  }
  // فحص 1 يناير 2027 (17:20 مكة): تيفو يعرض مباراة لم يحن موعدها «منتهية» بلا نتيجة (ودية السعودية والأردن المغلقة 2 يناير — almamlakatv.com) — لا تنتهي مباراة قبل صافرة البداية
  if ((m.status === 'finished' || m.status === 'awarded') && (!m.score || m.score.home == null) && Date.now() < (Date.parse(m.kickoff_utc) || 0)) { m.status = 'scheduled'; m.score = null; }
  const shots = [];
  for (const [pid, p] of Object.entries(m.shotmap || {})) for (const x of p.shots || [])
    shots.push({ pid: +pid, name: p.name, team: p.team, min: x.minute, xg: x.xg, x: x.x, y: x.y, res: x.result, sit: x.situation, body: x.body });
  const data = {
    id: m.id, comp: m.comp, compName: arComp(m.comp_name_ar, m.comp_name || m.comp_name_en, m.ccode), round: m.round_ar, kickoff: m.kickoff_utc, status: m.status, detail: m.status_detail, minute: m.minute,
    score: m.score, ht: m.halftime_score, pens: m.penalties, home: m.home, away: m.away, xg: m.xg,
    venue: m.venue ? { name: m.venue.name_ar || m.venue.name_en, city: m.venue.city } : null,
    referee: m.referee ? { name: m.referee.name, yellowPer: m.referee.source_stats?.yellow_per_match } : null,
    attendance: m.attendance, stale: !!m.stale, events: m.events || [], lineups: m.lineups, stats: m.stats || [], shots,
    h2h: m.h2h ? { summary: m.h2h.summary, matches: (m.h2h.matches || []).filter(x => x.score).slice(0, 6) } : null,
    winprob: (m.winprob_prematch || m.winprob || {}).p || null, winprobLive: m.winprob && m.winprob.p || null, momentum: m.momentum || null,
    firsts: m.firsts || [], highlights: m.highlights || null, refereeStats: m.referee ? m.referee.source_stats || null : null, credit: 'tifo.elyoxe.com', ...(afSrc ? { statusSource: afSrc } : {})
  };
  const ko = Date.parse(m.kickoff_utc) || 0, near = Date.now() > ko - 9e5 && Date.now() < ko + 108e5;
  const fin = m.status === 'finished' || m.status === 'awarded', hot = !fin && (m.status === 'live' || m.status === 'ht' || near || (Date.now() > ko && Date.now() < ko + 864e5 && m.status !== 'postponed' && m.status !== 'cancelled'));
  // المباراة الجارية: بلا أي تخزين (لا في المتصفح ولا في Cloudflare) حتى لا تظهر نتيجة قديمة
  const out = new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': hot ? 'no-store, max-age=0' : `public, max-age=${fin ? 604800 : 3600}`, ...(hot ? { 'CDN-Cache-Control': 'no-store' } : {}) } });
  if (!hot) ctx.waitUntil(cache.put(key, out.clone()));
  return cors(out);
}

/* ---------- تيفو: النادي ---------- */
const LEAGUES = [47, 87, 55, 54, 53, 536, 519, 538, 535, 530, 544, 516, 57, 61, 268, 112, 130, 524, 529, 10721];
// للأندية التي ليس لها ملف عند تيفو (مثل ريال مدريد): نبني الملف من ملفات الدوري والبطولات
async function tifoTeamFromComps(id) {
  const all = await tifo('teams.json');
  const t = (all.teams || {})[id];
  if (!t) throw new Error('تيفو 404');
  const comps = t.comps || [], league = comps.find(c => LEAGUES.includes(c)) || comps[0];
  const [pl, ...fxs] = await Promise.all([league ? tifo(`comp/${league}/players.json`).catch(() => null) : null, ...comps.slice(0, 4).map(c => tifo(`comp/${c}/fixtures.json`).catch(() => null))]);
  const players = pl && pl.players ? Object.entries(pl.players).filter(([, p]) => p.team == id).map(([pid, p]) => ({
    id: +pid, name: p.name, minutes: p.minutes, goals: p.stats?.goals?.value || 0, assists: p.stats?.goal_assist?.value || 0, rating: p.stats?.rating?.value || null
  })).sort((a, b) => b.minutes - a.minutes) : [];
  const fx = fxs.flatMap(f => (f && f.matches) || []).filter(m => m.home?.id == id || m.away?.id == id)
    .filter((m, i, a) => a.findIndex(x => x.id === m.id) === i).sort((a, b) => a.kickoff_utc.localeCompare(b.kickoff_utc));
  return { id: +id, name: t.name, name_ar: t.name_ar, logo: t.logo, country: t.country?.iso2, primary_comp: league, venue: null, coach: null,
    squad: players.length ? [{ group: 'players', players }] : [], fixtures: fx, transfers: null, partial: true };
}

async function fetchTifoTeam(id) {
  let t;
  try { t = await tifo('team/' + id + '.json'); }
  catch (e) { if (!/404/.test(e.message)) throw e; t = await tifoTeamFromComps(id); }
  const now = Date.now(), fx = t.fixtures || [];
  const past = fx.filter(f => new Date(f.kickoff_utc) < now && f.score).slice(-8).reverse();
  const next = fx.filter(f => new Date(f.kickoff_utc) >= now).slice(0, 6);
  const slim = f => ({ id: f.id, comp: f.comp, stage: f.stage, kickoff: f.kickoff_utc, status: f.status, score: f.score, home: f.home, away: f.away });
  return {
    id: t.id, name: t.name, name_ar: t.name_ar, logo: t.logo, country: t.country, primary_comp: t.primary_comp, venue: t.venue, coach: t.coach,
    squad: (t.squad || []).map(g => ({ group: g.group, players: (g.players || []).map(p => ({ id: p.id, name: p.name, number: p.number, position: p.position, country: p.country, age: p.age, value: p.market_value_eur, goals: p.goals, assists: p.assists, injury: p.injury, minutes: p.minutes, rating: p.rating })) })),
    partial: !!t.partial,
    past: past.map(slim), next: next.map(slim),
    transfers: t.transfers ? { in: (t.transfers.in || []).slice(0, 12), out: (t.transfers.out || []).slice(0, 12) } : null,
    credit: 'tifo.elyoxe.com'
  };
}

/* ---------- تيفو: الترتيب ---------- */
// تيفو متوقف (حالة tifo:down من afSync كل دقيقة): ترتيب الدوريات الكبرى وهدافوها ومبارياتها من API-Football، ويعود كل شيء لتيفو تلقائياً حين يعود
// رقم البطولة عند تيفو ← رقمها عند API-Football
const TF2AF = { 47: 39, 87: 140, 55: 135, 54: 78, 53: 61, 42: 2, 536: 307 };
let ENV0 = null;   // يُضبط في fetch وscheduled حتى تعرف الدوال القديمة (بلا env) حالة تيفو
// توفير قراءات KV (الخطة المجانية: 100 ألف قراءة يومياً، نفدت ليلة 7 ديسمبر فتوقفت المباريات والأخبار):
// كل قراءة تُحفظ في ذاكرة الخادم لثوانٍ معدودة، فيشترك الزوار المتزامنون في قراءة واحدة. الكتابة والحذف يمسحان النسخة المحفوظة.
const KV_MEMO = new Map(); let KV_WRAP = null, KV_RAW = null;
function kvTtl(k) { return /live|goal|lock|fail|down/.test(k) ? 8e3 : 20e3; }
function kvMemo(ns) {
  if (KV_RAW === ns && KV_WRAP) return KV_WRAP;
  KV_MEMO.clear(); KV_RAW = ns;
  KV_WRAP = new Proxy(ns, { get(t, p) {
    if (p === 'get') return (key, opt) => {
      const type = typeof opt === 'string' ? opt : (opt && opt.type) || 'text';
      if (type !== 'text' && type !== 'json') return t.get(key, opt);
      const now = Date.now(); let e = KV_MEMO.get(key);
      if (!e || e.exp < now) {
        const o = typeof opt === 'object' && opt ? Object.assign({}, opt, { type: 'text' }) : 'text';
        e = { exp: now + kvTtl(String(key)), p: t.get(key, o) };
        e.p.then(v => { if (v && v.length > 1e6) KV_MEMO.delete(key); }, () => KV_MEMO.delete(key));
        if (KV_MEMO.size > 400) KV_MEMO.delete(KV_MEMO.keys().next().value);
        KV_MEMO.set(key, e);
      }
      return e.p.then(v => type === 'json' && v != null ? JSON.parse(v) : v);
    };
    if (p === 'put' || p === 'delete') return (key, ...a) => { KV_MEMO.delete(key); return t[p](key, ...a).finally(() => KV_MEMO.delete(key)); };
    const v = t[p]; return typeof v === 'function' ? v.bind(t) : v;
  } });
  return KV_WRAP;
}
function memoEnv(env) { return env && env.ARTICLES && !env.__memo ? new Proxy(env, { get: (t, p) => p === '__memo' ? true : p === 'ARTICLES' ? kvMemo(t.ARTICLES) : t[p] }) : env; }
async function tfDownNow() { try { return !!(ENV0 && ENV0.ARTICLES && await ENV0.ARTICLES.get('tifo:down', { cacheTtl: 60 })); } catch (e) { return false; } }
const afSeason = () => { const n = new Date(); return n.getUTCMonth() >= 6 ? n.getUTCFullYear() : n.getUTCFullYear() - 1; };
async function afMemo(key, ttl, fn) {   // ذاكرة Cloudflare مباشرة (بلا ctx) حتى لا يتكرر طلب API-Football من الدوال المجدولة
  const k = new Request('https://az-sports-cache/' + key), hit = await caches.default.match(k); if (hit) return hit.json();
  const d = await fn(); await caches.default.put(k, new Response(JSON.stringify(d), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=' + ttl } })); return d;
}
// فرق API-Football ← فرق تيفو في نفس البطولة (بالرقم المتعلَّم ثم الترجمة ثم تشابه الاسم) حتى تبقى الروابط والشعارات والأسماء العربية كما هي
async function afTeamMatcher(rows, afTeams) {
  const tr = await teamTr(ENV0), rev = {}; for (const k in ID_MEM) rev[ID_MEM[k]] = +k;
  const teams = rows.map(r => r.team).filter(t => t && t.id != null), byId = {}; teams.forEach(t => byId[t.id] = t);
  const score = (x, a) => Math.max(simSk(skEn(x.name), skEn(a.name)), okAr(tr[a.name]) && x.name_ar ? simSk(skAr(x.name_ar), skAr(tr[a.name])) : 0);
  const strict = a => {
    let t = rev[a.id] != null ? byId[rev[a.id]] : null;
    if (!t && okAr(tr[a.name])) t = teams.find(x => x.name_ar === tr[a.name]) || null;
    if (!t && teams.length) { const sc = teams.map(x => simSk(skEn(x.name), skEn(a.name))), top = Math.max(...sc); if (top >= 0.8 && sc.filter(v => v >= 0.6).length === 1) t = teams[sc.indexOf(top)]; }
    return t;
  };
  // جولة ثانية: الفرق المتبقية من الطرفين (مثل «FSV Mainz 05» ← «Mainz») تُطابق بأعلى تشابه بين المتبقين فقط
  const pre = {};
  if (afTeams && afTeams.length) {
    const seen = {}, A = afTeams.filter(a => a && a.id != null && !seen[a.id] && (seen[a.id] = 1)), used = new Set();
    for (const a of A) { const t = strict(a); if (t) { pre[a.id] = t; used.add(t.id); } }
    let left = A.filter(a => !pre[a.id]), pool = teams.filter(t => !used.has(t.id));
    while (left.length && pool.length) {
      let best = null; for (const a of left) for (const t of pool) { const v = score(t, a); if (!best || v > best[0]) best = [v, a, t]; }
      if (!best || best[0] < 0.45) break;
      pre[best[1].id] = best[2]; left = left.filter(a => a !== best[1]); pool = pool.filter(t => t !== best[2]);
    }
    if (left.length === 1 && pool.length === 1 && A.length === teams.length) pre[left[0].id] = pool[0];   // آخر فريقين في بطولة مغلقة
  }
  return a => {
    const t = pre[a.id] || strict(a);
    return t ? { id: t.id, name: t.name, name_ar: t.name_ar, logo: t.logo } : { id: null, name: a.name, name_ar: okAr(tr[a.name]) ? tr[a.name] : a.name, logo: a.logo };
  };
}
async function afStandingsTF(comp, frozen) {
  const L = (await afGet(ENV0, '/standings?league=' + TF2AF[comp] + '&season=' + afSeason(), 3))[0]?.league;
  if (!L || !(L.standings || []).length) throw new Error('لا يوجد ترتيب');
  const fr = (frozen && frozen.groups) || [], m = await afTeamMatcher(fr.flatMap(g => g.rows || []), L.standings.flat().map(r => r.team));
  const groups = L.standings.map((g, gi) => { const fz = (fr[gi] && fr[gi].rows) || [];
    return { name: L.standings.length > 1 ? (fz.length && fr[gi].name) || null : null, rows: g.map(r => ({ rank: r.rank, team: m(r.team), p: r.all.played, w: r.all.win, d: r.all.draw, l: r.all.lose, gf: r.all.goals.for, ga: r.all.goals.against, gd: r.goalsDiff, pts: r.points,
      form: String(r.form || '').split('').filter(c => /[WDL]/.test(c)).reverse(),   // API-Football: الأحدث أولاً؛ تيفو والواجهة: الأقدم أولاً
      zone: (fz.find(x => x.rank === r.rank) || {}).zone || null, live: false })) }; });
  return { comp: (frozen && frozen.comp) || comp, season: L.season + '/' + (L.season + 1), bracket: (frozen && frozen.bracket) || [], groups, src: 'af', credit: 'API-Football' };
}
async function fetchTifoStandings(comp) {
  let s = null, err = null; try { s = await fetchTifoStandings0(comp); } catch (e) { err = e; }
  if (TF2AF[comp] && ENV0 && ENV0.API_FOOTBALL_KEY && (err || await tfDownNow())) {
    try { return await afMemo('afst-tf4/' + comp, 1800, () => afStandingsTF(comp, s)); } catch (e) { if (!s) throw e; return Object.assign({}, s, { afError: String(e && e.message || e).slice(0, 200) }); }
  }
  if (err) throw err; return s;
}
async function afPlayersTF(comp) {
  let fz = null; try { fz = await fetchPlayers0(comp); } catch (e) {}
  const st = await fetchTifoStandings0(comp).catch(() => null), q = '?league=' + TF2AF[comp] + '&season=' + afSeason();
  const g = await afGet(ENV0, '/players/topscorers' + q, 3), a = await afGet(ENV0, '/players/topassists' + q, 3).catch(() => []);   // طلبان متتاليان لا متزامنان (حد الطلبات في الثانية)
  const m = await afTeamMatcher(((st && st.groups) || []).flatMap(g => g.rows || []), g.concat(a).map(x => ((x.statistics || [])[0] || {}).team).filter(Boolean));
  const old = fz ? [].concat(fz.lists.goals || [], fz.lists.assists || [], fz.lists.goals_assists || []) : [], last = n => skEn(String(n || '').split(/\s+/).pop());
  const row = (x, k) => { const s0 = (x.statistics || [])[0] || {}, team = m(s0.team || {}), o = old.find(y => y.team && y.team.id === team.id && team.id != null && last(y.name) === last(x.player.name));
    return { id: o ? o.id : null, name: o ? o.name : x.player.name, team, value: k === 'g' ? s0.goals?.total : s0.goals?.assists, matches: s0.games?.appearences, minutes: s0.games?.minutes }; };
  if (!g.length) throw new Error('لا توجد قائمة هدافين');
  return { comp: +comp, season: afSeason() + '/' + (afSeason() + 1), credit: 'API-Football', src: 'af', lists: { goals: g.slice(0, 20).map(x => row(x, 'g')), assists: a.slice(0, 20).map(x => row(x, 'a')), goals_assists: [] }, rated: [] };
}
async function afFixturesTF(comp) {
  const st = await fetchTifoStandings0(comp).catch(() => null), t = today(), F = await afGet(ENV0, '/fixtures?league=' + TF2AF[comp] + '&season=' + afSeason() + '&from=' + shift(t, -21) + '&to=' + shift(t, 21) + '&timezone=UTC');
  const m = await afTeamMatcher(((st && st.groups) || []).flatMap(g => g.rows || []), F.flatMap(f => [f.teams.home, f.teams.away]));
  const FIN = ['FT', 'AET', 'PEN', 'AWD', 'WO'], LIVE = ['1H', 'HT', '2H', 'ET', 'BT', 'P', 'LIVE', 'INT'];
  return { comp: +comp, src: 'af', credit: 'API-Football', matches: F.map(f => { const c = f.fixture.status.short, r = String(f.league.round || '').match(/(\d+)\s*$/);
    return { id: 'af' + f.fixture.id, kickoff_utc: f.fixture.date, home: m(f.teams.home), away: m(f.teams.away), status: FIN.includes(c) ? 'finished' : LIVE.includes(c) ? 'live' : (['PST', 'CANC', 'ABD', 'SUSP'].includes(c) ? 'postponed' : 'scheduled'),
      score: { home: f.goals.home, away: f.goals.away }, round_ar: /Regular Season|League Stage/i.test(f.league.round || '') && r ? 'الجولة ' + r[1] : '' }; }) };
}
// مباريات البطولة (ملف تيفو)؛ أثناء توقف تيفو نسخة API-Football للدوريات الكبرى بنفس الصيغة — لصفحات البطولات والسيو وتعليمات كتابة التقارير والمعاينات
async function fxCached(c, ctx) {
  if (TF2AF[c] && ENV0 && ENV0.API_FOOTBALL_KEY && await tfDownNow()) { try { const a = await afMemo('afx-tf/' + c, 1800, () => afFixturesTF(c)); if (a && a.matches && a.matches.length) return a; } catch (e) {} }
  return cached('ex-fixtures', String(c), 21600, () => tifo(`comp/${c}/fixtures.json`), ctx || { waitUntil: () => {} });
}
async function fetchTifoStandings0(comp) {
  const s = await tifo('comp/' + comp + '/standings.json');
  return {
    comp: s.comp, season: s.season,
    bracket: (s.bracket || []).map(b => ({ stage: b.stage_ar || b.stage, ties: (b.ties || []).map(t => ({ home: t.home, away: t.away, tbd: t.tbd, agg: t.aggregate, winner: t.winner, matches: (t.matches || []).map(m => ({ id: m.id, score: m.score, kickoff: m.kickoff_utc || m.kickoff, status: m.status })) })) })),
    groups: (s.groups || []).map(g => ({ name: g.name, rows: (g.rows || []).map(r => ({ rank: r.rank, team: r.team, p: r.played, w: r.won, d: r.drawn, l: r.lost, gf: r.gf, ga: r.ga, gd: r.gd, pts: r.pts, form: r.form, zone: r.zone ? { label: r.zone.label, color: r.zone.color } : null, live: r.live })) })),
    credit: 'tifo.elyoxe.com'
  };
}


/* ---------- بطولات لا يغطيها تيفو بترتيب: نبني سجلها من ملفات الأيام (all/YYYYMMDD) ونحسب الترتيب بأنفسنا ----------
   تُسجَّل البطولة عند أول زيارة لصفحتها (lg:want)، ثم يملأ تشغيل الدقيقة 35 سجلها: الأيام الماضية حتى بداية الموسم
   على دفعات (12 يوماً كل ساعة)، وكل ساعة يُحدَّث أمس واليوم والأسبوعان القادمان. كتابة KV واحدة لكل بطولة في كل تشغيل. */
const LG_SEASON_START = '2026-07-01';
// نقطة انطلاق موثقة لترتيب البطولة (طلب محمد: نأخذ الترتيب الحالي كما هو ثم نضيف النتائج الجديدة فوقه فقط)
// الدوري الأرميني الممتاز: ترتيب ما بعد الجولة 14 (حتى 22 نوفمبر 2026) من RSSSF؛ الأعمدة: لعب، فاز، تعادل، خسر، له، عليه، نقاط
const LG_BASE = { 118: { from: '2026-11-23', src: 'RSSSF', rows: {
  866111: [14, 12, 1, 1, 33, 10, 37], 6345: [14, 9, 5, 0, 33, 11, 32], 866109: [13, 10, 2, 1, 26, 11, 32], 310094: [14, 7, 4, 3, 28, 13, 25],
  2101520: [14, 5, 6, 3, 22, 22, 21], 7979: [13, 5, 4, 4, 21, 16, 19], 2211: [14, 5, 2, 7, 17, 16, 17], 2212: [14, 3, 3, 8, 11, 22, 12],
  1078402: [14, 3, 3, 8, 15, 24, 12], 6569: [14, 3, 2, 9, 14, 29, 11], 1078400: [14, 3, 2, 9, 13, 34, 11], 1388663: [14, 1, 0, 13, 10, 35, 3] } } };
// أسماء عربية مصححة لأندية أسماؤها لدى المزود قديمة أو خاطئة (بالرقم)
const TID_AR = { 6569: 'سيونيك', 7979: 'أورارتو', 2212: 'أرارات يريفان', 1388663: 'غاندزاسار', 2101520: 'ساردارابات', 1078402: 'بكما', 866111: 'نوح', 866109: 'أرارات أرمينيا', 6345: 'بيونيك', 310094: 'ألاشكير', 2211: 'شيراك', 1078400: 'فان' };
const ymdShift = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
async function lgWant(env, id) {
  const w = JSON.parse((await env.ARTICLES.get('lg:want')) || '[]');
  if (!w.includes(+id)) { w.push(+id); await env.ARTICLES.put('lg:want', JSON.stringify(w.slice(-40))); }
}
async function leagueBackfill(env) {
  const KV = env.ARTICLES, want = JSON.parse((await KV.get('lg:want')) || '[]'); if (!want.length) return;
  const today = new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10);
  let cur = (await KV.get('lg:cursor')) || ymdShift(today, -2);
  const days = [ymdShift(today, -1), today]; for (let i = 1; i <= 10; i++) days.push(ymdShift(today, i));
  for (let i = 0; i < 8 && cur >= LG_SEASON_START; i++) { days.push(cur); cur = ymdShift(cur, -1); }
  const L = {}; for (const id of want) L[id] = JSON.parse((await KV.get('lg:' + id)) || 'null') || { id, matches: {} };
  for (const d of days) {
    const j = await tifo('all/' + d.replace(/-/g, '') + '.json').catch(() => null); if (!j) continue;
    for (const l of j.leagues || []) { const x = L[l.id]; if (!x) continue;
      x.name = arComp(l.name_ar, l.name, l.cc); x.cc = l.cc;
      for (const m of l.matches || []) x.matches[m.id] = [m.utc, m.status, m.home[0], arTeam(m.home[1]), m.home[2] ?? null, m.away[0], arTeam(m.away[1]), m.away[2] ?? null]; }
  }
  for (const id of want) { L[id].done = cur < LG_SEASON_START; L[id].upd = new Date().toISOString(); await KV.put('lg:' + id, JSON.stringify(L[id])); }
  await KV.put('lg:cursor', cur);
}
function leagueTable(x) {
  const B = LG_BASE[x.id], nm = (id, n) => TID_AR[id] || n;
  const T = {}, row = (id, n) => T[id] = T[id] || { rank: 0, team: { id, name: nm(id, n), name_ar: nm(id, n), logo: 'https://images.fotmob.com/image_resources/logo/teamlogo/' + id + '.png' }, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0, base: 0, form: [] };
  const bi = {}; if (B) Object.keys(B.rows).forEach((id, i) => bi[id] = i + 1);
  if (B) for (const [id, v] of Object.entries(B.rows)) { const r = row(+id, ''); [r.p, r.w, r.d, r.l, r.gf, r.ga, r.base] = v; r.base -= v[1] * 3 + v[2]; }
  const all = Object.entries(x.matches).map(([id, m]) => ({ id, utc: m[0], st: m[1], h: m[2], hn: m[3], hs: m[4], a: m[5], an: m[6], as: m[7] })).sort((a, b) => a.utc < b.utc ? -1 : 1);
  const fin = all.filter(m => /^(finished|awarded|ft|aet|pen)$/i.test(m.st) && m.hs != null);
  for (const m of fin) { if (B && m.utc.slice(0, 10) < B.from) continue; const H = row(m.h, m.hn), A = row(m.a, m.an); H.p++; A.p++; H.gf += m.hs; H.ga += m.as; A.gf += m.as; A.ga += m.hs;
    const r = m.hs > m.as ? ['w', 'l'] : m.hs < m.as ? ['l', 'w'] : ['d', 'd']; H[r[0]]++; A[r[1]]++; H.form.push(r[0].toUpperCase()); A.form.push(r[1].toUpperCase()); }
  for (const m of all) { row(m.h, m.hn); row(m.a, m.an); if (!T[m.h].team.name) T[m.h].team.name = T[m.h].team.name_ar = nm(m.h, m.hn); if (!T[m.a].team.name) T[m.a].team.name = T[m.a].team.name_ar = nm(m.a, m.an); }
  const rows = Object.values(T).map(r => (r.pts = r.w * 3 + r.d + r.base, r.gd = r.gf - r.ga, delete r.base, r.form = r.form.slice(-5), r)).sort((a, b) => b.pts - a.pts || ((bi[a.team.id] && bi[b.team.id]) ? bi[a.team.id] - bi[b.team.id] : 0) || b.gd - a.gd || b.gf - a.gf || String(a.team.name).localeCompare(b.team.name));
  rows.forEach((r, i) => r.rank = i + 1);
  const tm = (id, n) => ({ id, name: nm(id, n), name_ar: nm(id, n), logo: 'https://images.fotmob.com/image_resources/logo/teamlogo/' + id + '.png' });
  const fx = m => ({ id: m.id, kickoff: m.utc, status: m.st, home: tm(m.h, m.hn), away: tm(m.a, m.an), score: m.hs != null ? { home: m.hs, away: m.as } : null });
  return { comp: { id: x.id, name: x.name }, built: true, complete: !!(B || x.done), base: B ? { from: B.from, src: B.src } : null, updated: x.upd, groups: [{ name: '', rows }], results: fin.slice(-12).reverse().map(fx), fixtures: all.filter(m => !fin.includes(m) && Date.parse(m.utc) > Date.now() - 3 * 3600e3).slice(0, 12).map(fx), credit: 'tifo.elyoxe.com' };
}

/* ---------- تيفو: العرب في الملاعب الأوروبية ---------- */
const ARAB_PLAYERS = ['Mohamed Salah', 'Omar Marmoush', 'Achraf Hakimi', 'Noussair Mazraoui', 'Brahim Díaz', 'Abdessamad Ezzalzouli', 'Abde Ezzalzouli', 'Bilal El Khannouss',
  'Eliesse Ben Seghir', 'Amine Gouiri', 'Mohamed Amoura', 'Rayan Aït-Nouri', 'Ismaël Bennacer', 'Hannibal', 'Hannibal Mejbri', 'Ellyes Skhiri', 'Sofyan Amrabat', 'Nayef Aguerd',
  'Azzedine Ounahi', 'Amine Adli', 'Ilias Akhomach', 'Youcef Atal', 'Farès Chaïbi', 'Ramy Bensebaini', 'Aïssa Mandi', 'Ismael Saibari', 'Chemsdine Talbi', 'Zakaria Aboukhlal',
  'Ilias Chair', 'Amine Harit', 'Anass Zaroury', 'Mohamed Belloumi', 'Farès Ghedjemis', 'Rafik Belghali', 'Yacine Adli', 'Adam Ounas', 'Badredine Bouanani', 'Ibrahim Maza',
  'Anis Hadj Moussa', 'Jaouen Hadjam', 'Hicham Boudaoui', 'Nadhir Benbouali', 'Ilan Kebbal', 'Himad Abdelli', 'Mostafa Mohamed', 'Mohamed Abdelmonem', 'Montassar Talbi',
  'Ali Abdi', 'Elias Achouri', 'Oussama Targhalline', 'Amir Richardson', 'Hamza Igamane', 'Abdelkahar Kadri', 'Nabil Bentaleb', 'Neil El Aynaoui', 'Sofiane Diop', 'Adam Aznou',
  'Chadi Riad', 'Achraf Dari', 'Yunis Abdelhamid', 'Romain Saïss', 'Othmane Maamma', 'Yassir Zabiri', 'Gessime Yassine', 'Ayyoub Bouaddi', 'Maghnes Akliouche', 'Houssem Aouar',
  'Yassine Bounou', 'Riyad Mahrez', 'Youssef En-Nesyri', 'Saïd Benrahma', 'Abdessamad Ezzalzouli', 'Oussama El Azzouzi', 'Ayoub El Kaabi', 'Soufiane Rahimi', 'Hakim Ziyech',
  'Amine Sbaï', 'Samir El Mourabet', 'Ibrahim Salah', 'Zakaria El Ouahdi', 'Bilal Nadir', 'Mohamed Ali Ben Romdhane', 'Aïssa Laïdouni', 'Hamza Rafia', 'Yan Valery',
  'Mohamed Kanno', 'Aymen Dahmen', 'Ali Maâloul', 'Dylan Bronn', 'Hazem Mastouri', 'Ahmed Hegazi', 'Trezeguet', 'Omar Kamal', 'Ibrahim Adel', 'Marwan Attia', 'Emam Ashour',
  'Mahmoud Hassan', 'Mohamed Hany', 'Mohamed Elneny', 'Abdallah El Said', 'Mousa Al-Taamari', 'Yazan Al-Naimat', 'Ali Olwan', 'Mohanad Ali', 'Aymen Hussein', 'Zidane Iqbal',
  'Ali Al-Hamadi', 'Akram Afif', 'Almoez Ali', 'Salem Al-Dawsari', 'Firas Al-Buraikan', 'Saud Abdulhamid', 'Musab Al-Juwayr', 'Marwane Saâdane', 'Ismail Saibari'];

function nkey(s) { return (s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, ''); }
const ARAB_SET = new Set(ARAB_PLAYERS.map(nkey));
const BIG = [[47, 'الدوري الإنجليزي'], [87, 'الدوري الإسباني'], [55, 'الدوري الإيطالي'], [54, 'الدوري الألماني'], [53, 'الدوري الفرنسي'], [42, 'دوري أبطال أوروبا'], [536, 'دوري روشن السعودي'], [535, 'الدوري القطري'], [538, 'الدوري الإماراتي']];

async function fetchArabs() {
  const out = new Map();
  const lists = await Promise.all(BIG.map(([c]) => tifo(`comp/${c}/players.json`).catch(() => null)));
  lists.forEach((pl, i) => {
    if (!pl || !pl.players) return;
    for (const [id, p] of Object.entries(pl.players)) {
      if (!ARAB_SET.has(nkey(p.name))) continue;
      const v = k => p.stats?.[k]?.value ?? 0;
      const row = out.get(id) || { id: +id, name: p.name, team: p.team, comps: [], minutes: 0, goals: 0, assists: 0 };
      row.comps.push(BIG[i][1]); row.minutes += p.minutes || 0; row.goals += v('goals'); row.assists += v('goal_assist');
      if (p.stats?.rating?.value) row.rating = p.stats.rating.value;
      out.set(id, row);
    }
  });
  const players = [...out.values()].sort((a, b) => (b.goals + b.assists) - (a.goals + a.assists) || b.minutes - a.minutes);
  return { players, credit: 'tifo.elyoxe.com' };
}

/* ---------- تيفو: الانتقالات والإشاعات ---------- */
const STAGE_AR = { rumour: 'إشاعة', talks: 'مفاوضات', agreed: 'اتفاق', official: 'رسمي' };
async function fetchTransfers() {
  const [all, ru] = await Promise.all([tifo('transfers/all.json'), tifo('transfers/rumours.json').catch(() => ({ rumours: [] }))]);
  const club = id => { const c = (all.clubs || {})[id]; return c ? { id: +id, name: c[0], name_ar: c[1] } : { id }; };
  const moves = (all.moves || []).map(m => ({ date: m[0], pid: m[1], name: m[2], from: { id: m[3], name_ar: m[4] }, to: { id: m[5], name: m[6] }, fee: m[7], feeType: m[8], pos: m[11] }))
    .sort((a, b) => (b.fee || 0) - (a.fee || 0)).slice(0, 60);
  moves.forEach(m => { const t = club(m.to.id); if (t.name_ar) m.to.name_ar = t.name_ar; });
  const rumours = (ru.rumours || []).filter(r => r.named && r.out !== 'no' && (r.to || r.from)).sort((a, b) => (b.last || '').localeCompare(a.last || '')).slice(0, 80)
    .map(r => ({ pid: r.pid, name: r.name, from: r.from ? { id: r.from[0], name_ar: r.from[1] } : null, to: r.to ? { id: r.to[0], name_ar: r.to[1] } : null,
      stage: STAGE_AR[r.stage] || 'إشاعة', prob: r.prob, fee: r.fee, done: r.out === 'done', last: r.last, story: (r.stories || []).find(x => x[1] && /[\u0600-\u06FF]/.test(x[1])) || null }));
  return { since: all.since, moves, rumours, credit: 'tifo.elyoxe.com' };
}

/* ---------- معلومات اللاعب الأساسية (TheSportsDB) — بدون صور ---------- */
async function fetchPlayerInfo(name) {
  const r = await fetch(`${TSDB_BASE}/searchplayers.php?p=${encodeURIComponent(name)}`);
  if (!r.ok) return { error: 'TheSportsDB ' + r.status };
  const d = await r.json();
  const p = (d.player || []).find(x => x.strSport === 'Soccer') || null;
  if (!p) return { error: 'غير موجود' };
  return { name: p.strPlayer, nationality: p.strNationality, born: p.dateBorn, birthplace: p.strBirthLocation, height: p.strHeight, weight: p.strWeight,
    position: p.strPosition, team: p.strTeam, number: p.strNumber, foot: p.strSide, description: p.strDescriptionAR || null };
}

/* ---------- ويكي داتا: معلومات وصور اللاعبين (بيانات CC0، الصور من ويكيميديا كومنز برخص حرة) ---------- */
const WD_API = 'https://www.wikidata.org/w/api.php', WD_UA = { 'User-Agent': 'AZSPORT/1.0 (https://azsport.net; contact via site)' };
async function wdApi(params) {
  const r = await fetch(WD_API + '?format=json&' + new URLSearchParams(params), { headers: WD_UA });
  if (!r.ok) throw new Error('Wikidata ' + r.status);
  return r.json();
}
const wdVals = (e, p) => (((e && e.claims) || {})[p] || []).filter(c => c.rank !== 'deprecated').map(c => c.mainsnak && c.mainsnak.datavalue && c.mainsnak.datavalue.value).filter(v => v != null);
const isFootballer = e => wdVals(e, 'P106').some(v => v.id === 'Q937857') || wdVals(e, 'P641').some(v => v.id === 'Q2736');
const wdDate = e => { const v = wdVals(e, 'P569')[0]; return v && v.time ? v.time.slice(1, 11) : null; };
async function wdEntities(ids) {
  if (!ids.length) return [];
  const d = await wdApi({ action: 'wbgetentities', ids: ids.slice(0, 50).join('|'), props: 'claims|labels', languages: 'ar|en' });
  return ids.map(id => d.entities && d.entities[id]).filter(e => e && !e.missing);
}
async function wdFindIds(q, lang) {
  const d = await wdApi({ action: 'wbsearchentities', search: q, language: lang, uselang: lang, type: 'item', limit: '15' });
  return (d.search || []).map(x => x.id);
}
function wdCurrentClub(e) {
  const cs = ((e.claims || {}).P54 || []).filter(c => c.mainsnak && c.mainsnak.datavalue);
  const open = cs.filter(c => !(c.qualifiers && c.qualifiers.P582));
  const pick = (open.length ? open : cs).map(c => ({ id: c.mainsnak.datavalue.value.id, st: ((c.qualifiers && c.qualifiers.P580 && c.qualifiers.P580[0].datavalue) || { value: { time: '' } }).value.time }));
  pick.sort((a, b) => (b.st || '').localeCompare(a.st || ''));
  return pick.map(x => x.id);
}
// مسيرة اللاعب من Wikidata (P54): الفريق والفترة والمباريات والأهداف كما وثّقها المحررون
function wdCareer(e) {
  const yr = q => { const v = q && q[0] && q[0].datavalue && q[0].datavalue.value; const m = v && /^[+-]?(\d{4})/.exec(v.time || ''); return m ? +m[1] : null; };
  const num = q => { const v = q && q[0] && q[0].datavalue && q[0].datavalue.value; const n = v ? parseInt(v.amount, 10) : NaN; return isNaN(n) ? null : n; };
  return ((e.claims || {}).P54 || []).filter(c => c.rank !== 'deprecated' && c.mainsnak && c.mainsnak.datavalue).map(c => {
    const q = c.qualifiers || {};
    return { id: c.mainsnak.datavalue.value.id, from: yr(q.P580), to: yr(q.P582), apps: num(q.P1350), goals: num(q.P1351) };
  }).sort((a, b) => (a.from || 9999) - (b.from || 9999));
}
async function wdProfile(e, labelsCache, full) {
  const nat = wdVals(e, 'P1532').concat(wdVals(e, 'P27')).map(v => v.id);
  const born = wdVals(e, 'P19').map(v => v.id), pos = wdVals(e, 'P413').map(v => v.id), clubs = wdCurrentClub(e);
  const need = [nat[0], born[0], pos[0]].concat(clubs.slice(0, 2)).filter(Boolean);
  let L = labelsCache || {};
  let career = null, foot = null, weight = null;
  if (full) {
    career = wdCareer(e);
    const fid = (wdVals(e, 'P552')[0] || {}).id;
    const ids = [...new Set(career.map(c => c.id).concat(fid ? [fid] : []))].slice(0, 50);
    const LA = {}, LE = {};
    if (ids.length) {
      const d = await wdApi({ action: 'wbgetentities', ids: ids.join('|'), props: 'labels', languages: 'ar|en' });
      for (const id of ids) { const x = d.entities && d.entities[id]; if (x) { LA[id] = ((x.labels || {}).ar || {}).value || ''; LE[id] = ((x.labels || {}).en || {}).value || ''; } }
    }
    career = career.map(c => ({ ...c, ar: /[\u0600-\u06FF]/.test(LA[c.id] || '') ? LA[c.id] : null, en: LE[c.id] || null,
      nt: /national|olympic|منتخب/i.test((LE[c.id] || '') + ' ' + (LA[c.id] || '')), youth: [LE[c.id], LA[c.id]].some(n => /under-?\s?\d{2}|\bU-?\d{2}\b|youth|reserves|juvenil|academy|\s[BC]$|atl[eè]tic$|تحت \d{2}|الرديف/i.test((n || '').trim()))}))
      .filter(c => c.ar || c.en);
    if (fid) { const f = (LE[fid] || '').toLowerCase(); foot = /ambidex|both/.test(f) ? 'Both' : /left/.test(f) ? 'Left' : /right/.test(f) ? 'Right' : null; }
    const w = wdVals(e, 'P2067')[0];
    if (w && w.amount) { const a = Math.round(parseFloat(w.amount)); if (a >= 45 && a <= 120 && /Q11570/.test(w.unit || '')) weight = a; }
  }
  const miss = need.filter(id => !L[id]);
  if (miss.length) {
    const d = await wdApi({ action: 'wbgetentities', ids: miss.join('|'), props: 'labels', languages: 'ar|en' });
    for (const id of miss) { const x = d.entities && d.entities[id]; if (x) L[id] = ((x.labels || {}).ar || (x.labels || {}).en || {}).value || ''; }
  }
  // الأندية: نتجاهل المنتخبات ونأخذ أحدث نادٍ
  const club = clubs.map(id => L[id]).find(n => n && !/منتخب|national/i.test(n)) || '';
  const h = wdVals(e, 'P2048')[0];
  let height = null;
  if (h && h.amount) { const a = parseFloat(h.amount); height = /Q174728/.test(h.unit || '') ? Math.round(a) : Math.round(a * 100); if (height < 140 || height > 215) height = null; }
  const img = wdVals(e, 'P18')[0];
  return {
    qid: e.id, name_ar: ((e.labels || {}).ar || {}).value || null, name_en: ((e.labels || {}).en || {}).value || null,
    born: wdDate(e), nationality_ar: nat[0] ? L[nat[0]] || null : null, birthplace_ar: born[0] && /[\u0600-\u06FF]/.test(L[born[0]] || '') ? L[born[0]] : null,
    position_ar: pos[0] && /[\u0600-\u06FF]/.test(L[pos[0]] || '') ? L[pos[0]] : null, club_ar: club || null, height,
    image: img ? 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(img) + '?width=330' : null,
    imageCredit: img ? 'Wikimedia Commons' : null, credit: 'Wikidata',
    ...(full ? { foot, weight, career } : {})
  };
}
async function wdPlayerByName(name, dob, full) {
  let ids = await wdFindIds(name, 'en');
  let ents = (await wdEntities(ids)).filter(isFootballer);
  let hit = dob ? ents.find(e => wdDate(e) === dob) : ents[0];
  if (!hit && dob) { // محاولة ثانية بالاسم الأخير
    const last = name.split(' ').pop();
    if (last && last !== name) { ents = (await wdEntities(await wdFindIds(last, 'en'))).filter(isFootballer); hit = ents.find(e => wdDate(e) === dob); }
  }
  if (!hit) return { error: 'غير موجود' };
  return wdProfile(hit, null, full);
}
async function wdBornOn(md) {
  let vals = '';
  for (let y = 1935; y <= 2009; y++) vals += `"${y}-${md}T00:00:00Z"^^xsd:dateTime `;
  const q = `SELECT ?p ?pLabel ?img ?dob ?links ?natLabel WHERE { VALUES ?dob { ${vals} } ?p wdt:P569 ?dob; wdt:P106 wd:Q937857; wikibase:sitelinks ?links. FILTER(?links > 25) OPTIONAL{?p wdt:P18 ?img} OPTIONAL{?p wdt:P1532 ?nat} SERVICE wikibase:label{bd:serviceParam wikibase:language "ar,en".} } ORDER BY DESC(?links) LIMIT 40`;
  const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), { headers: { ...WD_UA, Accept: 'application/sparql-results+json' } });
  if (!r.ok) return { error: 'Wikidata ' + r.status };
  const j = await r.json(), seen = {}, out = [];
  for (const b of j.results.bindings) {
    const qid = b.p.value.split('/').pop();
    if (seen[qid]) continue; seen[qid] = 1;
    const name = b.pLabel.value;
    if (/^Q\d+$/.test(name)) continue;
    out.push({ qid, name, ar: /[\u0600-\u06FF]/.test(name), born: b.dob.value.slice(0, 10), nat: b.natLabel ? b.natLabel.value : null,
      image: b.img ? 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(decodeURIComponent(b.img.value.split('/').pop())) + '?width=240' : null, fame: +b.links.value });
  }
  out.sort((a, b) => (b.image ? 15 : 0) + b.fame - ((a.image ? 15 : 0) + a.fame));
  return { md, players: out.slice(0, 16), credit: 'Wikidata / Wikimedia Commons' };
}
async function dailyQuiz(day, env) {
  const LG = [[47, 'الدوري الإنجليزي'], [87, 'الدوري الإسباني'], [55, 'الدوري الإيطالي'], [54, 'الدوري الألماني'], [53, 'الدوري الفرنسي'], [536, 'دوري روشن السعودي']];
  const n = Math.floor(Date.parse(day) / 864e5), [comp, lname] = LG[n % LG.length], kind = Math.floor(n / LG.length) % 3;
  const shuffle = (a, k) => a.map((x, i) => [x, (i * 7919 + k * 104729) % 101]).sort((p, q) => p[1] - q[1]).map(p => p[0]);
  const st = await fetchTifoStandings(comp), rows = ((st.groups || [])[0] || {}).rows || [];
  if (rows.length < 4) return { error: 'لا بيانات' };
  const tn = r => r.team.name_ar || r.team.name;
  if (kind === 1) {
    const pl = await fetchPlayers(comp).catch(() => null), g = pl && pl.lists && pl.lists.goals;
    if (g && g.length >= 4) {
      const PN = (await playerNamesAr(env)).map || {}, nm = r => PN[r.id] || r.name;
      const opts = shuffle(g.slice(0, 4).map(nm), n);
      return { day, q: `من هدّاف ${lname} حتى الآن هذا الموسم؟`, options: opts, answer: opts.indexOf(nm(g[0])), explain: `${nm(g[0])} يتصدر قائمة الهدافين برصيد ${nGoals(g[0].value)}.`, link: 'competition?tifo=' + comp };
    }
  }
  if (kind === 2) {
    const top = rows[0], vals = [top.pts, top.pts - 2, top.pts + 3, top.pts - 4].filter((v, i, a) => v > 0 && a.indexOf(v) === i);
    const opts = shuffle(vals.map(String), n);
    return { day, q: `كم نقطة يملك ${tn(top)} متصدر ${lname} الآن؟`, options: opts, answer: opts.indexOf(String(top.pts)), explain: `${tn(top)} يتصدر برصيد ${nPts(top.pts)} بعد ${top.p} مباراة.`, link: 'competition?tifo=' + comp };
  }
  const opts = shuffle(rows.slice(0, 4).map(tn), n);
  return { day, q: `من يتصدر ترتيب ${lname} الآن؟`, options: opts, answer: opts.indexOf(tn(rows[0])), explain: `${tn(rows[0])} في الصدارة برصيد ${nPts(rows[0].pts)}.`, link: 'competition?tifo=' + comp };
}
async function clubScene(name) {
  const q = n => `SELECT ?img ?vLabel WHERE { SERVICE wikibase:mwapi { bd:serviceParam wikibase:api "EntitySearch"; wikibase:endpoint "www.wikidata.org"; mwapi:search "${esq(n)}"; mwapi:language "en". ?c wikibase:apiOutputItem mwapi:item. } ?c wdt:P31/wdt:P279* wd:Q476028; wdt:P115 ?v. ?v wdt:P18 ?img. SERVICE wikibase:label { bd:serviceParam wikibase:language "ar,en". } } LIMIT 1`;
  let rows = await sparql(q(name)).catch(() => []);
  if (!rows.length) rows = await sparql(q(name.replace(/^(FC|AC|AS|SS|SSC|US|RC|CD|CF|UD|SD|RCD|OGC|VfB|VfL|TSG|1\. ?FC)\s+/i, '').replace(/\s+(FC|CF|AFC|SC)$/i, ''))).catch(() => []);
  if (!rows.length) return { image: null };
  const file = decodeURIComponent(rows[0].img.value.split('/').pop());
  return { image: 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(file) + '?width=900', stadium: rows[0].vLabel ? rows[0].vLabel.value : null, credit: 'Wikimedia Commons' };
}
const DERBIES = [[8633, 8634], [8633, 9906], [8634, 8302], [8650, 8668], [8456, 10260], [9825, 8586], [9825, 8455], [8650, 10260], [8564, 8636], [8636, 9885], [9885, 8564], [8686, 9875], [9823, 9789], [9847, 9831], [2529, 101918], [2529, 101917], [101918, 101917], [10261, 8586]];
async function bigMatches(ctx) {
  const comps = [42, 47, 87, 55, 54, 53, 536], now = Date.now(), out = [];
  const isDerby = (a, b) => DERBIES.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  for (const c of comps) {
    const [fx, st] = await Promise.all([fxCached(c, ctx).catch(() => null), cached('ts', String(c), 1800, () => fetchTifoStandings(c), ctx).catch(() => null)]);
    if (!fx || !fx.matches) continue;
    const rank = {}; ((st && st.groups) || []).forEach(g => (g.rows || []).forEach(r => { rank[r.team.id] = r.rank; }));
    for (const m of fx.matches) {
      const t = Date.parse(m.kickoff_utc); if (!(t > now && t < now + 7 * 864e5) || m.status !== 'scheduled') continue;
      const rh = rank[m.home.id] || 12, ra = rank[m.away.id] || 12, derby = isDerby(m.home.id, m.away.id);
      const score = (c === 42 ? 6 : 0) + (derby ? 14 : 0) + Math.max(0, 14 - rh) + Math.max(0, 14 - ra);
      if (score < 14) continue;
      out.push({ id: m.id, comp: c, kickoff: m.kickoff_utc, derby, round: m.round_ar || '', home: { id: m.home.id, name: m.home.name_ar || m.home.name, logo: m.home.logo, rank: rank[m.home.id] || null },
        away: { id: m.away.id, name: m.away.name_ar || m.away.name, logo: m.away.logo, rank: rank[m.away.id] || null }, score });
    }
  }
  out.sort((a, b) => b.score - a.score);
  return { matches: out.slice(0, 4).sort((a, b) => a.kickoff.localeCompare(b.kickoff)) };
}
const XLEAGUES = { 'por.1': 'الدوري البرتغالي', 'ned.1': 'الدوري الهولندي', 'tur.1': 'الدوري التركي', 'bel.1': 'الدوري البلجيكي', 'sco.1': 'الدوري الاسكتلندي', 'mex.1': 'الدوري المكسيكي', 'gre.1': 'الدوري اليوناني', 'aut.1': 'الدوري النمساوي', 'sui.1': 'الدوري السويسري', 'den.1': 'الدوري الدنماركي' };
const XL_TSDB = { 'por.1': 4344, 'ned.1': 4337, 'tur.1': 4339, 'bel.1': 4338, 'sco.1': 4330, 'mex.1': 4350, 'gre.1': 4336, 'aut.1': 4621, 'sui.1': 4675, 'den.1': 4340 };
async function xLeague(lg, kind, ctx) {
  const base = kind === 'standings' ? `https://site.api.espn.com/apis/v2/sports/soccer/${lg}/standings` : `https://site.api.espn.com/apis/site/v2/sports/soccer/${lg}/scoreboard`;
  const r = await fetch(base, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36', Accept: 'application/json' } }).catch(() => null);
  if (!r || !r.ok) return xLeagueTSDB(lg, kind, ctx);
  const j = await r.json();
  // أسماء عربية: من قاموس تيفو للفرق (بالاسم الإنجليزي) إن وُجد
  const nm = await cached('nm', 'all', 86400, fetchNames, ctx).catch(() => ({ teams: {} })), AR = {};
  for (const t of Object.values(nm.teams || {})) AR[nkey(t[0])] = t[1];
  const ar = n => AR[nkey(n)] || null;
  if (kind === 'standings') {
    const groups = (j.children || [j]).map(g => ({ name: g.name || '', rows: ((g.standings && g.standings.entries) || []).map(e => {
      const st = {}; (e.stats || []).forEach(x => { st[x.name] = x.value; });
      return { rank: st.rank || null, team: { name: e.team.displayName, name_ar: ar(e.team.displayName) || ar(e.team.shortDisplayName), logo: ((e.team.logos || [])[0] && e.team.logos[0].href) || (e.team.id ? `https://a.espncdn.com/i/teamlogos/soccer/500/${e.team.id}.png` : null) },
        p: st.gamesPlayed, w: st.wins, d: st.ties, l: st.losses, gf: st.pointsFor, ga: st.pointsAgainst, gd: st.pointDifferential, pts: st.points, note: e.note ? e.note.description : null, color: e.note ? e.note.color : null };
    }).sort((a, b) => (a.rank || 99) - (b.rank || 99)) }));
    return { league: lg, name: XLEAGUES[lg], season: j.seasons ? '' : (j.children && j.children[0] && j.children[0].standings && j.children[0].standings.seasonDisplayName) || '', groups, credit: 'ESPN' };
  }
  const matches = (j.events || []).map(ev => { const c = ev.competitions[0], H = c.competitors.find(x => x.homeAway === 'home'), A = c.competitors.find(x => x.homeAway === 'away');
    const tm = x => ({ name: x.team.displayName, name_ar: ar(x.team.displayName), logo: x.team.logo, score: x.score });
    return { id: ev.id, date: ev.date, status: ev.status.type.state, detail: ev.status.type.shortDetail, clock: ev.status.displayClock, home: tm(H), away: tm(A) }; });
  return { league: lg, name: XLEAGUES[lg], matches, credit: 'ESPN' };
}
// بديل مجاني ثانٍ (TheSportsDB) إن رفض المصدر الأول
async function xLeagueTSDB(lg, kind, ctx) {
  const id = XL_TSDB[lg]; if (!id) return { error: 'غير مدعوم' };
  const nm = await cached('nm', 'all', 86400, fetchNames, ctx).catch(() => ({ teams: {} })), AR = {};
  for (const t of Object.values(nm.teams || {})) AR[nkey(t[0])] = t[1];
  const ar = n => AR[nkey(n)] || null;
  const y = new Date().getUTCFullYear(), mo = new Date().getUTCMonth() + 1, season = lg === 'mex.1' ? (mo >= 7 ? y + '-' + (y + 1) : (y - 1) + '-' + y) : (mo >= 7 ? y + '-' + (y + 1) : (y - 1) + '-' + y);
  if (kind === 'standings') {
    const r = await fetch(`${TSDB_BASE}/lookuptable.php?l=${id}&s=${season}`); if (!r.ok) return { error: 'المصدر ' + r.status };
    const j = await r.json(), rows = (j.table || []).map(x => ({ rank: +x.intRank, team: { name: x.strTeam, name_ar: ar(x.strTeam), logo: x.strBadge || x.strTeamBadge }, p: +x.intPlayed, w: +x.intWin, d: +x.intDraw, l: +x.intLoss, gf: +x.intGoalsFor, ga: +x.intGoalsAgainst, gd: +x.intGoalDifference, pts: +x.intPoints, note: x.strDescription || null }));
    if (!rows.length) return { error: 'لا ترتيب' };
    return { league: lg, name: XLEAGUES[lg], season, groups: [{ name: '', rows }], credit: 'TheSportsDB' };
  }
  const [pa, nx] = await Promise.all([fetch(`${TSDB_BASE}/eventspastleague.php?id=${id}`).then(r => r.ok ? r.json() : {}).catch(() => ({})), fetch(`${TSDB_BASE}/eventsnextleague.php?id=${id}`).then(r => r.ok ? r.json() : {}).catch(() => ({}))]);
  const ev = (pa.events || []).concat(nx.events || []).map(e => ({ id: e.idEvent, date: (e.strTimestamp || (e.dateEvent + 'T' + (e.strTime || '00:00:00'))).replace(/(\+00:00)?$/, '') + (/Z|\+/.test(e.strTimestamp || '') ? '' : 'Z'), status: e.intHomeScore != null && e.intHomeScore !== '' ? 'post' : 'pre', detail: '', clock: '',
    home: { name: e.strHomeTeam, name_ar: ar(e.strHomeTeam), logo: e.strHomeTeamBadge, score: e.intHomeScore }, away: { name: e.strAwayTeam, name_ar: ar(e.strAwayTeam), logo: e.strAwayTeamBadge, score: e.intAwayScore } }));
  return { league: lg, name: XLEAGUES[lg], matches: ev, credit: 'TheSportsDB' };
}
async function sparql(q) {
  const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), { headers: { ...WD_UA, Accept: 'application/sparql-results+json' } });
  if (!r.ok) throw new Error('Wikidata ' + r.status);
  return (await r.json()).results.bindings;
}
const esq = s => s.replace(/\\/g, '').replace(/"/g, '\\"');
async function buildNamesBatch(KV, b, ctx) {
  const idx = await cached('sx', 'all', 86400, buildSearch, ctx);
  const SIZE = 150, list = (idx.players || []).slice(b * SIZE, (b + 1) * SIZE);
  if (!list.length) return { done: true, batch: b };
  const byName = {};
  for (const p of list) (byName[p[1]] = byName[p[1]] || []).push(p[0]);
  const vals = Object.keys(byName).map(n => `"${esq(n)}"@en`).join(' ');
  const rows = await sparql(`SELECT ?name ?ar ?sl WHERE { VALUES ?name { ${vals} } ?p rdfs:label ?name; wdt:P106 wd:Q937857; wikibase:sitelinks ?sl; rdfs:label ?ar. FILTER(LANG(?ar) = "ar") }`);
  const best = {};
  for (const r of rows) { const n = r.name.value, sl = +r.sl.value; if (!best[n] || sl > best[n].sl) best[n] = { ar: r.ar.value, sl }; }
  const cur = JSON.parse((await KV.get('pn:wd')) || '{}'); let added = 0;
  for (const n of Object.keys(best)) if (/[\u0600-\u06FF]/.test(best[n].ar) && best[n].sl >= 3) for (const id of byName[n]) { if (!cur[id]) added++; cur[id] = best[n].ar.replace(/\s*\(.*\)$/, '').replace(/_/g, ' '); }
  await KV.put('pn:wd', JSON.stringify(cur));
  return { batch: b, players: list.length, found: Object.keys(best).length, added, total: Object.keys(cur).length, more: (b + 1) * SIZE < idx.players.length };
}
async function wdLabel(kind, name) {
  let r = await wdLabel1(kind, name);
  if (!r.ar && /^the\s+/i.test(name)) r = { ...(await wdLabel1(kind, name.replace(/^the\s+/i, ''))), name };
  return r;
}
async function wdLabel1(kind, name) {
  const cls = kind === 'venue' ? 'wd:Q483110' : kind === 'club' ? 'wd:Q476028' : 'wd:Q628099';   // ملعب كرة قدم / مدرب كرة قدم
  const prop = kind === 'venue' || kind === 'club' ? 'wdt:P31/wdt:P279*' : 'wdt:P106';
  const rows = await sparql(`SELECT ?ar ?sl WHERE { ?p rdfs:label "${esq(name)}"@en; ${prop} ${cls}; wikibase:sitelinks ?sl; rdfs:label ?ar. FILTER(LANG(?ar) = "ar") } ORDER BY DESC(?sl) LIMIT 1`).catch(() => []);
  let ar = rows[0] && rows[0].ar.value;
  // أسماء بديلة/قديمة (مثل Estadio Municipal de Anoeta) عبر الأسماء المستعارة ثم البحث في ويكي بيانات
  if (!ar) {
    const r2 = await sparql(`SELECT ?ar ?sl WHERE { ?p skos:altLabel "${esq(name)}"@en; ${prop} ${cls}; wikibase:sitelinks ?sl; rdfs:label ?ar. FILTER(LANG(?ar) = "ar") } ORDER BY DESC(?sl) LIMIT 1`).catch(() => []);
    ar = r2[0] && r2[0].ar.value;
  }
  if (!ar && kind !== 'coach') {
    const ids = (await wdFindIds(name, 'en').catch(() => [])).slice(0, 6);
    if (ids.length) {
      const r3 = await sparql(`SELECT ?p ?ar WHERE { VALUES ?p { ${ids.map(i => 'wd:' + i).join(' ')} } ?p ${prop} ${cls}; rdfs:label ?ar. FILTER(LANG(?ar) = "ar") }`).catch(() => []);
      const hit = ids.map(i => r3.find(x => x.p.value.endsWith('/' + i))).find(Boolean);
      ar = hit && hit.ar.value;
    }
  }
  return { name, ar: ar && /[\u0600-\u06FF]/.test(ar) ? ar.replace(/\s*\(.*\)$/, '') : null };
}
// خريطة أخبار جوجل: المقالات والتقارير المنشورة خلال آخر يومين فقط (حسب متطلبات Google News)
async function newsSitemap(env) {
  const cut = Date.now() - 48 * 3600e3, X = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
  const item = (loc, title, at) => `<url><loc>${X(loc)}</loc><news:news><news:publication><news:name>AZ SPORT</news:name><news:language>ar</news:language></news:publication><news:publication_date>${X(at)}</news:publication_date><news:title>${X(title)}</news:title></news:news></url>`;
  let x = '';
  if (env.ARTICLES) {
    const idx = JSON.parse((await env.ARTICLES.get('index')) || '[]').filter(a => a.at && Date.parse(a.at) >= cut && !RETRACTED.includes(a.id));
    x += idx.slice(0, 1000).map(a => item('https://azsport.net/news?az=' + encodeURIComponent(a.id), a.title, a.at)).join('');
    const rps = JSON.parse((await env.ARTICLES.get('rp:index')) || '[]').filter(r => r.status === 'published' && r.at && Date.parse(r.at) >= cut);
    x += rps.slice(0, 200).map(r => item('https://azsport.net/reports/' + encodeURIComponent(r.slug), r.title, r.at)).join('');
  }
  return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">' + x + '</urlset>', { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=600' } });
}
// IndexNow: إشعار محركات البحث المشاركة (Bing وYandex وغيرها) عند نشر رابط جديد. المفتاح عام بطبيعته ومنشور في ملف بالجذر.
const INDEXNOW_KEY = '61e872fe1a8ff69caf478269825044d5';
async function indexNow(urls) {
  if (!urls || !urls.length) return;
  await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: 'azsport.net', key: INDEXNOW_KEY, keyLocation: 'https://azsport.net/' + INDEXNOW_KEY + '.txt', urlList: urls.slice(0, 100) }) }).catch(() => null);
}
// (س) عنوان جوجل لتقارير المباريات بصيغة البحث الفعلية «<المضيف> ضد <الضيف>» (Search Console 8 ديسمبر: «آرسنال ضد مان سيتي» 1,160 ظهوراً و0 نقرات والعنوان كان «أرسنال ومانشستر سيتي: …»)
function rpSeoTitle(r) {
  const d = r.data || {}, H = d.home && d.home.name, A = d.away && d.away.name, sc = r.final && r.final.score, comp = d.compName ? ' — ' + d.compName : '';
  if (r.kind === 'match' && H && A) {
    if (r.phase === 'final' && sc && sc.home != null) return `${H} ضد ${A} ${sc.home}-${sc.away}: تقرير المباراة${comp} | AZ SPORT`;
    return `${H} ضد ${A}: موعد المباراة والمعاينة${comp} | AZ SPORT`;
  }
  return (r.seoTitle || r.title) + ' — تقارير AZ SPORT';
}

async function sitemap(env) {
  const U = (loc, pr, ch) => `<url><loc>https://azsport.net/${loc}</loc><changefreq>${ch}</changefreq><priority>${pr}</priority></url>`;
  const pages = [['', '1.0', 'hourly'], ['live.html', '0.9', 'always'], ['news.html', '0.9', 'hourly'], ['competitions.html', '0.8', 'daily'], ['players.html', '0.7', 'daily'], ['arabs.html', '0.7', 'daily'],
    ['transfers.html', '0.7', 'daily'], ['nations.html', '0.6', 'weekly'], ['about.html', '0.5', 'monthly'], ['newsroom.html', '0.5', 'monthly'], ['editorial-policy.html', '0.4', 'monthly'], ['corrections.html', '0.4', 'monthly'], ['sources.html', '0.4', 'monthly'], ['privacy.html', '0.3', 'yearly'], ['terms.html', '0.3', 'yearly'], ['contact.html', '0.5', 'monthly'], ['compare.html', '0.5', 'weekly'], ['referees.html', '0.5', 'weekly'], ['stadiums.html', '0.5', 'weekly'], ['history.html', '0.5', 'daily'], ['predictions.html', '0.5', 'daily'], ['fans.html', '0.6', 'daily'], ['videos.html', '0.5', 'daily'], ['memory.html', '0.6', 'weekly'], ['memory-2.html', '0.7', 'weekly'], ['otd.html', '0.7', 'daily']];
  const comps = [47, 87, 55, 54, 53, 42, 73, 536, 519, 538, 535, 530, 544, 516, 524, 529, 526, 525, 77, 10242];
  let x = pages.map(p => U(p[0], p[1], p[2])).join('') + comps.map(c => U('competition?tifo=' + c, '0.8', 'daily')).join('');
  if (env.ARTICLES) {
    const idx = JSON.parse((await env.ARTICLES.get('index')) || '[]');
    x += idx.slice(0, 300).map(a => `<url><loc>https://azsport.net/news?az=${encodeURIComponent(a.id)}</loc><lastmod>${(a.at || '').slice(0, 10)}</lastmod><priority>0.7</priority></url>`).join('');
    const rps = JSON.parse((await env.ARTICLES.get('rp:index')) || '[]').filter(r => r.status === 'published');
    x += U('reports', '0.9', 'hourly') + U('reports/stars', '0.9', 'daily') + rps.slice(0, 400).map(r => `<url><loc>https://azsport.net/reports/${encodeURIComponent(r.slug)}</loc><lastmod>${(r.updated || r.at || '').slice(0, 10)}</lastmod><priority>0.8</priority></url>`).join('');
  }
  try {   // (س) كل البطولات والأندية: صفحة لكل منها (بحث «أخبار <النادي>» و«نتائج <البطولة>»)
    const ctx0 = { waitUntil: () => {} }, M = await seoComps(env, ctx0), T = await seoNames(env, ctx0), top = new Set(Object.keys(M.team || {}));
    x += (M.comp || []).filter(c => !comps.includes(c[0])).map(c => U('competition?tifo=' + c[0], '0.6', 'daily')).join('');
    x += Object.keys(T).sort((a, b) => (top.has(b) ? 1 : 0) - (top.has(a) ? 1 : 0)).slice(0, 30000).map(id => U('team?tid=' + id, top.has(id) ? '0.7' : '0.5', 'daily')).join('');
  } catch (e) {}
  try {   // (س) صفحات النتائج اليومية وأرشيف آخر 30 يوماً، وملفات اللاعبين
    const t0 = today();
    x += U('results', '0.9', 'always') + U('results/yesterday', '0.8', 'daily') + U('results/tomorrow', '0.8', 'hourly');
    for (let i = 2; i <= 30; i++) x += U('results/' + shift(t0, -i), '0.4', 'monthly');
    const PNm = (await playerNamesAr(env)).map || {};
    x += Object.keys(PNm).filter(k => /^\d+$/.test(k)).slice(0, 20000).map(id => U('player?id=' + id, '0.6', 'weekly')).join('');
  } catch (e) {}
  x += await encSitemap(env);
  return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + x.replace(/&/g, '&amp;') + '</urlset>', { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
async function wdSearch(q) {
  const lang = /[\u0600-\u06FF]/.test(q) ? 'ar' : 'en';
  const ents = (await wdEntities(await wdFindIds(q, lang))).filter(isFootballer).slice(0, 6);
  const L = {}, out = [];
  for (const e of ents) out.push(await wdProfile(e, L));
  // الأشهر أولاً: من له اسم عربي وصورة ونادٍ
  const score = x => (x.name_ar ? 2 : 0) + (x.image ? 2 : 0) + (x.club_ar ? 1 : 0);
  return { players: out.filter(x => x.name_ar || x.image).sort((a, b) => score(b) - score(a)) };
}

/* ---------- ملف النادي للأندية غير المغطاة عند تيفو (API-Football، محفوظ طويلاً) ---------- */
async function afTeam(name, env, ctx) {
  const cache = caches.default, failKey = new Request('https://az-sports-cache/af-fail');
  const get = async (tag, key, ttl, path) => cached(tag, key, ttl, async () => {
    if (await cache.match(failKey)) return { error: 'API-Football متوقف مؤقتاً' };
    const r = await afFetch(AF_BASE + path, { headers: { 'x-apisports-key': env.API_FOOTBALL_KEY } });
    const j = r.ok ? await r.json() : null;
    const errs = j && j.errors && (Array.isArray(j.errors) ? j.errors.length : Object.keys(j.errors).length);
    if (!r.ok || errs) { const e = 'API-Football ' + (r.ok ? JSON.stringify(j.errors).slice(0, 120) : r.status); ctx.waitUntil(cache.put(failKey, new Response(e, { headers: { 'Cache-Control': 'public, max-age=' + afFailTtl(e) } }))); return { error: e }; }
    return { r: j.response };
  }, ctx);
  const s = await get('afs', encodeURIComponent(name.toLowerCase()), 2592000, `/teams?search=${encodeURIComponent(name)}`);
  if (s.error) return json(s, 502);
  const team = (s.r || [])[0];
  if (!team) return json({ error: 'الفريق غير موجود' }, 404);
  const id = team.team.id;
  const [sq, nx, ls] = await Promise.all([
    get('afq', id, 604800, `/players/squads?team=${id}`),
    get('afn', id, 21600, `/fixtures?team=${id}&next=6&timezone=${encodeURIComponent(TZ)}`),
    get('afl', id, 21600, `/fixtures?team=${id}&last=8&timezone=${encodeURIComponent(TZ)}`)
  ]);
  const fx = f => ({ id: 'af' + f.fixture.id, kickoff: new Date(f.fixture.timestamp * 1000).toISOString(), status: AF_STATUS[f.fixture.status?.short] || 'SCHEDULED',
    comp: f.league.name, score: { home: f.goals.home, away: f.goals.away }, home: { id: f.teams.home.id, name: f.teams.home.name, logo: f.teams.home.logo }, away: { id: f.teams.away.id, name: f.teams.away.name, logo: f.teams.away.logo } });
  return json({
    id, name: team.team.name, logo: team.team.logo, country: team.team.country, founded: team.team.founded,
    venue: team.venue ? { name: team.venue.name, city: team.venue.city, capacity: team.venue.capacity } : null,
    squad: ((sq.r || [])[0]?.players || []).map(p => ({ name: p.name, age: p.age, number: p.number, position: p.position })),
    next: (nx.r || []).map(fx), past: (ls.r || []).map(fx), source: 'API-Football'
  }, 200, 1800);
}

/* ---------- فهرس البحث ---------- */
async function buildSearch() {
  const [teams, idx] = await Promise.all([tifo('teams.json'), tifo('index.json')]);
  const t = Object.entries(teams.teams || {}).filter(([, x]) => x.name && x.name !== 'TBC').map(([id, x]) => [+id, x.name, x.name_ar || '']);
  const c = (idx.competitions || []).map(x => [x.id, x.name_en || '', x.name_ar || '']);
  const lists = await Promise.all(LEAGUES.concat([42, 73])
    .map(id => tifo(`comp/${id}/players.json`).catch(() => null)));
  const seen = new Set(), p = [];
  for (const l of lists) if (l && l.players) for (const [id, x] of Object.entries(l.players)) if (!seen.has(id)) { seen.add(id); p.push([+id, x.name, x.team]); }
  return { teams: t, comps: c, players: p, credit: 'tifo.elyoxe.com' };
}

/* ---------- غرفة الأخبار: مقالات AZ SPORT ---------- */
async function newsroom(request, url, env, ctx) {
  if (!env.ARTICLES) return json({ error: 'مخزن الأخبار غير مربوط بعد', articles: [] }, url.pathname === '/articles' ? 200 : 503);
  const KV = env.ARTICLES;
  if (request.method === 'GET' && url.pathname === '/articles') {
    let list = JSON.parse((await KV.get('index')) || '[]');
    // ?tag=team:8634 أو player:123 أو comp:47 أو cat:انتقالات — لعرض أخبار كل صفحة
    const tag = url.searchParams.get('tag');
    if (tag) {
      const [k, v] = tag.split(':');
      list = list.filter(a => k === 'cat' ? a.category === v : (a.tags || []).some(t => (t.kind === k || (k === 'team' && t.kind === 'national')) && String(t.id) === v));
    }
    // القاعدة: الواجهة والأخبار العامة للدوريات الكبرى والعالمية؛ أخبار غرف الدوريات العربية في قسمها فقط (?region=all أو اسم الغرفة)
    const rg = url.searchParams.get('region');
    if (rg) list = list.filter(a => a.region && (rg === 'all' || a.region === rg));
    else if (!tag) list = list.filter(a => !a.region);
    const out = await Promise.all(list.slice(0, tag ? 40 : 60).map(a => plArArticle(env, a.card ? { ...a, card: cardSrcAr(a.card) } : a)));
    return json({ articles: out }, 200, 60);
  }
  if (request.method === 'GET' && url.pathname === '/articles-classify') {
    if (await KV.get('cls:done:v4')) return json({ skipped: true });
    await KV.put('cls:done:v4', '1', { expirationTtl: 2592000 });
    const idx = JSON.parse((await KV.get('index')) || '[]'); let n = 0;
    const nl = await tifo('news/latest.json').catch(() => ({ stories: [] })), stories = {}; (nl.stories || []).forEach(x => { stories[x.id] = x; });
    for (const it of idx) {
      const a = JSON.parse((await KV.get('a:' + it.id)) || 'null'); if (!a) continue;
      if (a.card && a.card.match && !(a.tags || []).some(t => t.kind === 'comp')) { const mm = await tifo('match/' + a.card.match + '.json').catch(() => null); if (mm && mm.comp) a.tags = (a.tags || []).concat([{ kind: 'comp', id: mm.comp, name: mm.comp_name_ar || '' }]); }
      const st = stories[String(a.id).slice(1)];
      // أعد البناء من الوسوم الأصلية فقط (فرق المباراة/كيانات المصدر) لإزالة أي ربط خاطئ سابق
      if (a.card && a.card.home) a.tags = [{ kind: 'team', id: a.card.home.id, name: a.card.home.name }, { kind: 'team', id: a.card.away.id, name: a.card.away.name }].concat((a.tags || []).filter(t => t.kind === 'comp').slice(0, 1));
      else if (st) a.tags = (st.entities || []).filter(e => e.kind === 'team' || e.kind === 'player').map(e => ({ kind: e.kind, id: e.id, name: e.name }));
      a.tags = await enrichTags(a.tags, [a.title, a.summary, a.body, a.card && a.card.comp].join(' '), st ? st.sources.map(x => x.title || '') : null, env);
      it.tags = a.tags; await KV.put('a:' + a.id, JSON.stringify(a)); n++;
    }
    await KV.put('index', JSON.stringify(idx));
    return json({ classified: n });
  }
  if (request.method === 'GET' && url.pathname === '/editor') {
    return json({ current: JSON.parse((await KV.get('ed:notes')) || 'null'), log: JSON.parse((await KV.get('ed:log')) || '[]').slice(0, 10) }, 200, 60);
  }
  if (request.method === 'GET' && url.pathname === '/article') {
    const a = await KV.get('a:' + (url.searchParams.get('id') || ''));
    if (!a) return json({ error: 'غير موجود' }, 404);
    let o = JSON.parse(a); if (o.desk) o.deskInfo = deskInfo(await desksCfg(KV), o.desk);
    o = await plArArticle(env, o);   // أسماء اللاعبين اللاتينية في الخبر ← القاموس المعرّب
    if (o.card) o.card = cardSrcAr(o.card);  // أسماء المصادر بالعربية في البطاقة
    return json(o, 200, 60);
  }
  if (request.method === 'GET' && url.pathname === '/autopilot-status') {
    const day = new Date().toISOString().slice(0, 10);
    return json({ last: JSON.parse((await KV.get('auto:last')) || 'null'), today: +((await KV.get('auto:' + day)) || 0), aiUsedToday: +((await KV.get('ai:' + day)) || 0), aiBound: !!env.AI }, 200);
  }
  // إطلاق أول دفعة: حتى 3 أخبار، خبر واحد في كل طلب (لا يعمل بعد وجود 3 أخبار)
  if (request.method === 'GET' && url.pathname === '/autopilot-kick' && url.searchParams.get('mix') === '1') {
    // دفعة أخبار متنوعة: خبر واحد لكل طلب، 6 كحد أقصى يومياً، ضمن حصة الذكاء الاصطناعي
    const dk = 'mixk:' + new Date().toISOString().slice(0, 10), n = +((await KV.get(dk)) || 0);
    if (n >= 6) return json({ skipped: 'الحد اليومي للدفعة' });
    if (!(await dbLock(env, 'kick', 90))) return json({ skipped: 'جارٍ التشغيل' });
    await KV.put(dk, String(n + 1), { expirationTtl: 172800 });
    const r = await runAutopilot(env, ctx, true, 1, { mode: 'news' });
    await dbUnlock(env, 'kick');
    return json(r);
  }
  if (request.method === 'GET' && url.pathname === '/autopilot-kick') {
    const idx = JSON.parse((await KV.get('index')) || '[]');
    if (idx.length >= 3) return json({ skipped: 'الإطلاق الأول اكتمل', count: idx.length }, 200);
    if (!(await dbLock(env, 'kick', 90))) return json({ skipped: 'جارٍ التشغيل، أعد الفحص بعد دقيقة' }, 200);
    const r = await runAutopilot(env, ctx, true, 1);
    await dbUnlock(env, 'kick');
    return json(r);
  }
  if (request.method === 'GET' && url.pathname === '/img') {
    const v = await KV.get('i:' + (url.searchParams.get('id') || ''), { type: 'arrayBuffer' });
    const meta = await KV.get('im:' + (url.searchParams.get('id') || ''));
    return v ? cors(new Response(v, { headers: { 'Content-Type': meta || 'image/jpeg', 'Cache-Control': 'public, max-age=31536000' } })) : json({ error: 'غير موجود' }, 404);
  }
  // الإدارة: كلمة السر في ترويسة X-Admin
  if (!env.ADMIN_PASSWORD || request.headers.get('X-Admin') !== env.ADMIN_PASSWORD) return json({ error: 'غير مصرّح' }, 401);
  if (request.method === 'POST' && url.pathname.startsWith('/admin/rp/')) return reportsAdmin(request, url, env, ctx);
  if (request.method === 'POST' && url.pathname.startsWith('/admin/enc/')) return encAdmin(request, url, env);
  if (request.method === 'POST' && url.pathname === '/admin/stats') return statsAdmin(env, await request.json().catch(() => ({})));
  if (request.method === 'POST' && url.pathname === '/admin/desks') {
    const b = await request.json().catch(() => ({})), o = JSON.parse((await KV.get('desks:cfg')) || '{}');
    if (b.save && typeof b.save === 'object') for (const d of DESKS_DEF) { const v = b.save[d.id]; if (!v) continue; o[d.id] = { name: String(v.name || d.name).replace(/<[^>]*>/g, '').slice(0, 60), title: String(v.title || d.title).replace(/<[^>]*>/g, '').slice(0, 60), scope: String(v.scope || d.scope).replace(/<[^>]*>/g, '').slice(0, 200), active: v.active !== false }; }
    if (b.save) await KV.put('desks:cfg', JSON.stringify(o));
    return json({ desks: await desksCfg(KV) });
  }
  if (request.method === 'POST' && url.pathname === '/admin/desk-set') {
    const b = await request.json().catch(() => ({}));
    if (!DESKS_DEF.some(d => d.id === b.desk)) return json({ error: 'قسم غير معروف' }, 400);
    if (b.type === 'report') {
      const r = JSON.parse((await KV.get('rp:' + String(b.id || ''))) || 'null'); if (!r) return json({ error: 'غير موجود' }, 404);
      r.desk = b.desk; r.history = (r.history || []).concat([{ at: new Date().toISOString(), what: 'تغيير القسم المسؤول' }]); r.manual = true; await rpSave(KV, r); return json({ ok: true });
    }
    const a = JSON.parse((await KV.get('a:' + String(b.id || ''))) || 'null'); if (!a) return json({ error: 'غير موجود' }, 404);
    a.desk = b.desk; await KV.put('a:' + a.id, JSON.stringify(a));
    const idx = JSON.parse((await KV.get('index')) || '[]'); const it = idx.find(x => x.id === a.id); if (it) { it.desk = b.desk; await KV.put('index', JSON.stringify(idx)); }
    return json({ ok: true });
  }
  if (request.method === 'POST' && url.pathname === '/admin/check') return json({ ok: true, ai: !!env.AI });
  if (request.method === 'POST' && url.pathname === '/admin/ai') return aiWrite(request, env, KV);
  if (request.method === 'POST' && url.pathname === '/admin/autopilot') return json(await runAutopilot(env, null, true));
  if (request.method === 'POST' && url.pathname === '/admin/article') {
    const b = await request.json();
    if (!b.title || !b.body) return json({ error: 'العنوان والنص مطلوبان' }, 400);
    const id = b.id || (Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
    let image = b.image || null;
    if (b.imageData) {
      const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(b.imageData);
      if (!m) return json({ error: 'صيغة الصورة غير مدعومة' }, 400);
      const bin = Uint8Array.from(atob(m[2]), ch => ch.charCodeAt(0));
      if (bin.length > 3e6) return json({ error: 'الصورة أكبر من 3 ميغابايت' }, 400);
      await KV.put('i:' + id, bin); await KV.put('im:' + id, m[1]);
      image = url.origin + '/img?id=' + id;
    }
    const a = { id, title: String(b.title).slice(0, 200), summary: String(b.summary || '').slice(0, 400), body: String(b.body).slice(0, 30000), image,
      imageCredit: String(b.imageCredit || '').slice(0, 120), category: String(b.category || 'أخبار').slice(0, 30), author: String(b.author || 'فريق تحرير AZ SPORT').slice(0, 60),
      sources: Array.isArray(b.sources) ? b.sources.slice(0, 5).map(x => String(x).slice(0, 300)) : [], tags: Array.isArray(b.tags) ? b.tags.slice(0, 8) : [],
      at: b.at || new Date().toISOString(), updated: new Date().toISOString() };
    await KV.put('a:' + id, JSON.stringify(a));
    const list = JSON.parse((await KV.get('index')) || '[]').filter(x => x.id !== id);
    list.unshift({ id, title: a.title, summary: a.summary, image: a.image, category: a.category, author: a.author, at: a.at, tags: a.tags });
    await KV.put('index', JSON.stringify(list.slice(0, 500)));
    return json({ ok: true, id });
  }
  if (request.method === 'POST' && url.pathname === '/admin/delete') {
    const { id } = await request.json();
    await KV.delete('a:' + id); await KV.delete('i:' + id); await KV.delete('im:' + id);
    const list = JSON.parse((await KV.get('index')) || '[]').filter(x => x.id !== id);
    await KV.put('index', JSON.stringify(list));
    return json({ ok: true });
  }
  return json({ error: 'غير موجود' }, 404);
}

/* ---------- مساعد الكتابة (Workers AI المجاني) ----------
   يكتب فقط من الوقائع التي يرسلها المحرر أو من أرقام المباراة، ولا يقرأ مواقع أخرى.
   سقف يومي حتى نبقى داخل الحصة المجانية (10,000 Neuron يومياً) = تكلفة صفر. */
const AI_MODELS = ['@cf/google/gemma-4-26b-a4b-it', '@cf/zai-org/glm-4.7-flash'];
const AI_DAILY_CAP = 30;
async function aiWrite(request, env, KV) {
  if (!env.AI) return json({ error: 'مساعد الكتابة غير مفعّل بعد' }, 503);
  const b = await request.json();
  const facts = String(b.facts || '').slice(0, 6000).trim();
  if (facts.length < 20) return json({ error: 'اكتب الوقائع أولاً' }, 400);
  const r = await generate(env, KV, facts, b.kind);
  return r.error ? json(r, r.status || 502) : json(r);
}
// قراءة رد النموذج بمرونة: كائن جاهز، أو JSON داخل نص، أو نص عادي (السطر الأول عنوان)
function rawAI(r) {
  if (!r) return '';
  const c = r.response ?? r.result?.response ?? r.choices?.[0]?.message?.content ?? r.output_text ?? '';
  return typeof c === 'string' ? c : JSON.stringify(c);
}
function extractFields(t) {
  // يقرأ الحقول حتى لو كان الرد مقطوعاً (بلا قوس إغلاق)
  const f = k => { const x = new RegExp('"' + k + '"\\s*:\\s*"([\\s\\S]*?)(?:"\\s*,\\s*"(?:title|summary|body)"|"\\s*\\}|$)').exec(t); return x ? x[1].replace(/\\[tr]/g, '').replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/"\s*$/, '').trim() : ''; };
  const o = { title: f('title'), summary: f('summary'), body: f('body') };
  return o.title && o.body && o.body.length > 80 ? o : null;
}
function parseAI(r) {
  const c = r && (r.response ?? r.result?.response ?? r.choices?.[0]?.message?.content);
  if (c && typeof c === 'object' && c.body) return c;
  let t = rawAI(r).replace(/<think>[\s\S]*?<\/think>/g, '').replace(/```(?:json)?/g, '').trim();
  const m = /\{[\s\S]*\}/.exec(t);
  if (m) {
    try { return JSON.parse(m[0]); } catch (e) {}
    try { return JSON.parse(m[0].replace(/\n/g, '\\n')); } catch (e) {}
  }
  if (/"title"\s*:/.test(t)) return extractFields(t);
  const lines = t.split('\n').map(x => x.replace(/^[#*\s]+|[*\s]+$/g, '')).filter(x => x && !/^[{}\[\]",:]+$/.test(x));
  // الملخص أول سطر حقيقي بعد العنوان لا عنوان فرعي قصير (مثل «## التفاصيل» الذي ظهر ملخصاً لخبر 19 ديسمبر)
  const si = lines.findIndex((x, i) => i > 0 && x.length >= 40);
  if (si > 0 && lines.length > si + 1 && t.length > 300) return { title: lines[0].slice(0, 160), summary: lines[si].slice(0, 300), body: lines.slice(si + 1).join('\n\n') };
  if (lines.length >= 3 && t.length > 300) return { title: lines[0].slice(0, 160), summary: lines[1].slice(0, 300), body: lines.slice(2).join('\n\n') };
  return null;
}
// رتبة الترتيب بالكلمات («المركز الثاني» لا «المركز 2» الذي كان النموذج ينقله حرفياً إلى الأخبار)
const RANK_AR = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر', 'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر', 'السادس عشر', 'السابع عشر', 'الثامن عشر', 'التاسع عشر', 'العشرين'];
const rankAr = n => RANK_AR[+n] || String(n);
// إصلاح أي خبر خرج عنوانه تالفاً من رد مقطوع
async function repairArticles(KV) {
  const idx = JSON.parse((await KV.get('index')) || '[]'); let fixed = 0;
  for (const it of idx.filter(x => !x.title || x.title.length < 4 || /^[{"]/.test(x.title)).slice(0, 5)) {
    const a = JSON.parse((await KV.get('a:' + it.id)) || 'null'); if (!a) continue;
    const o = extractFields('{"title": "' + [a.title, a.summary, a.body].join('\n').replace(/^\{\s*/, '').replace(/^"title"\s*:\s*"/, ''));
    const raw = [a.title, a.summary, a.body].join('\n');
    const p = extractFields(raw) || o;
    if (!p) continue;
    a.title = p.title.slice(0, 200); a.summary = (p.summary || '').slice(0, 400); a.body = p.body.replace(/\s*AZ ?SPORT.*azsport\.net\s*$/i, '').trim() + '\n\nAZ SPORT — azsport.net';
    await KV.put('a:' + a.id, JSON.stringify(a)); it.title = a.title; it.summary = a.summary; fixed++;
  }
  // عناوين منشورة تبدأ بعلامات تنسيق (مثل «## إصابات…»)
  for (const it of idx.filter(x => /^[#*]/.test(x.title || '')).slice(0, 10)) {
    const a = JSON.parse((await KV.get('a:' + it.id)) || 'null'); if (!a) continue;
    a.title = String(a.title || '').replace(/^[#\s*]+/, '').trim(); if (!a.title) continue;
    await KV.put('a:' + it.id, JSON.stringify(a)); it.title = a.title; fixed++;
  }
  // تصحيحات تحريرية محددة لتقارير آلية منشورة (تعديل لا حذف) — تُطبّق مرة واحدة: لا تكتب إلا إن تغيّر النص فعلاً
  // تصحيح ثانٍ لخبر له مدخل سابق يوضع في ART_FIXES_MORE (مفتاح مكرر داخل ART_FIXES يُسقط أحد المدخلين بصمت) ويُطبَّق بعد الأول بالترتيب
  const fixList = new Map(Object.entries(ART_FIXES).map(([id, f]) => [id, [f]]));
  for (const [id, f] of ART_FIXES_MORE) fixList.set(id, (fixList.get(id) || []).concat([f]));
  for (const [id, fs] of fixList) {
    const a = JSON.parse((await KV.get('a:' + id)) || 'null'); if (!a) continue;
    const before = JSON.stringify([a.title, a.summary, a.body, a.card, a.tags, a.region || null]);
    for (const f of fs) {
    if (f.title) a.title = f.title;
    for (const [o, n] of f.rep || []) { a.title = a.title.split(o).join(n); a.summary = (a.summary || '').split(o).join(n); a.body = (a.body || '').split(o).join(n); }
    // card: دمج حقول البطاقة (مثل player: null لإزالة لاعب نُسب خطأً)، untag: إزالة وسوم بمعرّفها
    if (f.card && a.card) a.card = Object.assign({}, a.card, f.card);
    if (f.untag && a.tags) a.tags = a.tags.filter(t => !f.untag.includes(t.id));
    // region: نقل الخبر إلى قسم دوري عربي آخر، أو null لإخراجه من أقسام الدوريات العربية
    if ('region' in f) { if (f.region) a.region = f.region; else delete a.region; }
    }
    if (JSON.stringify([a.title, a.summary, a.body, a.card, a.tags, a.region || null]) === before) continue;
    a.updated = new Date().toISOString();
    a.history = (a.history || []).concat([{ at: a.updated, what: 'تصحيح تحريري' }]);
    await KV.put('a:' + id, JSON.stringify(a));
    const it = idx.find(x => x.id === id); if (it) { it.title = a.title; it.summary = a.summary; it.card = a.card; it.tags = a.tags; it.region = a.region || null; }
    fixed++;
  }
  if (fixed) await KV.put('index', JSON.stringify(idx));
  return fixed;
}
const ART_FIXES_MORE = [
  // مباراة أتلتيك بلباو وريال مدريد (af1570474) تبدأ 15:15 غرينتش = 07:15 م بتوقيت الإمارات لا السابعة والنصف
  ['nd49f374a16fdec', { rep: [['في تمام الساعة السابعة والنصف مساءً بتوقيت الإمارات', 'في تمام الساعة 07:15 م بتوقيت الإمارات']] }],
  // «العين الإخبارية» مصدر صحفي لا نادي العين — إزالة الوسم الخاطئ
  ['nddf22eace8d0e3', { untag: [102117] }],
  // خبر الأهلي: «تراجع الأهلي» و«يتصدره بيراميدز ومودرن سبورت» و«العودة لصدارة الترتيب» غير موجودة في المصدر ولا في البيانات
  ['nb243723b4ce523', { title: 'عرض خليجي لأحد نجوم الأهلي وقطر تسعى لاستضافة السوبر المصري (الميدان)', rep: [['في ظل تراجع الأهلي في ترتيب الدوري المصري الممتاز حيث يتصدره بيراميدز ومودرن سبورت، في حين يحتل الأهلي المركز الثالث برصيد 20 نقطة', 'في وقت يحتل فيه الأهلي المركز الثالث في الدوري المصري الممتاز برصيد 20 نقطة'], ['ليواصل سعيه لرفع رصيده والعودة لصدارة الترتيب.', 'ليواصل سعيه لرفع رصيده.']] }],
  // إنتر ميامي أنهى الموسم المنتظم ثانياً (60 نقطة) لا متصدراً — كما في الخبر n4a74d4ca603f6f
  ['nf7a859d496f165', { rep: [['تتصدر فيه إنتر ميامي الترتيب برصيد 60 نقطة', 'تحتل فيه إنتر ميامي المركز الثاني برصيد 60 نقطة']] }],
  // المصدران لا يذكران أن مواجهة الدرعية في الدوري (رصيد الهلال بقي 12 مباراة بعدها)، و«المركز 1» و«تعادل 0»
  ['n9a90c991653896', { rep: [['بعد مواجهة الدرعية في الدوري السعودي.', 'بعد مواجهة الدرعية.'], ['يحتل المركز 1 برصيد 33 نقطة بعد 12 مباراة (فاز 11 وتعادل 0 وخسر 1)', 'يحتل المركز الأول برصيد 33 نقطة بعد 12 مباراة (11 فوزاً وخسارة واحدة)']] }],
  // نُقلت من ART_FIXES (20 ديسمبر): مفاتيح مكررة هناك كانت تُسقط التصحيحات الأحدث بصمت — تُطبَّق بعد المدخل الأقدم بالترتيب
  ['nd4fe1f5cd1b4d3', { title: 'فيديريكو فالفيردي وتمديد عقده مع ريال مدريد حتى 2031 (شبكة تواصل)', rep: [['يُعتبر تمديد عقد قائد الفريق فيدريكو فالفيردي حتى عام 2031 قراراً مرشحاً ليكون محوراً في صفقات الصيف القادمة، إلا أن', 'تتحدث تقارير عن تمديد عقد قائد الفريق فيدريكو فالفيردي حتى عام 2031، إلا أن'], ['تتصدر الأخبار تسريبات تتعلق بتمديد عقد أحد رواد الفريق.', 'تتصدر الأخبار تسريبات تتعلق بتمديد عقد قائده فيدريكو فالفيردي.']] }],
  ['n88c5f11af9a20c', { title: 'بايرن ميونخ وغياباته قبل مواجهة بادربورن في ميونخ (شبكة تواصل)', rep: [['غيابات في صفوف بايرن تضع الفريق أمام تحدٍ كبير خلال مواجهته ضد بادربورن.', 'غيابات في صفوف بايرن وضعت الفريق أمام تحدٍ كبير قبل مواجهته ضد بادربورن في الجولة 12 من الدوري الألماني.'], ['يواجه بايرن اختباراً صعباً في مدينة ميونخ، حيث تبرز الغيابات', 'واجه بايرن اختباراً صعباً في مدينة ميونخ، حيث برزت الغيابات'], ['## ماذا بعد؟', '## النتيجة'], ['تتجه الأنظار نحو كيفية إدارة بايرن لصفوفه في ظل هذه الظروف قبل المواجهة المرتقبة.', 'وأُقيمت المباراة مساء الجمعة 4 ديسمبر، وانتهت بفوز بايرن ميونخ على بادربورن 1-0 وفق بيانات AZ SPORT.']] }],
  ['n6b6d5b388b4db0', { title: 'حمزة علاء يغيب عن الأهلي أمام أسكو دي كارا بسبب نزلة برد حادة', untag: [101762, 526], rep: [['كشفت إدارة نادي الأهلي عن السبب الرسمي وراء غياب حارسه الأساسي في مواجهة أسكو دي كارا التي أقيمت في دوري أبطال أفريقيا للكونفدرالية، وهو التفصيل الذي نشرته وسائل الإعلام.', 'استُبعد حارس الأهلي حمزة علاء من السفر إلى توجو لمواجهة أسكو دي كارا في كأس الكونفدرالية الأفريقية بعد إصابته بنزلة برد حادة، بحسب 365Scores.'], ['بحسب ما ذكرته مصادر إعلامية، كشف نادي الأهلي عن السبب الذي أدى إلى غياب حارسه عن مباراة أسكو دي كارا في دوري أبطال أفريقيا للكونفدرالية، وهو التفصيل الذي أثار اهتمام الجماهير قبل المباراة.', 'بحسب 365Scores، أوضح رئيس الجهاز الطبي في الأهلي أن الحارس حمزة علاء أصيب بنزلة برد حادة استدعت نقله إلى المستشفى، فاستُبعد من قائمة الفريق المسافرة إلى توجو لمواجهة أسكو دي كارا في كأس الكونفدرالية الأفريقية، ويخضع لمتابعة طبية لتحديد موعد جاهزيته.'], ['يتصدر الأهلي المركز الثالث', 'يحتل الأهلي المركز الثالث'], ['خسارة ساحقة على أرضه', 'خسارة على أرضه'], ['وتعادل مثير للاهتمام على أرضه', 'وتعادل على أرضه'], ['تستعد إدارة الأهلي لمواجهة غزل المحلة يوم الخميس القادم، 10 ديسمبر، في لقاء يأتي في وقت حساس لاستعادة الثقة وتصحيح المسار الرياضي.', 'يلتقي الأهلي غزل المحلة في الدوري يوم الخميس 10 ديسمبر.']] }],
  ['n50020e14ecc7a8', { rep: [['وهو في الثانية والأربعين من عمره', 'وهو في الحادية والأربعين من عمره']] }],
  ['n3ff44d38f6400f', { title: 'باستوني يحدد شرطه للانتقال إلى برشلونة: لا يريد تكرار أخطاء الماضي (365 سكورز)', rep: [['بحسب ما نشرته مصادر إعلامية، أعلن اللاعب أنه لا يريد تكرار أخطاء الماضي، وحدد موقفه من العرض المقدم له من قبل برشلونة، مشيراً إلى أن المفاوضات لا تزال جارية في هذه المرحلة.', 'بحسب ما نقله موقع 365 سكورز عن صحيفة موندو ديبورتيفو، لا يغلق مدافع إنتر ميلان أليساندرو باستوني الباب أمام الانتقال إلى برشلونة، لكنه لا يريد تكرار ما حدث سابقاً حين كان اسمه محل نقاش داخل النادي دون قرار.'], ['تدور الأنباء حول مرحلة المفاوضات، حيث يركز اللاعب على تجنب الأخطاء السابقة في التعاقدات.', 'يشترط باستوني قناعة كاملة من إدارة برشلونة وجهازها الفني بقدراته قبل أي خطوة تعاقدية رسمية.'], ['مساء الخميس 3 ديسمبر', 'مساء الأربعاء 2 ديسمبر'], ['وتستعد النادي لمواجهة سيلتا فيغو يوم الأحد 6 ديسمبر، وذلك في تمام الساعة 12:00 صباحاً بتوقيت الإمارات.', 'ويستقبل برشلونة سيلتا فيغو مساء السبت 5 ديسمبر في الساعة 11:00 ليلاً بتوقيت مكة (منتصف الليل بتوقيت الإمارات).']] }],
  ['n768de759eb2119', { title: 'جول كوندي: باريس سان جيرمان يجهز عرضاً مالياً لضمه من برشلونة (شبكة تواصل)', rep: [['في المباراة التي انتهت أمس الخميس', 'في المباراة التي أقيمت الأربعاء 2 ديسمبر']] }],
  ['k-5ca40ccd0e1e146a', { untag: [101918] }],
  ['s87-10268-2026-12-05', { rep: [['وهي 5 مباريات مسجلة منذ موسم 1968/1969.', 'وهي 5 مباريات تعود إلى موسم 1968/1969.'], ['تأتي هذه السلسلة في وقت يبدو فيه فريق إلتشي في قمة التشكيلة والثقة، مما يجعل مواجهته القادمة أمام خصم قوي فرصة ذهبية لتعزيز مكانته في جدول الترتيب ولمحاولة الانفراد بالرقم القياسي.', 'يحاول إلتشي في مباراته القادمة خارج أرضه الانفراد بالرقم القياسي للنادي.']] }],
  ['s47-8678-2026-12-06', { rep: [['سجلت فرقة بورنموث حضوراً قوياً', 'سجّل فريق بورنموث حضوراً قوياً']] }],
  ['nae6c319b0ef539', { rep: [['، فيما أبدى اللاعب رغبته في الانتقال للفرنسية لتحقيق الألقاب.', '.'], ['تصريحاً للاعب جاء فيه', 'تصريحاً جاء فيه']] }],
  ['n3c4dd6c79d069d', { title: 'عمر مرموش: توتنهام يشتريه نهائياً بـ60 مليون إسترليني إذا تجنب الهبوط (رومانو)' }],
  ['nae6c319b0ef539', { title: 'بابان ينصح أوليس: باريس سان جيرمان قبل ريال مدريد من أجل الألقاب', rep: [
    ['كشفت تقارير صحفية عن اهتمام نادي باريس سان جيرمان بالتعاقد مع نجم ريال مدريد، فيما أبدى اللاعب رغبته في الانتقال للفرنسية لتحقيق الألقاب.', 'نصح الفرنسي جان بيير بابان، الفائز بالكرة الذهبية 1991، أوليس لاعب بايرن ميونخ باختيار باريس سان جيرمان قبل ريال مدريد إن قرر الرحيل، لأن الألقاب أقرب في باريس.'],
    ['ذكرت صحيفة "المصري اليوم" أن نادي باريس سان جيرمان يدرس خطة التعاقد مع نجم ريال مدريد، في مرحلة المفاوضات الحالية. وفي هذا السياق، نقلت صحيفة "موندو ديبورتيفو" تصريحاً للاعب جاء فيه: "إذا كنت أوليس، لذهبت إلى باريس سان جيرمان قبل ريال مدريد لتحقيق الألقاب".', 'ذكرت صحيفة "موندو ديبورتيفو" أن ريال مدريد وباريس سان جيرمان وجهتان محتملتان لأوليس (25 عاماً)، المرتبط بعقد مع بايرن ميونخ حتى 2029، والذي لم يرد بعد على عرض النادي البافاري لتجديد عقده. وقال الفرنسي جان بيير بابان، الفائز بالكرة الذهبية 1991، لإذاعة آر إم سي الفرنسية: "لو كنت مكان أوليس، لذهبت إلى باريس سان جيرمان قبل ريال مدريد من أجل الألقاب. ريال مدريد حلم، لكن الفوز بالألقاب أفضل".']] }],
];
const ART_FIXES = {
  // فحص ساعي 1 يناير 2027 19:30 مكة: تقرير إبسويتش-تشيلسي مبتور بعد الهدف الثاني (tmatch 5795591: روجرز 78، جواو بيدرو 83) وبورتمان رود في إبسويتش لا «مدينة سوفولك»
  'm5795591': { title: 'إبسويتش 0-4 تشيلسي: ثنائية كايسيدو تقود الفوز في بورتمان رود', rep: [['بمدينة سوفولك', 'بمدينة إبسويتش'], ['الدقيقة 50 بتسديدة من ركنية صنّعها مورغان روجرز.', 'الدقيقة 50 بتسديدة باليمين من ركنية صنّعها مورغان روجرز، لتصبح النتيجة 0-2. وأضاف مورغان روجرز الهدف الثالث في الدقيقة 78 بصناعة روميو لافيا، ثم اختتم جواو بيدرو الرباعية برأسية من كرة ثابتة في الدقيقة 83.']] },
  // خبر غياب ميندي وديميرال نُشر أثناء المباراة: «لم تصلنا نتيجتها» ← النتيجة النهائية 2-2 (af1603124، الجولة 17)
  'n71c5681c3a79ce': { title: 'غياب ميندي وديميرال عن مواجهة نيوم والأهلي في دوري روشن', rep: [['تشير بيانات AZ SPORT إلى أن مباراة نيوم والأهلي أقيمت في الجمعة، 1 يناير، ولم تصلنا نتيجتها بعد.', 'وانتهت مباراة نيوم والأهلي يوم الجمعة 1 يناير 2027 بالتعادل 2-2 ضمن الجولة 17 من دوري روشن.']] },
  // فحص ساعي 1 يناير 2027 17:20 مكة: عناوين أقوى للبحث (اسم اللاعب/النادي أولاً ونسبة الشائعة للمصدر)
  'n8eccab8fef3037': { title: 'أحمد فتوح: تقارير صحفية عن رحيله عن الزمالك في انتقالات يناير' },
  'n169ea19e74b155': { title: 'التعاون: مدربه يرحب بضم ثنائي في يناير بعد تعثر صفقة إمام بحسب يلاكورة' },
  // فحص ساعي 1 يناير 2027 05:20 مكة: خطأ إملائي «لللاعب» في خبر موسيالا
  'n05ad23622525cd': { rep: [['بوجود عقد ضخم لللاعب', 'بوجود عقد ضخم للاعب']] },
  // عنوان أقوى للبحث، وحذف عبارة عامة «سلسلة من الإنجازات الرقمية» بأسماء الوصيفين الواردة في النص
  'r536-2027-01-01': { title: 'إيفان توني يتصدر هدافي الدوري السعودي بـ19 هدفاً', rep: [['متقدماً على منافسيه في سلسلة من الإنجازات الرقمية', 'متقدماً على يوسف النصيري وكريستيانو رونالدو']] },
  // خبر إنزاغي: اسم موقع بحروف لاتينية داخل النص، وتوحيد كتابة الاسم، وخطأ «الفرقان»
  'n262f636d241808': { title: 'الهلال يعلن موقف إنزاغي من قيادة الفريق في ديربي النصر', rep: [['تستعد الفرقان', 'يستعد الفريقان'], ['وذكر موقع Jadwallive.com أن', 'وذكر موقع جدول لايف أن'], ['قد حسم موقف إنزاجي', 'قد حسم موقف إنزاغي']] },
  // فحص ساعي 1 يناير 2027 00:20 مكة: خبر نيجستاد — تصريحات رومانو نقلتها إف سي أبديت لا سبورت، وتن هاغ مدّد عقد اللاعب لا عقده هو (مصدر الخبر في كووورة)
  'k-f3bf13489cbaf69a': { rep: [['في تصريحات نقلتها صحيفة سبورت الإسبانية', 'في تصريحات نقلتها إف سي أبديت'], ['مدد إريك تن هاغ مدرب تفينتي عقده في يونيو حتى 2029', 'نجح إريك تن هاغ مدرب تفينتي في تمديد عقد اللاعب في يونيو حتى 2029']] },
  // فحص ساعي 31 ديسمبر 17:20 مكة: الخطأ نفسه للمرة الرابعة — «21 مباراة» سلسلة تمتد عبر موسمين نُسبت رقماً قياسياً لموسم 2026/2027، والملخص «منذ بداية الموسم الماضي»؛ البيانات: 17 مباراة هذا الموسم بلا فوز (5 تعادلات و12 خسارة — /api/tstandings?comp=87) وآخر 7 خسائر متتالية (/api/tteam?id=9864)، والقادمة أمام إلتشي 3 يناير
  's87-9864-2026-12-31': { title: 'ملقا بلا فوز في 17 مباراة و7 هزائم متتالية في الدوري الإسباني', rep: [['منذ بداية الموسم الماضي', 'منذ بداية الموسم الحالي'], ['بـ 21 مباراة دون فوز، وهي سلسلة تمتد من الموسم الماضي إلى الموسم الحالي وتسجل رقماً قياسياً للفريق في موسم 2026/2027.', 'دون أي فوز في مبارياته الـ17 هذا الموسم (5 تعادلات و12 خسارة)، قبل مواجهة إلتشي يوم الأحد 3 يناير.'], ['تعاني الملقا', 'يعاني ملقا']] },
  // فحص ساعي 31 ديسمبر 11:20 مكة: تبديلات معكوسة مقارنةً ببيانات المباراة (af1557543: دخل جواو بيدرو مكان إيزينواتا، ودخل كيندا مكان بالمر) + عنوان بصيغة «المضيف النتيجة الضيف»
  'k-267528b78045c5d2': { title: 'إبسويتش تاون 0-4 تشيلسي: ثنائية كايسيدو في الدوري الإنجليزي', rep: [['دقائق قليلة من نزوله مكان كول بالمر ليوقع', 'دقائق قليلة من نزوله مكان تشيزارام إيزينواتا ليوقع']] },
  // فحص ساعي 31 ديسمبر 11:20 مكة: إيسيدور خرج ولم يدخل (af1557544: دخل لو في مكان إيسيدور ودان بالارد مكان تا بي)
  'k-f2f5538f3cc0e0ce': { rep: [['فيما أشرك سندرلاند إنزو لو في وويلسون إيسيدور دون جدوى', 'فيما أشرك سندرلاند إنزو لو في ودان بالارد دون جدوى']] },
  // فحص ساعي 31 ديسمبر 08:35 مكة: عنوان عام لا يذكر البطولة ولا الرقم القياسي الوارد في الخبر
  's54-8358-2026-12-31': { title: 'فرايبورج يسجل في 17 مباراة متتالية بالدوري الألماني ويعادل رقمه القياسي', rep: [] },
  // فحص ساعي 30 ديسمبر 21:20 مكة: حروف لاتينية (5G وWi-Fi) في العنوان والنص العربي
  'k-536403957ccd893e': { title: 'برشلونة يجهز سبوتيفاي كامب نو بشبكة الجيل الخامس ضمن استثمار 100 مليون يورو', rep: [['شبكة اتصالات الجيل الخامس 5G في ملعبه', 'شبكة اتصالات الجيل الخامس في ملعبه'], ['نقطة وصول لاسلكي Wi-Fi، منها', 'نقطة وصول للإنترنت اللاسلكي (واي فاي)، منها']] },
  // فحص ساعي 30 ديسمبر 19:20 مكة: خبر شائعة بلا نسبة في العنوان، و«جول» موقع لا صحيفة
  n211a408d797151: { title: 'فينيسيوس جونيور وأرسنال يحسمان موقفهما من الصفقة الشتوية بحسب جول', rep: [['صحيفة "جول"', 'موقع "جول"']] },
  // جملة مكررة المعنى («نفس الرقم المسجل في موسم 2026/2027» هو الموسم الحالي) و«أي نتيجة إيجابية» رغم تعادله مع ألافيس
  's87-9864-2026-12-30': { title: 'ملقا: 21 مباراة دون فوز و7 هزائم متتالية في الدوري الإسباني', rep: [['دون تحقيق أي نتيجة إيجابية', 'دون تحقيق أي فوز'], ['، وهو نفس الرقم المسجل في موسم 2026/2027.', '، وقد سُجّل في الموسم الحالي 2026/2027.']] },
  // كلمات بحروف لاتينية داخل النص العربي (اسم الزقاق والشارع بالتركية)
  'k-91467de6c6a4cd66': { rep: [['## من Selvi Sokak إلى Mohamed Salah Caddesi', '## من زقاق سلفي إلى شارع محمد صلاح'], ['زقاق Selvi Sokak في منطقة كاشوستو إلى Mohamed Salah Caddesi', 'زقاق «سلفي سوكاك» في منطقة كاشوستو إلى «شارع محمد صلاح»']] },
  // فحص ساعي 30 ديسمبر 14:20 مكة: العنوان نسب رفض الشكوى إلى الزمالك والنص يقول إن اتحاد الكرة هو من رفضها وأخطر النادي؛ وحذف «بتوقيت الإمارات» الملصق بالنتائج وتصحيح ترتيب المباراتين (الفوز على طلائع الجيش سبق الخسارة أمام بيراميدز — API-Football)
  n6d6876c04f07ee: { title: 'حسام عبد المجيد: اتحاد الكرة يخطر الزمالك رسمياً برفض شكواه المالية', rep: [['ورغم خسارته أمام مضيفه بيراميدز خارج أرضه بنتيجة 0-1 بتوقيت الإمارات يوم الأحد 27 ديسمبر 2026، إلا أنه عاد للفوز في المباراة السابقة على ضيفه طلائع الجيش على أرضه بنتيجة 1-0 بتوقيت الإمارات يوم الأربعاء 23 ديسمبر 2026.', 'وخسر الفريق أمام مضيفه بيراميدز بنتيجة 0-1 يوم الأحد 27 ديسمبر 2026، بعدما فاز في المباراة التي سبقتها على ضيفه طلائع الجيش بنتيجة 1-0 يوم الأربعاء 23 ديسمبر 2026.'], ['خارج أرضه بنتيجة 0-1 بتوقيت الإمارات يوم الاثنين 14 ديسمبر 2026', 'خارج أرضه بنتيجة 0-1 يوم الاثنين 14 ديسمبر 2026']] },
  // فحص ساعي 30 ديسمبر 05:20 مكة: عناوين أقوى لأخبار غرف التحرير (الفريقان والنتيجة الحقيقية من بيانات المباريات: تموشنت 2-0 اتحاد الجزائر af1611474، بلوزداد 2-1 أقبو، نفط ميسان 2-0 الغراف)، نسبة خبري الاتحاد والنصر لمصدريهما، توحيد كتابة «خوان بيزيرا»، وصفة حسن موسى كما في صدى البلد
  'dalgeria-2026-12-30': { title: 'الدوري الجزائري: بلوزداد يهزم أقبو 2-1 وتموشنت يُسقط اتحاد العاصمة' },
  'diraq-2026-12-30': { title: 'الدوري العراقي: نفط ميسان يهزم الغراف 2-0 والكرمة يواصل الصدارة' },
  n2852d5586ec731: { title: 'الاتحاد يفاوض لضم جناح وظهير أيسر في ميركاتو الشتاء بحسب صدى البلد' },
  n761c3f73499a22: { title: 'النصر يدخل ديربي الرياض أمام الهلال بأربع إصابات بحسب إرم نيوز' },
  n508dca0097383b: { title: 'الأهلي المصري يرد على أنباء استعارة خوان بيزيرا من شباب الأهلي', rep: [['جوان بيزيرا', 'خوان بيزيرا']] },
  n36c50178b2092d: { rep: [['كشف حسن موسى عن تعرضه', 'كشف حسن موسى، المدير التنفيذي السابق لنادي الزمالك، عن تعرضه']] },
  // فحص ساعي 29 ديسمبر 19:20 مكة: عنوان معاينة إيفرتون ومانشستر سيتي مبتور بـ«...»، وجملة «أهمية خاصة قبل سوق الانتقالات» لا أساس لها في بيانات المباراة (تيفو 5795588: 20:15 غرينتش = 00:15 بتوقيت الإمارات)
  m5795588p: { title: 'إيفرتون ضد مانشستر سيتي: موعد المباراة ومعاينة الجولة 18 من الدوري الإنجليزي', rep: [['تستضيف إيفرتون مان سيتي في الجولة 18 من الدوري الإنجليزي الممتاز. المباراة تكتسب أهمية خاصة قبل انطلاق سوق الانتقالات الشتوي.', 'يستضيف إيفرتون نظيره مانشستر سيتي في الجولة 18 من الدوري الإنجليزي الممتاز، وتنطلق المباراة الساعة 20:15 بتوقيت غرينتش (00:15 بتوقيت الإمارات).']] },
  // فحص ساعي 29 ديسمبر 17:35 مكة: عناوين أقوى للبحث، وحذف معلومات غير واردة في المصادر (الاسم الأول «مصطفى» لشوبير، و«مسيرة الفريق الحالية» في خبر ممدوح عباس)، وتصحيح «المسائى»
  n817f2432913c92: { title: 'النصر ضد الهلال: حكم روماني مرشح لديربي الرياض في دوري روشن' },
  n8fe796165464c0: { title: 'العين ضد عجمان: موعد المباراة ومعاينة دوري أدنوك للمحترفين', rep: [['الأخبار المسائى', 'الأخبار المسائي']] },
  n9b2dc13fa60551: { title: 'شوبير يكشف سيناريوهات السوبر المصري وورطة أبو ريدة بعد اعتذار الأهلي', rep: [['مصطفى شوبير', 'شوبير']] },
  nc8cfbff8809395: { title: 'ممدوح عباس للمشككين في تتويج الزمالك بالدوري المصري: «كفاية بقى»', rep: [['الأصوات المشككة في قدرة نادي الزمالك على حصد لقب الدوري المصري الممتاز. جاء ذلك في تصريحات صحفية تعليقاً على مسيرة الفريق الحالية.', 'الأصوات المشككة في تتويج نادي الزمالك بلقب الدوري المصري الممتاز، مطالباً بإنهاء الجدل حول هذا الأمر.']] },
  // فحص ساعي 29 ديسمبر 14:20 مكة: المباراتان 19:30 غرينتش = 23:30 بتوقيت الإمارات (API-Football af1557546 وaf1557542) لا «الثالثة/الثانية والثلاثين دقيقة»، وحذف وصف «الجدلي» غير الوارد في البيانات، وعنوانان بصيغة «موعد المباراة ومعاينة»
  m5795594p: { title: 'توتنهام ضد برايتون: موعد المباراة ومعاينة الجولة 18 من الدوري الإنجليزي', rep: [['في تمام الساعة الثالثة والثلاثين دقيقة بعد منتصف الليل بتوقيت الإمارات', 'في تمام الساعة 23:30 بتوقيت الإمارات'], ['في هذا اللقاء الجدلي', 'في هذا اللقاء'], ['هذا المواجهة', 'هذه المواجهة']] },
  m5795590p: { title: 'هال سيتي ضد ليدز يونايتد: موعد المباراة ومعاينة الجولة 18', rep: [['في تمام الساعة الثانية والثلاثين دقيقة مساءً بتوقيت الإمارات، لتنطلق أجواء اللعب في أوقات محددة', 'في تمام الساعة 23:30 بتوقيت الإمارات'], ['يُنطلق موعد هذه المباراة', 'تنطلق هذه المباراة']] },
  // فحص ساعي 29 ديسمبر 14:20 مكة: العنوان يقدّم تقارير صحفية (أخبار 24 وإرم نيوز) كحقيقة — اسم اللاعب أولاً مع نسبة الخبر لمصدريه
  // فحص ساعي 29 ديسمبر 23:20 مكة: الملخص يقول «استعادة لاعبه» وبيزيرا لم يلعب للأهلي (انتقل إلى شباب الأهلي من الزمالك في سبتمبر 2026)، و«يتصف» خطأ لغوي؛ والعنوان شائعة بلا نسبة للمصدر
  n11afa074d850bc: { title: 'الأهلي يسعى لاستعارة خوان بيزيرا من شباب الأهلي بحسب القاهرة 24', rep: [['نادي الأهلي يسعى لاستعادة لاعبه خوان بيزيرا عبر صفقة إعارة، فيما يتصف فريقه الحالي بالمركز الخامس في الدوري برصيد 22 نقطة.', 'نادي الأهلي يسعى لضم خوان بيزيرا لاعب شباب الأهلي على سبيل الإعارة بحسب القاهرة 24، فيما يحتل فريقه الحالي المركز الخامس في دوري أدنوك للمحترفين برصيد 22 نقطة.']] },
  n06931810aa5011: { title: 'أنيس حاج موسى بين بشكتاش والاتحاد السعودي بحسب أخبار 24 وإرم نيوز' },
  // فحص ساعي 29 ديسمبر 11:30 مكة: عنوان المصدر «لصوص يستهدفون منزل قائد سان جيرمان» لا يسمّي اللاعب، وقائد الفريق ماركينيوس لا ديمبلي — حذف الربط المختلق بديمبلي وعنوان يبدأ باسم النادي
  'n197d5efda9a003': { title: 'باريس سان جيرمان: تقرير عن لصوص يستهدفون منزل قائد الفريق', rep: [['منزلاً يتبع للاعب أوسمان ديمبلي قد يكون مستهدفاً', 'منزل قائد باريس سان جيرمان قد يكون مستهدفاً'], ['وفقاً لما نشرته موقع', 'وفقاً لما نشره موقع'], ['، ويرتبط هذا الخبر باللاعب أوسمان ديمبلي.', '.'], ['وذكرت المصادر أن مرحلة الخبر غير مؤكدة', 'والخبر غير مؤكد']] },
  // فحص ساعي 29 ديسمبر 11:30 مكة: «تحسم» تجعل الشائعة صفقة محسومة (الانتقال ما زال تقارير صحفية)، وحذف «الصيفي أو الشتوي» غير الوارد في المصدر
  'n8994d96ba67c09': { title: 'حمزة عبدالكريم وأياكس: تقارير عن دور نصيحة علي ماهر في الانتقال', rep: [['وأشار الخبر إلى أن هذه الخطوة قد تحدث في فصل الانتقالات الصيفي أو الشتوي، حيث تعتبر هذه المعلومة', 'وتُعد هذه المعلومة'], ['هي العامل الحاسم في انتقال لاعب كرة القدم', 'لها دور في انتقال محتمل للاعب'], ['تلعب دوراً محورياً في انتقال حمزة', 'لها دور في انتقال محتمل لحمزة']] },
  // فحص ساعي 29 ديسمبر 05:30 مكة: «رقم قياسي» و«الأطول في تاريخ الفريق» و«منذ فترة طويلة» مبالغة غير موجودة في البيانات (السلسلة 9 مباريات على أرضه دون خسارة فقط)
  's53-6379-2026-12-29': { title: 'باريس إف سي: 9 مباريات على أرضه دون خسارة في الدوري الفرنسي', rep: [['، حيث لم يتمكن أي فريق من هزيمة باريس إف سي في مقر فريقه منذ فترة طويلة.', '.'], ['وهو رقم يُعد الأطول في تاريخ الفريق في البيانات المتاحة', 'وهي الأطول للفريق في البيانات المتاحة']] },
  // فحص ساعي 29 ديسمبر 05:30 مكة: عنوان أقوى للبحث (اسم اللاعب والنادي ونوع الإصابة أولاً) — الأرقام والنتائج مطابقة لـ /api/tteam?id=8636
  'nf1d193230bca89': { title: 'ديماركو يغيب عن إنتر 15 إلى 20 يوماً بإصابة في العضلة المقربة' },
  // فحص ساعي 28 ديسمبر 23:25 مكة: العنوان قدّم شائعة 365 سكورز (لاعب فرنسي في الدوري الإيطالي، «شائعة غير مؤكدة» في النص) كأنها صفقة محسومة يحددها إنزاجي
  'n6b10b2178f3053': { title: 'الهلال يستهدف لاعباً فرنسياً من الدوري الإيطالي في يناير (365 سكورز)' },
  // فحص ساعي 28 ديسمبر 21:30 مكة: خبر ملقا كرر خطأ 21 ديسمبر — نسب سلسلة «21 مباراة بلا فوز» لموسم 2026/2027 و«أطول سلسلة في تاريخ النادي»، بينما لعب الفريق 17 مباراة هذا الموسم (0 فوز، 5 تعادلات، 12 خسارة — /api/standings?code=PD) وخسر آخر 7 مباريات (/api/tteam?id=9864)، ومباراته القادمة أمام إلتشي 3 يناير
  's87-9864-2026-12-28': { title: 'ملقا بلا فوز في 17 مباراة بالدوري الإسباني قبل مواجهة إلتشي', rep: [['ملقا يعيش أزمة تاريخية في الدوري الإسباني', 'ملقا يعيش أزمة صعبة في الدوري الإسباني'], ['حيث بلغت 21 مباراة بلا فوز. هذه السلسلة تعادل الرقم القياسي للفريق الذي سجله في موسم 2026/2027، وهي أطول سلسلة بلا فوز في تاريخ النادي.', 'إذ لم يحقق أي فوز في مبارياته الـ17 بالدوري هذا الموسم (5 تعادلات و12 خسارة).'], ['للكسر من هذه السلسلة', 'لكسر هذه السلسلة']] },
  // فحص ساعي 28 ديسمبر 11:20 مكة: خبر هدافي دوري روشن أضاف «يانيك كاراسكو» (10 أهداف) غير الموجود في القائمة (/api/players?comp=536: الخامس دومينغز وحده بـ10 ثم منديز ومارتينيلي بـ9)، و«يفوق الـ19» والرصيد 19 بالضبط، وأسقط مصعب الجوير من الصانعين بـ6
  'r536-2026-12-28': { title: 'إيفان توني يتصدر هدافي دوري روشن بـ19 هدفاً والنصيري ثانياً', rep: [['برصيد يفوق الـ 19 هدفاً', 'برصيد 19 هدفاً'], ['يتصدر أولي واتكينز المركز الرابع', 'يحل أولي واتكينز رابعاً'], ['بينما يتشارك جوليان دومينغز ويانيك كاراسكو في المركز الخامس برصيد 10 أهداف لكل منهما في 16 و13 مباراة على التوالي.', 'بينما يحل جوليان دومينغز خامساً برصيد 10 أهداف في 16 مباراة.'], ['متفوقاً على مراد باتنا وأولي واتكينز اللذين يحصيان على 6 تمريرات حاسمة في 15 و13 مباراة على التوالي.', 'متفوقاً على مصعب الجوير ومراد باتنا وأولي واتكينز الذين يملك كل منهم 6 تمريرات حاسمة.']] },
  // فحص ساعي 28 ديسمبر 11:20 مكة: «Archivo VAR» بحروف لاتينية داخل النص (النتيجة والهدفان مطابقة لـ /api/match?id=1557529)
  'k-58fd4a42d21f3ebb': { rep: [['حسابات Archivo VAR المتخصصة', 'حسابات «أرشيفو فار» المتخصصة']] },
  // فحص ساعي 28 ديسمبر 08:20 مكة: نشرة العرب كتبت الاسمين بحروف لاتينية مشوّهة (Ayoub Boudiau = أيوب بوعدي، Issa Mandi = عيسى ماندي) ونسبت بوعدي إلى «الدوري الأوروبي» وبياناته دوري أبطال أوروبا (/api/arabs)، والعنوان «بداية موسمية» في ديسمبر
  'arabs-2026-12-28': { title: 'أيوب بوعدي وعيسى ماندي في نشرة العرب بأوروبا هذا الأسبوع', rep: [['Ayoub Boudiau', 'أيوب بوعدي'], ['Issa Mandi', 'عيسى ماندي'], ['في الدوري الإنجليزي والدوري الأوروبي', 'في الدوري الإنجليزي ودوري أبطال أوروبا'], ['أول أهدافه وتسجيلاته', 'أول أهدافه وتمريراته الحاسمة']] },
  // فحص ساعي 28 ديسمبر 08:20 مكة: «سباق الهلالات» (الهدافين) و«بفارق هدفاً» في خبر هدافي الدوري الإيطالي؛ الأرقام مطابقة لـ /api/players?comp=55
  'r55-2026-12-28': { title: 'دونيل مالين يتصدر هدافي الدوري الإيطالي بـ14 هدفاً أمام فاريلا', rep: [['يصنف الدوري الإيطالي موسماً مثيراً للإعجاب في سباق الهلالات، حيث يتصدر', 'يشهد الدوري الإيطالي هذا الموسم سباقاً مثيراً على لقب الهداف، حيث يتصدر'], ['بفارق هدفاً واحداً', 'بفارق هدف واحد']] },
  // فحص ساعي 27 ديسمبر 23:30 مكة: أخطاء لغوية في خبر كادش («يتصدر المركز الخامس» تناقض، «يأتي عودة»، «دون أي تمريرة»)
  'n6ca0d84867934f': { rep: [['يأتي عودة اللاعب', 'تأتي عودة اللاعب'], ['حيث يتصدر الفريق المركز الخامس', 'حيث يحتل الفريق المركز الخامس'], ['أي أهداف دون أي تمريرة حاسمة', 'أي هدف ولم يقدّم أي تمريرة حاسمة']] },
  // فحص ساعي 27 ديسمبر 17:20 مكة: خطأ لغوي في خبر أوزيل («نفى كون له علاقة»)
  'n1a68b8fb5c7fce': { rep: [['نفى كون له علاقة بالتصريحات', 'نفى أن تكون له علاقة بالتصريحات']] },
  // فحص ساعي 27 ديسمبر 08:20 مكة: هدّافو الدوري الإنجليزي بأربعة ألقاب هم تييري هنري ومحمد صلاح (آلان شيرر ثلاثة ألقاب: 1995 و1996 و1997)
  'k-c3da7a3f660a2af3': { rep: [['إلا آلان شيرر ومحمد صلاح بأربعة ألقاب لكل منهما', 'إلا تييري هنري ومحمد صلاح بأربعة ألقاب لكل منهما']] },
  // مباراة الوصل والنصر يوم 2 يناير في دوري أدنوك هي أمام النصر الإماراتي لا السعودي (af — دوري الإمارات 2 يناير 16:00 غرينتش)
  'na3635c98568a29': { rep: [['يلتقي نادي الوصل مع النصر يوم السبت 2 يناير', 'يلتقي نادي الوصل مع النصر الإماراتي يوم السبت 2 يناير']] },
  // عناوين بصيغة البحث: الأهلي يستضيف الاتحاد الاثنين 28 ديسمبر (af1612327)، والنادي المكناسي 0-0 المغرب الفاسي (af1657505)
  'n5d3d9539331a10': { title: 'الأهلي ضد الاتحاد السكندري: موعد المباراة ومعاينة الدوري المصري' },
  'nae5f1c13ab83e1': { title: 'النادي المكناسي 0-0 المغرب الفاسي في البطولة الاحترافية' },
  // فحص ساعي 27 ديسمبر 05:20 مكة: سيموني إنزاغي مدرب الهلال لا لاعبه، والجراحة لا «إصابة»، ولا علاقة سببية بين الجراحة ونتائج سابقة؛ العنوان «تهدد» مبالغة
  'n72765078efd1e9': { title: 'إنزاغي مدرب الهلال يخضع لجراحة طارئة قبل مواجهة النصر', rep: [['خضوع لاعبه سيموني إنزاغي', 'خضوع مدربه سيموني إنزاغي'], ['عن النادي خبر إصابة إنزاغي', 'عن النادي خبر خضوع إنزاغي للجراحة'], ['ورغم الإصابة، يواصل الهلال سلسلة من الانتصارات، حيث', 'وفي آخر مبارياته،'], ['من جانبه، يتصدر النصر المركز الثاني', 'من جانبه، يحتل النصر المركز الثاني']] },
  // فحص ساعي 26 ديسمبر 21:20 مكة: «يلاكورة» موقع إلكتروني لا صحيفة
  'n939ba6a17b7acb': { title: 'عقوبات الجولة 12 من الدوري المصري: إيقاف ثلاثي الأهلي ومدرب الزمالك', rep: [['كما نشرت صحيفة "يلاكورة"', 'كما نشر موقع "يلاكورة"']] },
  // فحص ساعي 26 ديسمبر 19:20 مكة: تقرير أستون فيلا وليدز — «استغل ليدز الفرص المحققة» عكس البيانات (أهدر ليدز فرصتيه المحققتين: big_chance_missed 2)، وغرويف لاعب ليدز سجل هدفاً عكسياً لا «هدفاً» لفيلا
  'm5795575': { title: 'أستون فيلا 2-0 ليدز: هدف لجاكسون وآخر عكسي من غرويف', rep: [['سجلتها هدفي نيكولاس جاكسون وإيليا غرويف', 'بهدف لنيكولاس جاكسون وهدف عكسي سجله إيليا غرويف لاعب ليدز'], ['بتسديدة من اليسار هجمة مرتدة', 'بتسديدة بالقدم اليسرى من هجمة مرتدة'], ['رغم تفوق أستون فيلا في الأرقام الإحصائية، استغل ليدز الفرص المحققة (2 فرصة مقابل 1 للفائز).', 'وأهدر ليدز فرصتين محققتين، مقابل فرصة محققة واحدة لأستون فيلا.']] },
  // فحص ساعي 26 ديسمبر 19:20 مكة: معاينة هال سيتي وليفربول — تذكير «تستعد هال سيتي» وجملة حشو بلا معلومة؛ استُبدلت بالملعب من بيانات المباراة
  'm5795580p': { title: 'هال سيتي ضد ليفربول: موعد المباراة ومعاينة الجولة 17 من الدوري الإنجليزي', rep: [['وتستعد هال سيتي وليفربول لخوض مواجهة تنتظر لتحديد مكانتهما في جدول الترتيب.', 'ويستعد هال سيتي وليفربول لمواجهة تؤثر في موقعيهما بجدول الترتيب.'], ['تتطلع الأجواء لانطلاق المباراة في الموعد المحدد لضمان سير اللقاء بسلاسة.', 'تقام المباراة على ملعب إم كيه إم في مدينة هال.']] },
  // فحص ساعي 26 ديسمبر 14:20 مكة: خبر نيكو باز معلومة منسوبة لفابريزيو رومانو — العنوان ينسبها للمصدر بدل «يحسم» المطلقة
  'k-0ef888aff00f4925': { title: 'نيكو باز يقرر مستقبله نهاية الموسم بين ريال مدريد والبريميرليج وفق رومانو', rep: [] },
  // فحص ساعي 26 ديسمبر 11:20 مكة: معاينة إبسويتش وبرينتفورد — «فترة استراحة شتوية قصيرة» معلومة مخترعة (لا توقف شتوي في الدوري الإنجليزي)، وتذكير «تستضيف/نظيرها/تتوزع الفريقان» خطأ؛ عنوان بصيغة البحث (الموعد السبت 26 ديسمبر 15:00 غرينتش، tmatch 5795581)
  'm5795581p': { title: 'إبسويتش تاون ضد برينتفورد: موعد المباراة ومعاينة الجولة 17 من الدوري الإنجليزي', rep: [['تستضيف إيبسويتش تاون نظيرها برينتفورد', 'يستضيف إبسويتش تاون نظيره برينتفورد'], ['إيبسويتش', 'إبسويتش'], [' تتوزع الفريقان على جدول الترتيب في البطولة.', ''], [' يأتي اللقاء بعد فترة استراحة شتوية قصيرة في جدول البطولة.', '']] },
  // فحص ساعي 26 ديسمبر 11:20 مكة: كلمة بحروف لاتينية (ESPN) داخل النص العربي في خبر فينيسيوس
  'k-7260d1578a2361a1': { rep: [['ESPN', 'إي إس بي إن']] },
  // فحص ساعي 25 ديسمبر 21:20 مكة: خبر كاريراس نسب «خامس أكثر اللاعبين مشاركة» إلى كاريراس (564 دقيقة)، والمصدر (كووورة) يصف به كوكوريلا (1669 دقيقة)
  'k-0de59ac48af73935': { rep: [['564 دقيقة لعب مقابل 1669 دقيقة لكوكوريلا، خامس أكثر لاعبي الفريق مشاركة.', '564 دقيقة لعب، مقابل 1669 دقيقة لمارك كوكوريلا الذي يُعد خامس أكثر اللاعبين مشاركة مع مورينيو.']] },
  // فحص ساعي 25 ديسمبر 14:20 مكة: خبر رافينيا عكس المعنى — عنوان كووورة «… ليس يامال» وعنوان جول «يامال لا يفاجئني»، فالأكثر إبهاراً ليس يامال؛ وبرشلونة 17 فوزاً وخسارة بلا تعادل (tstandings 87: 51 نقطة من 18)
  'nf3a1a620e942ce': { title: 'رافينيا يكشف اللاعب الأكثر إبهاراً في برشلونة: ليس لامين يامال', rep: [['أشار إلى أن لاعب الشباب لامين يامال هو الأكثر إبهاراً له في الفريق هذا الموسم', 'كشف عن اللاعب الأكثر إبهاراً له في الفريق هذا الموسم، وهو ليس لامين يامال'], ['قال رافينيا إن الأمر لا يخص "ليس يامال"، معتبراً أن اللاعب الأكثر إبهاراً هو لامين يامال.', 'فإن اللاعب الأكثر إبهاراً لرافينيا ليس لامين يامال.'], ['فاز في 17 مباراة ودخل التعادل مرة واحدة وخسر مباراة واحدة', 'فاز في 17 مباراة وخسر مباراة واحدة دون أي تعادل']] },
  // فحص ساعي 24 ديسمبر 19:20 مكة: كلمة بحروف لاتينية (UOL) داخل النص العربي في خبر روبينيو
  'k-f8bc5847d4b0ac0a': { rep: [['بحسب ما نقلته شبكة UOL البرازيلية', 'بحسب ما نقلته شبكة «يو أو إل» البرازيلية']] },
  // فحص ساعي 24 ديسمبر 14:20 مكة: قصة فرايبورج — «رقم قصصي» كلمة بلا معنى، و«سجّل في كل المباريات التي خاضها» مبالغة (السلسلة 17 مباراة تعادل رقم 1994/1995)، وعنوان أقوى للبحث
  's54-8358-2026-12-24': { title: 'فرايبورج يسجل في 17 مباراة متتالية ويعادل رقمه القياسي في الدوري الألماني', rep: [['يواصل تسجيل الأهداف في كل المباريات التي خاضها، محققاً رقماً تاريخياً للفريق', 'يواصل التسجيل في 17 مباراة متتالية بالدوري الألماني، معادلاً الرقم القياسي للفريق'], ['فرايبورج يواصل عدم الخسارة في 7 مباريات، وهو رقم قصصي للفريق.', 'ولم يخسر فرايبورج في آخر 7 مباريات.'], ['أطول سلسلة واجهها الفريق', 'وأطول سلسلة حققها الفريق']] },
  // فحص ساعي 24 ديسمبر 14:20 مكة: خبر الأهلي — صياغة ركيكة «للطرد من ثلاثة لاعبين»
  'n8fc17c68e67b1d': { rep: [['نية النادي للطرد من ثلاثة لاعبين', 'نية النادي الاستغناء عن ثلاثة لاعبين']] },
  // فحص ساعي 24 ديسمبر 11:20 مكة: سباق هدافي دوري روشن — واتكينز وباتنا (6 تمريرات) يتقاسمان المركز الثاني في الصناعة لا الثالث، وعنوان أقوى للبحث
  'r536-2026-12-24': { title: 'إيفان توني يتصدر هدافي دوري روشن بـ19 هدفاً وفيليكس أكثر الصانعين', rep: [['اللذين يشاركاهما المركز الثالث برصيد 6 تمريرات', 'اللذين يتقاسمان المركز الثاني برصيد 6 تمريرات']] },
  // فحص ساعي 24 ديسمبر 08:20 مكة: خبر الزمالك نسب غياب شيكوبانزا لمباراة سابقة أمام بيراميدز، والزمالك لعب آخر مرة أمام طلائع الجيش (1-0 في 23 ديسمبر) ومواجهة بيراميدز قادمة في 27 ديسمبر
  'n017e85cf4afca6': { title: 'الزمالك يخاطب اتحاد الكرة رسمياً بشأن إيقاف شيكوبانزا قبل مواجهة بيراميدز', rep: [['يطالب فيه بإيقاف لاعبه شيكوبانزا بسبب غيابه عن المباراة الماضية أمام نادي بيراميدز.', 'بشأن إيقاف لاعبه شيكوبانزا، قبل مواجهة الفريق المرتقبة أمام بيراميدز.'], ['يطالب فيه بإيقاف اللاعب شيكوبانزا، وذلك بعد غيابه عن المباراة التي أقيمت أمام نادي بيراميدز.', 'بشأن إيقاف اللاعب شيكوبانزا.']] },
  // فحص ساعي 23 ديسمبر 19:20 مكة: عنوانان أقوى للبحث (صلاح وحسام حسن، هينكابي)، تصحيح «بينات»، وتعريب اسم المشروع اللاتيني في خبر لويس إنريكي
  'n2d6c97ca76d4ac': { title: 'محمد صلاح وحسام حسن: جدل جديد حول لقب الهداف التاريخي لمنتخب مصر', rep: [['المصرية بينات حول', 'المصرية آراء متباينة حول']] },
  'n9f60043b235a1f': { title: 'بييرو هينكابي وأرسنال: أنباء غير مؤكدة عن عقد طويل الأمد' },
  'k-90967417f78164f3': { rep: [['«Casa de las Xanas»', '«كاسا دي لاس شاناس»']] },
  // فحص ساعي 23 ديسمبر 17:20 مكة: «الخبر» اسم صحيفة جزائرية — العنوان يوضح المصدر
  'k-ed9c474486b837c9': {"title": "ليوناردو جارديم: عرض جزائري لتدريب المنتخب 3 سنوات وفق صحيفة الخبر"},
  // فحص ساعي 23 ديسمبر 11:20 مكة: حذف الاختصارين اللاتينيين من خبر لجنة الحكام، وخبر رونالدو (النصر فاز في آخر ثلاث مباريات دوري لا اثنتين، وعنوان يوضح أن العرض غير مؤكد)
  'k-c351fa7600192167': {"rep": [[" (CTA)", ""], [" (VAR)", ""]]},
  'ndda00350e0de0a': {"title": "كريستيانو رونالدو ومليون دولار للهدف 1000: عرض غير مؤكد وفق إرم نيوز", "rep": [["واصل النصر مسيرته بفوزين متتاليين، حيث فاز", "وحقق النصر ثلاثة انتصارات متتالية في الدوري، إذ فاز"]]},
  // فحص ساعي 23 ديسمبر 05:30 مكة: بلباو وبيتيس (التعادل لروبرت نافارو لا لنيكو وليمز، والنص مبتور قبل هدف الفوز)، ريال مدريد ثانٍ لا متصدر في الليغا (51 لبرشلونة) وترتيب نتائجه مقلوب، قصص السلاسل: «منذ بداية الموسم» و«رقم قياسي في الدوري» و«تاريخ النادي» غير واردة في بيانات تيفو، وعناوين أقوى
  'm5868172': {"title": "أتلتيك بلباو 2-1 ريال بيتيس: نيكو وليمز يحسم الفوز بعشرة لاعبين", "rep": [["ليعود من هزيمة في الشوط الأول", "ليعود من تأخره في الشوط الأول ويحسم المباراة رغم النقص العددي"], ["من اليسار، وصناعة أويهان سانست.", "من اليسار، وصناعة أويهان سانست، ثم حسم نيكو وليمز الفوز في الدقيقة 66 من ركلة حرة مباشرة."]]},
  'n355d67fdc8198d': {"rep": [["يتصدر ريال مدريد ترتيب الدوري الإسباني برصيد 43 نقطة", "يحتل ريال مدريد المركز الثاني في ترتيب الدوري الإسباني برصيد 43 نقطة"], ["بنتيجة 3-0 بتوقيت الإمارات يوم الاثنين 21 ديسمبر، متبوعاً بفوز كبير على أوساسونا 5-0 في لقاء آخر، قبل أن يتعادل مع أتلتيك بلباو 1-1.", "بنتيجة 3-0 فجر الاثنين 21 ديسمبر بتوقيت الإمارات، وسبقه فوز كبير على أوساسونا 5-0، وقبلهما تعادل مع أتلتيك بلباو 1-1."]]},
  's536-101918-2026-12-23': {"title": "النصر يسجل في 102 مباراة متتالية ويحقق 4 انتصارات توالياً في الدوري", "rep": [["فريق النصر يواصل تسجيل الأهداف في كل مبارياته منذ بداية الموسم، محققاً رقماً قياسياً في الدوري السعودي.", "فريق النصر يواصل التسجيل في 102 مباراة متتالية، وهي أطول سلسلة تهديفية له في البيانات المتاحة."], ["هذه السلسلة الطويلة تأتي في وقت تتواصل فيه انتصارات الفريق بفارق كبير عن مستوياته السابقة.", "كما يعيش الفريق سلسلة من 4 انتصارات متتالية في الدوري."]]},
  's53-6379-2026-12-23': {"title": "باريس إف سي: 9 مباريات دون خسارة على أرضه في الدوري الفرنسي", "rep": [["محققاً إنجازاً تاريخياً في الدوري الفرنسي.", "بعدما بلغ 9 مباريات متتالية دون خسارة على أرضه في الدوري الفرنسي."], ["وهو رقم يُعد الأطول في تاريخ النادي لهذا الموسم (2026/2027).", "وهي أطول سلسلة للفريق على أرضه في البيانات المتاحة، وتحققت هذا الموسم 2026/2027."], ["أن هذه السلسلة تساوي الرقم القياسي الأطلى الذي سجله الفريق سابقاً في موسم (2026/2027)،", "أن هذه السلسلة الجارية هي نفسها الرقم القياسي للفريق على أرضه،"]]},
  's55-6504-2026-12-23': {"title": "مونزا يحقق 3 انتصارات متتالية ويعادل رقمه القياسي في الدوري الإيطالي"},
  // فحص ساعي 22 ديسمبر 21:30 مكة: خبر صلاح وطرابزون: الخبر الأصلي لا يذكر لقاءً ثانياً مع كوجالي سبور في الكأس (طرابزون يلاقي فريقاً آخر في 24 ديسمبر)
  'k-003761f2715ca575': { title: 'محمد صلاح وطرابزون سبور برسالة تضامن مع فلسطين أمام كوجالي سبور', rep: [['ويلتقي الفريقان مجدداً في كأس تركيا يوم 24 ديسمبر.', 'ويخوض طرابزون سبور مباراته التالية في كأس تركيا يوم 24 ديسمبر.']] },
  // فحص ساعي 22 ديسمبر 17:30 مكة: تقرير تشيلسي وأستون فيلا: الهدف الثاني في الدقيقة 37 (كتبها النموذج «الثلاثين والثلاثين»)، واسم الهداف Alysson Edward = أليسون إدوارد، وأخطاء نحوية، وجملة مبهمة عن «الفريق الإنجليزي» تُستبدل بأرقام المباراة الفعلية (استحواذ 68% وتسديدات 19 مقابل 8)
  'm5795569': { title: 'تشيلسي 0-2 أستون فيلا: ثنائية أليسون إدوارد في الشوط الأول', rep: [['أليسون إدواردز', 'أليسون إدوارد'], ['في الدقيقة الثلاثين والثلاثين', 'في الدقيقة 37'], ['استضافت ملعب ستامفورد بريدج', 'استضاف ملعب ستامفورد بريدج'], ['سجل هدفي الفوز اللاعب', 'سجل هدفَي الفوز اللاعب'], ['حققت أستون فيلا فوزاً خارج أرضها على تشيلسي بهدفي', 'حقق أستون فيلا فوزاً خارج أرضه على تشيلسي بهدفَي'], ['متقدمة في الشوط الأول. رغم السيطرة التسديدية لتشيلسي، إلا أن الفريق الإنجليزي فشل في تحقيق نتيجة أفضل.', 'سجلهما في الشوط الأول، رغم تفوق تشيلسي في الاستحواذ (68%) والتسديدات (19 مقابل 8).']] },
  // خبر كلوب وموسيالا: حروف لاتينية «ARD» داخل النص العربي
  'k-32f7bd151548e0a1': { rep: [['قناة ARD', 'قناة إيه آر دي الألمانية']] },
  // فحص ساعي 22 ديسمبر 14:20 مكة: قصة هال بعنوان بحروف لاتينية «Hull City»، والملخص قال «نظافة الشباك» والصحيح 8 مباريات على أرضه دون خسارة (كما في النص)، و«في تاريخه» مبالغة (البيانات: أطول سلسلة في موسم 2016/2017)
  's47-8667-2026-12-22': { title: 'هال سيتي: 8 مباريات على أرضه دون خسارة في الدوري الإنجليزي', rep: [['حققت فريق هال سلسلة', 'حقق فريق هال سلسلة'], ['حيث نجح في الحفاظ على نظافة الشباك لمدة ثمانية مباريات متتالية، وهو رقم يُعادل أعلى رقم قياسي للفريق في تاريخه.', 'إذ خاض ثماني مباريات متتالية على أرضه دون خسارة، وهو رقم يعادل أطول سلسلة للفريق المسجلة في موسم 2016/2017.'], ['خاض ثمانية مباريات على أرضه', 'خاض ثماني مباريات على أرضه'], ['هو الأعلى في تاريخه. كما', 'هو الأطول للفريق. كما'], ['هي الأعلى في تاريخه.', 'هي الأطول للفريق.']] },
  // خبر نيمار: حروف لاتينية «ESPN» داخل النص العربي
  'k-28ff7ebe2f9dfa99': { rep: [['شبكة ESPN عن مصادرها', 'شبكة إي إس بي إن عن مصادرها']] },
  // فحص ساعي 22 ديسمبر 11:20 مكة: حرف لاتيني ملتصق «tتصدر» وعبارة «يستهدف إبراز صفقة» الركيكة
  'n96f6cc80d20df3': { title: 'إنتر ميلان يستهدف صفقة شتوية من أرسنال (تمنبه)', rep: [['tتصدر', 'يتصدر'], ['يستهدف إبراز صفقة انتقال', 'يستهدف صفقة انتقال']] },
  // نسبة الخبر لمصدره (الوطن) وذكر منتخب مصر في العنوان
  'n21d9b514754782': { title: 'هيثم حسن مهدد بالغياب عن منتخب مصر ويناير يحدد مصيره مع سيلتك (الوطن)' },
  // فحص ساعي 22 ديسمبر 08:30 مكة: تشيلسي 0-2 أستون فيلا (21 ديسمبر، API-Football af1557521): طُرد جواو غوميز لاعب أستون فيلا في الدقيقة 55 فلعب تشيلسي بأفضلية عددية (لا «بلاعب واحد»)، والعنوان مبتور
  'n8aae8728527f74': { title: 'تشيلسي 0-2 أستون فيلا: خسارة على ستامفورد بريدج رغم الأفضلية العددية', rep: [['لهزيمة مذلة', 'لهزيمة'], ['رغم أن تشيلسي لعب بعدها بلاعب واحد', 'رغم أن تشيلسي لعب بأفضلية عددية بعد طرد جواو غوميز لاعب أستون فيلا في الدقيقة 55']] },
  // برشلونة (API-Football): 17 فوزاً وخسارة واحدة بلا تعادل في 18 مباراة؛ فوزا ريال سوسيداد 3-0 وسيلتا 4-1 مساء السبت 19 و5 ديسمبر بتوقيت مكة (منتصف الليل بتوقيت الإمارات)؛ «أعلن» تناقض وصف الخبر بالشائعة
  'n020a8e57e7c00e': { title: 'برشلونة يغلق ملف المغربي إلياس الحيداوي بعد انهيار الصفقة (الجزيرة نت)', rep: [['أعلن نادي برشلونة عن إغلاق ملف المواهب المغربية', 'أغلق نادي برشلونة ملف المواهب المغربية'], ['وتعادل في واحدة وخسر واحدة', 'وخسر مواجهة واحدة دون أي تعادل'], ['يوم الأحد 20 ديسمبر 2026', 'مساء السبت 19 ديسمبر 2026'], ['يوم الأحد 6 ديسمبر 2026', 'مساء السبت 5 ديسمبر 2026'], ['تستعد برشلونة', 'يستعد برشلونة']] },
  // فحص ساعي 22 ديسمبر 05:20 مكة: ميسي (مواليد 24 يونيو 1987) عمره 39 عاماً لا 93، والعنوان ينسب «عام الأحزان» للموقع وهو وصف تقارير إعلامية
  'nef89d163bd6fb0': { title: 'ميسي في 2026.. «عام الأحزان» لقائد الأرجنتين بحسب تقارير إعلامية', rep: [['وهو في الثالثة والتسعين من عمره', 'وهو في التاسعة والثلاثين من عمره'], ['مستدعيةً تسميته بـ"عام الأحزان"', 'وأطلقت عليه وصف "عام الأحزان"']] },
  // بيانات تيفو (facts 536): النصر يسجل في 102 مباراة متتالية (رقم النادي)، والانتصارات 4 متتالية فقط وأطول سلسلة 16 (2025/2026) — لا «سلسلة انتصارات غير مسبوقة»، والسلسلة التهديفية تمتد لأكثر من موسم لا «منذ بداية الموسم»
  's536-101918-2026-12-22': { title: 'النصر يسجل في 102 مباراة متتالية بدوري روشن: رقم قياسي للنادي', rep: [['فريق النصر يسجل هدفاً في كل مباراة منذ بداية الموسم، متصدراً سلسلة من الإنجازات الرقمية التي تجاوزت الرقم القياسي السابق للفريق.', 'النصر يسجل في 102 مباراة متتالية في دوري روشن السعودي، وهي أطول سلسلة تهديفية في سجل النادي بالبيانات المتاحة، مع 4 انتصارات متتالية.'], ['وهو رقم يعد الأطول في تاريخ النادي منذ موسم 2025/2026، حيث سجلت أطول سلسلة انتصارات للفريق 16 انتصاراً في ذلك الموسم', 'بينما تبقى أطول سلسلة انتصارات للفريق 16 انتصاراً متتالياً حققها في موسم 2025/2026'], ['يواصل النصر التراجع نحو المباراة القادمة', 'يستعد النصر لمباراته القادمة']] },
  // باريس إف سي ليس متصدراً للدوري الفرنسي (المتصدر باريس سان جيرمان)، والعنوان لا يذكر الفريق
  's53-6379-2026-12-22': { title: 'باريس إف سي: 9 مباريات على أرضه دون خسارة في الدوري الفرنسي', rep: [['لتعزيز هذا الرقم القياسي والاستمرار في صدارة الترتيب.', 'لتعزيز هذا الرقم القياسي.']] },
  // خطأ إملائي «الإسكواح»، وجملتان مختلقتان غير واردتين في المصادر (بيانات AZ SPORT لا تغطي الإسكواش)
  'n902e1bda517a2d': { rep: [['منتخب الإسكواح الوطني', 'منتخب الإسكواش الوطني'], [' ووردت في بيانات "AZ SPORT" أن المنتخب حقق المركز الأول في البطولة العالمية، متفوقاً على منافسيه الدوليين في المباريات النهائية.', ''], [' وفقاً للبيانات المتاحة، شارك الفريق في عدد كبير من المباريات الدولية خلال الموسم، مما ساهم في ترسيخ مكانته كواحدة من أقوى المنتخبات في العالم.', '']] },
  // فحص ساعي 21 ديسمبر 23:20 مكة: خبر بونو كتب موعد مباراة النصر «1 يناير 2026» والصحيح 2027 (af: النصر ضد الهلال 2027-01-01 16:30 UTC)، والعنوان لا يذكر نتيجة المباراة (الرياض 0-4 الهلال — af1603051)
  'n3354c3e969aebb': { title: 'إنزاغي يكشف سبب استبدال بونو في فوز الهلال على الرياض 4-0', rep: [['يوم الجمعة 1 يناير 2026', 'يوم الجمعة 1 يناير 2027']] },
  // خبر أوليس: العنوان يوحي بأنه لاعب ريال مدريد (المصادر: منافسة على ضمه)، و«التسريحات» خطأ (التسريبات)، وفوز باريس سان جيرمان على باريس إف سي 2-0 كان على أرضه (12 ديسمبر) لا خارجها
  'n17a1c62af7d843': { title: 'سان جيرمان يجهز عرضاً تاريخياً لمنافسة ريال مدريد على أوليس (تقارير)', rep: [['الذي يبدو مصراً على الحفاظ على صفوفه', 'الذي يسعى بدوره إلى ضمه'], ['في خضم هذه التسريحات', 'في خضم هذه التسريبات'], ['فاز على مضيفه باريس إف سي 2-0', 'فاز على ضيفه باريس إف سي 2-0']] },
  // فحص ساعي 21 ديسمبر 21:30 مكة: خبر برشلونة نسب له «تعادلاً واحداً» والصحيح 17 فوزاً وخسارة واحدة بلا تعادل في 18 مباراة (51 نقطة — /api/standings?code=PD)، والعنوان لا ينسب الشائعة لمصدر
  'nbca25e7f897400': {"title": "برشلونة في صراع لضم كفاراتسخيليا الصغير بحسب تقارير إعلامية", "rep": [["حقق خلالها الفوز في 17 مباراة وتعادلاً واحداً وخسر مباراة واحدة", "حقق خلالها الفوز في 17 مباراة وخسر مباراة واحدة دون أي تعادل"]]},
  // فحص ساعي 21 ديسمبر 17:20 مكة: خبر ملقا نسب سلسلة 21 مباراة بلا فوز لموسم 2026/2027 بينما لعب الفريق 17 مباراة هذا الموسم (0 فوز، 5 تعادلات، 12 خسارة — /api/standings?code=PD) وخسر آخر 7 مباريات (/api/tteam?id=9864)
  's87-9864-2026-12-21': {"title": "ملقا بلا فوز في 17 مباراة بالدوري الإسباني و7 هزائم متتالية", "rep": [["حيث يسجل رقماً قياسياً في سلسلة من المباريات دون فوز.", "إذ لم يحقق أي فوز في 17 مباراة هذا الموسم وخسر آخر 7 مباريات متتالية."], ["حيث يعدد سلسلة من الأرقام القياسية التي لم يحققها من قبل في موسم 2026/2027. قبل مواجهته القادمة، سجل الفريق 21 مباراة دون فوز، وهو رقم يعد الأطول في تاريخ النادي منذ بدء توفر البيانات. كما سجلت الملقا 7 هزائم متتالية", "إذ لم يحقق أي فوز في مبارياته الـ17 هذا الموسم (5 تعادلات و12 خسارة). كما خسر الفريق آخر 7 مباريات متتالية"], ["حيث تركز الأرقام على سلسلة من 21 مباراة دون فوز في موسم 2026/2027، بالإضافة إلى 7 هزائم متتالية", "إذ لم يفز في 17 مباراة هذا الموسم، بالإضافة إلى 7 هزائم متتالية"], ["لكسر هذا الرقم القياسي", "لكسر هذه السلسلة"]]},
  // فحص ساعي 21 ديسمبر 14:20 مكة: تقرير نوتينغهام فورست وإيفرتون: العنوان بأسماء إنجليزية ونسب صناعة هدفين لسنغاري (صنع هدف ديلاب فقط، وميلينكوفيتش صنع هدف ندوي)، واسم الملعب بحروف لاتينية، و«أولى مبارياته» بدل «هدفه الأول هذا الموسم»، وفقرة إحصاءات مشوّهة؛ وكلمة DAZN اللاتينية في خبر كامارا
  'm5795573': {"title": "نوتينغهام فورست 2-1 إيفرتون: ندوي وديلاب يسجلان وأرمسترونغ يقلّص", "rep": [["The City Ground", "سيتي غراوند"], ["وسجل هاريسون أرمسترونغ هدفاً في أولى مبارياته لهذا الموسم", "وسجل دان ندوي وليام ديلاب هدفيه، فيما أحرز هاريسون أرمسترونغ هدفه الأول هذا الموسم لإيفرتون"], ["بتسديدة قوية من اليمين", "بتسديدة بالقدم اليمنى"], ["على الرغم من استحواذ إيفرتون على الكرة بنسبة 53% واستحواذها على التسديدات (8) مقارنة بـ 18 لتسديدة لنوتينغهام، إلا أن الفريق المضيف كان أكثر إنتاجية في الفرص المحققة (5) وتسديداته على المرمى (5).", "ورغم استحواذ إيفرتون على الكرة بنسبة 53%، تفوّق الفريق المضيف في التسديدات (18 مقابل 8) والفرص المحققة (5 مقابل 3) والتسديدات على المرمى (5 مقابل 3). وأضاف ليام ديلاب الهدف الثاني في الدقيقة 60 من هجمة مرتدة بتمريرة من إبراهيم سنغاري، ثم قلّص هاريسون أرمسترونغ الفارق لإيفرتون برأسية من ركنية في الدقيقة 75 بتمريرة من جيمس غارنر، وهو هدفه الأول هذا الموسم."]]},
  // عنوان عام («نتائج متباينة») لا يذكر النتيجتين: يُستبدل بعنوان يذكر الفرق والحدث كما في الخبر
  'n457ec35c05fbde': {"title": "اتحاد العاصمة يتعادل مع الصفاقسي في الكونفدرالية والأهلي يهزم الرجاء"},
  'k-acf392261457840a': {"rep": [["عبر منصة DAZN", "عبر منصة دازن"]]},
  // فحص ساعي 21 ديسمبر 11:30 مكة: العنوان قدّم تقرير «جول» كإعلان رسمي من نابولي ووصف هدف يونايتد بـ«نجم» بينما النص يقول «شخصية كروية سابقة»
  'n73407ccb082c6c': {"title": "دي بروينه يرحل عن نابولي وأليجري باقٍ في منصبه بحسب تقرير جول", "rep": [["تستهدف فيه مانشستر يونايتد نجم سيتي السابق", "يستهدف فيه مانشستر يونايتد شخصية كروية سابقة في سيتي"]]},
  // فحص ساعي 21 ديسمبر 08:40 مكة: تقرير برايتون 4-0 إبسويتش: العنوان كتب «المضيف/الضيف» حرفياً ونسب هاتريك لغوميز (سجل هدفين، وغروس ومينتيه هدفين)، وهدف مينتيه 82 ناقص، واسم الملعب بالإنجليزية
  'm5795568': {"title": "برايتون 4-0 إبسويتش: ثنائية دييغو غوميز تقود الفوز في الجولة 16", "rep": [["سجلتها هداف الفريق دييغو غوميز بهاتريك.", "سجل منها دييغو غوميز هدفين وأضاف باسكال غروس ويانكوبا مينتيه هدفين."], ["ملعب American Express Stadium في Falmer, East Sussex", "ملعب أميكس في فالمر بمقاطعة شرق ساسكس"], ["انتهت الشوط الأول بتقدم برايتون 1-0، ليستمر الفوز في التوسع في الشوط الثاني.", "انتهى الشوط الأول بتقدم برايتون 1-0، واتسع الفارق في الشوط الثاني."], ["بتمريرة من ماكسيم دي كاوبر.", "بتمريرة من ماكسيم دي كاوبر، واختتم يانكوبا مينتيه الرباعية برأسية في الدقيقة 82 بتمريرة من دي كاوبر أيضاً."]]},
  // فحص ساعي 21 ديسمبر 08:40 مكة: «فوز كبير» لأرسنال كان 3-2 على مانشستر يونايتد ولم يُذكر في النص، و«الأنجليزي»
  'w47-2026-12-21': {"title": "أرسنال يتصدر الدوري الإنجليزي بـ37 نقطة بعد الفوز 3-2 على مان يونايتد", "rep": [["الدوري الأنجليزي", "الدوري الإنجليزي"], ["حيث حقق أرسنال فوزاً ثقيلاً ليصبح المتصدر برصيد 37 نقطة.", "حيث فاز أرسنال على مانشستر يونايتد 3-2 ليتصدر برصيد 37 نقطة."], ["بعدد من النتائج المتباينة، حيث فاز نيوكاسل", "بعدد من النتائج المتباينة، حيث فاز أرسنال على مانشستر يونايتد 3-2، وفاز نيوكاسل"]]},
  // فحص ساعي 21 ديسمبر 08:40 مكة: تصريح ميسي «سأفتقد المنتخب» لا «ندم»، وجملة ختامية مختلقة
  'n97792eba5cb6da': {"title": "ليونيل ميسي: فخور بالتتويج بكأس العالم أمام والديّ وسأفتقد المنتخب دائماً", "rep": [["معبراً عن ندمه الشديد على انتهاء مسيرته مع المنتخب الوطني.", "مؤكداً أن الابتعاد عن المنتخب أمر سيفتقده دائماً."], ["التي خاضتها فريقه", "التي خاضها فريقه"], ["تنتظر المحطة الرياضية مستقبل ليونيل ميسي بعد هذا التصريح الذي يوثق لحظة تاريخية في مسيرته الكروية.", "ويعكس هذا التصريح اعتزاز ميسي بلقب كأس العالم الذي حققه مع الأرجنتين."]]},
  // فحص ساعي 21 ديسمبر 08:40 مكة: تريزيجيه لاعب الرياض لا الهلال (نُسب «نجمه» للهلال)، و«يرتبط بالمركز»
  'n519d39528cd32e': {"title": "الهلال يواجه الرياض في دوري روشن وتريزيجيه يغيب عن الرياض (اليوم السابع)", "rep": [["غياب نجمه تريزيجيه", "غياب تريزيجيه نجم الرياض"], ["بينما يرتبط الرياض بالمركز الخامس عشر", "بينما يحتل الرياض المركز الخامس عشر"]]},
  // فحص ساعي 21 ديسمبر 05:40 مكة: قصة أرقام نُشرت بعنوان هو تاريخ اليوم ونص عام بلا أرقام فيه مبالغة غير موجودة في البيانات («يحطم الرقم القياسي»، «تثير الريبة») — أُعيدت كتابتها من نتائج الفريق في تيفو (/api/tteam?id=6379)
  's53-6379-2026-12-21': {"title": "باريس إف سي بلا هزيمة في آخر 4 مباريات على أرضه بالدوري الفرنسي", "rep": [["سلسلة من غير الهزائم: باريس إف سي يحطم الرقم القياسي في الدوري الفرنسي", "فاز باريس إف سي في ثلاث من آخر أربع مباريات على أرضه في الدوري الفرنسي وتعادل في الرابعة، قبل استضافة لوهافر يوم 3 يناير."], ["حقق فريق باريس إف سي إنجازاً رياضياً بارزاً في خضم منافسات الدوري الفرنسي، حيث أطاح بسلسلة طويلة من الأرقام القياسية المتعلقة بالأداء على أرضه. في خضم موسم 2026/2027، يواصل الفريق تقييد أرضه أمام منافسيه، مسجلاً سلسلة من النتائج الإيجابية التي تثير الريبة والاستغراب في أوساط المحللين.", "لم يخسر باريس إف سي في آخر أربع مباريات خاضها على أرضه في الدوري الفرنسي موسم 2026/2027: فاز على ستاد رين 4-3 وعلى موناكو 3-1 وعلى أنجيه 4-0، ثم تعادل مع لومان 0-0. وفي المقابل خسر خارج أرضه أمام لانس 1-2 وبريست 0-1 وباريس سان جيرمان 0-2، وفاز على أوكسير 1-0.\n\nويستضيف الفريق لوهافر يوم الأحد 3 يناير 2027 في مباراته التالية بالدوري، ثم تولوز يوم 17 يناير."]]},
  // عنوان عام لا يذكر أنه منسوب لمصدر، واسم الموقع مكتوب «يلاكورة»
  'na2903ad4055505': {"title": "تجديد عقد هاني مع الأهلي: حوافز وقاعدة استثنائية وفق يلا كورة", "rep": [["يلاكورة", "يلا كورة"]]},
  // خطآن لغويان: «تتطلع برشلونة» وجملة أرقام بيدري الناقصة
  'na2346e26fe15f2': {"rep": [["تتطلع برشلونة", "يتطلع برشلونة"], ["هذا الموسم لم يسجل وتمريرة حاسمة واحدة في 310 دقيقة لعب", "هذا الموسم لم يسجل أي هدف وقدّم تمريرة حاسمة واحدة في 310 دقائق لعب"]]},
  // فحص ساعي 20 ديسمبر 23:45 مكة: عنوان طويل غامض («رقماً قياسياً سيئاً» غير مفسَّر)، «في الأحد،» و«تستعد أرسنال» خطآن لغويان، وتصنيف «انتقالات» خاطئ (الترتيب والنتيجة من /api/standings?code=PL و af1557517)
  'n29aa6770333162': {"title": "مانشستر يونايتد في قاع الدوري الإنجليزي بعد خسارته أمام أرسنال 3-2", "rep": [["في الأحد، ", "يوم الأحد "], ["تستعد أرسنال", "يستعد أرسنال"]], "card": {"label": "أخبار الأندية"}},
  // فحص ساعي 20 ديسمبر 19:25 مكة: بارنز سجّل هدفين وصنع هدفاً (لا «ثلاثية»)، اسم الملعب بحروف لاتينية، والنص مبتور بعد الهدف الأول (الأهداف من /api/tmatch?id=5795567)
  'm5795567': {"title": "برينتفورد 1-4 نيوكاسل: هدفان وتمريرة حاسمة لهارفي بارنز", "rep": [["على ملعب Gtech Community Stadium", "على ملعب جيتيك كوميونيتي"], ["بعد تمريرة من إيغور تياغو.", "بعد تمريرة من إيغور تياغو.\n\nوردّ نيوكاسل بأربعة أهداف: عادل هارفي بارنز في الدقيقة 34 من ضربة حرة مباشرة بعد تمريرة لويس هول، ثم صنع لجولينتون هدف التقدم برأسية في الدقيقة 47، وأضاف بارنز الهدف الثالث في الدقيقة 51 بتسديدة باليسار من هجمة مرتدة بعد تمريرة جاكوب رامزي، قبل أن يختم ماتياس فرنانديز باردو الرباعية في الدقيقة 57 بعد تمريرة جاكوب ميرفي."]]},
  // فحص ساعي 20 ديسمبر 17:20 مكة: «تعاني نادي» خطأ نحوي، و«أحد لاعبيه الأساسيين» و«خطة بديلة» غير واردة في المصدر
  'n81e3d4bcf1e214': {"rep": [["تعاني نادي الأهلي من خسارة أحد لاعبيه الأساسيين، حيث أعلنت الإدارة عن حجم إصابة ميندي.", "أعلن نادي الأهلي عن حجم إصابة لاعبه ميندي."], ["يتطلع الفريق لوضع خطة بديلة للتعامل مع غياب اللاعب خلال المرحلة المقبلة.", "لم تتضمن عناوين المصادر تفاصيل عن مدة غياب اللاعب."]]},
  // العنوان منسوخ حرفياً من عنوان يلا كورة؛ «نشرته موقع» و«شائعاً غير مؤكد» خطآن نحويان
  'nac0ea8a983b63d': {"title": "إندريك ضمن لاعبين طلبوا الرحيل عن ريال مدريد علناً بحسب يلا كورة", "rep": [["بحسب ما نشرته موقع \"يلاكورة\" في خبر بعنوان \"ليس الأول.. إندريك ينضم إلى 5 نجوم طلبوا الرحيل عن ريال مدريد علناً\"", "بحسب ما نشره موقع يلا كورة"], ["ويُعد هذا الخبر حالياً شائعاً غير مؤكد", "ويبقى الخبر حتى الآن شائعة غير مؤكدة"], ["بحسب ما نشرته مصادر إعلامية", "بحسب ما نشره موقع يلا كورة"]]},
  // عنوان عام لا يذكر الرقم، و«ثمانية جولات» و«تجمع الفرصة على تسجيل هدفاً» خطآن، و«رقم تاريخي» مبالغة
  's47-8667-2026-12-20': {"title": "هال سيتي بلا خسارة في 8 مباريات على أرضه بالدوري الإنجليزي", "rep": [["لمدة ثمانية جولات متتالية", "في ثماني مباريات متتالية"], ["كما تجمع الفرصة على تسجيل هدفاً في كل من المباريات الست الأخيرة", "كما سجل هدفاً على الأقل في كل مباراة من مبارياته الست الأخيرة"], ["وهو رقم تاريخي يوازي", "وهو رقم يوازي"]]},
  // فحص ساعي 20 ديسمبر 14:20 مكة: سجل ريال مدريد في الترتيب 13 فوزاً وتعادل و3 هزائم (لا «خسارة واحدة»)، ونسبة الخبر إلى مصدره لأنه شائعة
  'n6c8593f89c2ba6': { title: 'مورينيو يرفض رحيل إندريك عن ريال مدريد في يناير بحسب إخبارنا', rep: [['جمع فيها 13 فوزاً وتعادلاً واحداً وخسارة واحدة', 'جمع فيها 13 فوزاً وتعادلاً واحداً و3 هزائم'], ['صرحت صحيفة إخبارنا بأن', 'ذكر موقع إخبارنا أن']] },
  // عنوان مبالغ («على عتبة التاريخ» و«تحطيم الأرقام») وعبارة خاطئة «يضعف رقمه القياسي»
  's54-8358-2026-12-20': { title: 'فرايبورج يسجل في 16 مباراة متتالية ويقترب من رقمه القياسي', rep: [['يواصل فريق فرايبورج تحطيم الأرقام القياسية في الدوري الألماني، حيث يهدد رقماً تاريخياً قديماً بفارق ضئيل قبل مواجهته القادمة.', 'يسجل فرايبورج في 16 مباراة متتالية بالدوري الألماني، على بعد مباراة واحدة من رقمه القياسي البالغ 17 مباراة في موسم 1994/1995.'], ['وهو ما يضعف رقمه القياسي البالغ 10 مباريات', 'بينما يبلغ رقمه القياسي في هذا الجانب 10 مباريات']] },
  // العنوان كان يوحي بأن الإساءات من جماهير ريال مدريد، والصحيح أنها من جماهير بويرتويانو الضيف
  'k-d61d8e611b9553dd': { title: 'باولا سيبولادا: إساءات من جماهير بويرتويانو أمام ريال مدريد ج' },
  // فحص ساعي 20 ديسمبر 11:20 مكة: سباق هدافي دوري روشن — عنوان هو اسم قسم («تفاصيل الصدارة») ونص بلا فقرة الهدافين، وإيفان توني إنجليزي لا «هولندي» (الأرقام من قائمة الهدافين: توني 19 في 14، رونالدو والنصيري 12)
  'r536-2026-12-20': { title: 'إيفان توني يتصدر هدافي دوري روشن بـ19 هدفاً وبفارق 7 أهداف', rep: [['الهولندي إيفان توني', 'الإنجليزي إيفان توني'],
    ['صناعة الألعاب\n\nفيما', '## صدارة الهدافين\n\nيتصدر الإنجليزي إيفان توني لاعب الأهلي قائمة هدافي دوري روشن السعودي برصيد 19 هدفاً في 14 مباراة، بفارق 7 أهداف عن كريستيانو رونالدو (النصر) ويوسف النصيري (الاتحاد) اللذين يتساويان في المركز الثاني بـ12 هدفاً لكل منهما.\n\n## صناعة الألعاب\n\nفيما']] },
  // سباق هدافي الدوري الفرنسي: سينايوكو وواهي يتقاسمان المركز الثالث (9 أهداف) لا الصدارة، وفارق ليبول عن غويري هدف واحد لا «فارق كبير»، و«موسم مثير للجدل» غير موجود في البيانات
  'r53-2026-12-20': { title: 'إستيبان ليبول يتصدر هدافي الدوري الفرنسي بـ12 هدفاً أمام غويري', rep: [['بينما يتصدر الترتيب مشتركاً للاعبان', 'بينما يتقاسم المركز الثالث اللاعبان'],
    ['يخوض الدوري الفرنسي موسماً مثيراً للجدل حول صاحب القميص الذهبي، حيث يتصدر القائمة إستيبان ليبول بفارق كبير عن منافسيه.', 'يتصدر إستيبان ليبول لاعب ستاد رين قائمة هدافي الدوري الفرنسي برصيد 12 هدفاً، بفارق هدف واحد عن أمين غويري لاعب مارسيليا.']] },
  // خبر صلاح: اسم الموقع التركي بحروف لاتينية داخل النص العربي
  'k-fc69c43bd04c5e7d': { rep: [['موقع A Haber', 'موقع إيه هابر']] },
  // فحص ساعي 20 ديسمبر 05:30 مكة: مصدر الخبر (موندو ديبورتيفو 18 ديسمبر) تصريح لجان بيير بابان ينصح أوليس لاعب بايرن باختيار باريس قبل ريال مدريد، لا «نجم ريال مدريد» يبدي رغبته في الانتقال
  // إنتر: العنوان بلا رقم السلسلة، و«استقرار نتيجي» صياغة ركيكة، وأقواس زائدة حول الموسم
  's55-8636-2026-12-20': { title: 'إنتر ميلان يسجل في 26 مباراة متتالية بالدوري الإيطالي', rep: [
    ['يتمتع فريق إنتر ميلان بأسلوب هجومي قوي وسلسلة استقرار نتيجي طويلة في الدوري الإيطالي.', 'سجل إنتر ميلان في 26 مباراة متتالية بالدوري الإيطالي، وأطول سلسلة تسجيل له بلغت 42 مباراة في موسم 2023/2024.'],
    ['في موسم [2023/2024]', 'في موسم 2023/2024']] },
  // فحص ساعي 19 ديسمبر 23:50 مكة: مصدر الخبر (موندو ديبورتيفو) يقول إن بيدري وتشافي إسبارت تعافيا وجلسا على الدكة أمام ريال سوسيداد، لا أن بيدري يغيب «أمام سيتي» بسبب إصابة
  na2346e26fe15f2: { title: 'بيدري وإسبارت جاهزان على دكة برشلونة أمام ريال سوسيداد', rep: [
    ['أعلنت مصادر إعلامية عن غياب بيدري عن مواجهة برشلونة أمام سيتي بسبب إصابة طفيفة، بينما أكد المدرب فليك جاهزية اللاعبين للعب.', 'عاد بيدري وتشافي إسبارت إلى قائمة برشلونة بعد تعافيهما من الإصابة وبدآ مواجهة ريال سوسيداد على مقاعد البدلاء، وأكد المدرب فليك أنهما جاهزان للعب.'],
    ['ذكرت مصادر إعلامية أن بيدري يغيب عن مواجهة برشلونة أمام سيتي بسبب «إصابة طفيفة». في المقابل، قال المدرب فليك إن بيدري وإسبارت جاهزان للعب ولكننا سنرى إن كانا سيشاركان.', 'عاد بيدري وتشافي إسبارت إلى قائمة برشلونة في آخر مبارياته لعام 2026 أمام ريال سوسيداد على ملعب كامب نو في الدوري الإسباني، بعد حصولهما على الإذن الطبي، وبدآ اللقاء على مقاعد البدلاء. وقال المدرب فليك إن مشاركتهما تعتمد على سير المباراة، لكن الاثنين جاهزان للعب.']] },
  // فحص ساعي 19 ديسمبر 23:50 مكة: نسبة الصفقة إلى مصدرها (فابريزيو رومانو) في العنوان
  // فحص ساعي 19 ديسمبر 21:50 مكة: الملخص نسب للاعب «رغبة في الانتقال للفرنسية» غير واردة في المصدرين، والاقتباس عن أوليسي (موندو ديبورتيفو) نُسب إلى «اللاعب» نجم ريال مدريد خطأً
  // فحص ساعي 19 ديسمبر 19:20 مكة: القادسية فاز 12 وتعادل 1 وخسر 3 في 16 مباراة (ترتيب دوري روشن) لا «خسارة واحدة»، وعنوان أوضح للبحث (المباراة في كأس السوبر السعودي af1658604)
  n35407d77d5b074: { title: 'ميندي يغيب عن الأهلي أمام القادسية في كأس السوبر السعودي', rep: [['جمع فيها 12 فوزاً وتعادلاً واحداً وخسارة واحدة', 'جمع فيها 12 فوزاً وتعادلاً واحداً وثلاث خسائر']] },
  // الملخص («الرقم القياسي البالغ 17») يناقض النص («يوازي الرقم القياسي»): صياغة محايدة بلا رقم غير مؤكد، وتصحيح «يغادر… استعداداته» و«رقم القياسي»، والعنوان يوضح أنه رقم النادي لا رقم الدوري
  's54-8358-2026-12-19': { title: 'فرايبورج يسجل في 16 مباراة متتالية ويهدد رقم النادي قبل شتوتجارت', rep: [['وهو رقم يهدد الرقم القياسي البالغ 17 مباريات في موسم 1994/1995.', 'وهي سلسلة تهدد أطول سلسلة تهديفية للنادي المسجلة في موسم 1994/1995.'], ['يغادر فريق فرايبورج استعداداته', 'يواصل فريق فرايبورج استعداداته'], ['وهو رقم يوازي الرقم القياسي الأطول الذي سجله الفريق في موسم 1994/1995', 'وهي سلسلة تهدد أطول سلسلة تهديفية للنادي، المسجلة في موسم 1994/1995'], ['لتجاوز رقم القياسي الحالي في التسجيل', 'لمواصلة سلسلته التهديفية أمام شتوتجارت']] },
  // فحص ساعي 19 ديسمبر 17:20 مكة: خبر مرموش — ملخص مبتور («التفاصيل»)، و«على وشك إتمام الصفقة» و«الشرط الوحيد دفع 60 مليوناً» تخالف المصدر (رومانو: الشراء إلزامي في 2027 بشرط بقاء توتنهام)
  n3c4dd6c79d069d: { title: 'عمر مرموش: توتنهام يشتريه نهائياً بـ60 مليون إسترليني إذا تجنب الهبوط', rep: [['التفاصيل', 'عمر مرموش ينتقل نهائياً من مانشستر سيتي إلى توتنهام في 2027 مقابل 50 مليون إسترليني و10 ملايين حوافز، بشرط بقاء توتنهام في الدوري الإنجليزي الممتاز بحسب فابريزيو رومانو.'], ['على وشك إتمام صفقة شراء لاعبه الحالي عمر مرموش من مانشستر سيتي بشكل نهائي', 'سيشتري لاعبه المعار عمر مرموش من مانشستر سيتي بشكل نهائي إذا بقي في الدوري الإنجليزي الممتاز'], ['على أن الشرط الوحيد لإنهاء انتقال مرموش هو دفع 60 مليون إسترليني، وسيتم ذلك خلال عام 2027', 'على أن قيمة الصفقة تصل إلى 60 مليون إسترليني، وأن الانتقال النهائي يتم خلال عام 2027']] },
  // اسم النادي «ريال سوسيداد» لا «سوسيداف»، و«ذكر موقع يلا كورة»
  n24c4b1d3afd593: { rep: [['ريال سوسيداف', 'ريال سوسيداد'], ['فيما ذكرت موقع يلاكورة', 'فيما ذكر موقع يلا كورة']] },
  // فحص ساعي 19 ديسمبر 14:20 مكة: معاينات الجولة 16 — عناوين مبتورة («المضيف ضد الضيف… و…») وأسماء ملاعب مخترعة (الملعب غير وارد في بيانات المباراة)
  m5795570p: { title: 'ليدز يونايتد ضد فولهام: موعد المباراة ومعاينة الجولة 16 من الدوري الإنجليزي', rep: [["لمواجهة مثيرة في أرضية ملعب 'إليوت بانك'، ضمن", 'لمواجهة ضمن']] },
  m5795565p: { title: 'بورنموث ضد كوفنتري سيتي: موعد المباراة ومعاينة الجولة 16 من الدوري الإنجليزي', rep: [['لكسب نقاط المباراة في ساحة "ديفون بارتيك"، حيث', 'لكسب نقاط المباراة، حيث'], ['19 ديسمبر 2026، على أرضية ملعب "ديفون بارتيك"، ضمن', '19 ديسمبر 2026، ضمن']] },
  m5795567p: { title: 'برينتفورد ضد نيوكاسل يونايتد: موعد المباراة ومعاينة الجولة 16 من الدوري الإنجليزي', rep: [['في مواجهة مثيرة ستشهد تفاعلاً كبيراً ضمن', 'ضمن'], ['تستعد فرقان من خارطة الدوري الإنجليزي الممتاز للقاء ملعب برينتفورد في مواجهة مثيرة', 'يستعد برينتفورد ونيوكاسل يونايتد للقاء على ملعب برينتفورد'], ['تستعد فرقان من خارطة الدوري الإنجليزي الممتاز للقاء ملعب برينتفورد', 'يستعد برينتفورد ونيوكاسل يونايتد للقاء على ملعب برينتفورد'], ['السبت، 19 ديسمبر 2026، بين', 'السبت، 19 ديسمبر 2026، في الساعة 16:30 بتوقيت الإمارات، بين']] },
  // فحص ساعي 19 ديسمبر 12:20 مكة: اسم المدرب ليوناردو جارديم لا «جيرار»
  'nfa658f5117f18c': { title: 'ليوناردو جارديم: موناكو نسي تجديد عقد مبابي', rep: [['جيرار جارديم', 'ليوناردو جارديم'], ['ذكر المدرب جارديم أن نادي موناكو قد نسي', 'ذكر المدرب ليوناردو جارديم أن نادي موناكو نسي']] },
  // مباراة ريال مدريد في كأس الملك كانت أمام ريال أفيلا (فاز 3-1 في 17 ديسمبر) لا تالافيرا
  'n58579df9617652': { title: 'مورينيو يعلن قائمة ريال مدريد لمواجهة ريال أفيلا في كأس الملك', rep: [['لخوض مواجهة تالافيرا في مسابقة كأس ملك إسبانيا. وذكرت إحدى المصادر أن المواجهة ستكون ضد أفيلا.', 'لخوض مواجهة ريال أفيلا في مسابقة كأس ملك إسبانيا.'], ['المدير الفني ريال مدريد، مورينيو،', 'المدير الفني لريال مدريد جوزيه مورينيو'], ['أعلن المدير الفني للفريق ريال مدريد، مورينيو،', 'أعلن المدير الفني لريال مدريد جوزيه مورينيو']] },
  // جملة «استلمت الجهات الرسمية بيانات تؤكد» غير واردة في المصدر: الخبر منسوب للجزيرة نت
  'n9a7b95152b5c5e': { title: 'السودان يطلب المشاركة في مونديال 2030 دون تصفيات بحسب الجزيرة نت', rep: [['استلمت الجهات الرسمية بيانات تؤكد أن السودان تقدم', 'أفادت الجزيرة نت بأن السودان تقدم']] },
  // عنوان أوضح ونسبة الشائعة لمصدرها
  'n36d6dce8279e16': { title: 'برشلونة يدرس ضم مدافع كولومبي من الإكوادور بحسب جول', rep: [] },
  // فحص ساعي 19 ديسمبر 08:20 مكة
  // كووورة: «يحسم الفوز بدوري أبطال أفريقيا» توحي بالتتويج باللقب؛ المباراة في الجولة 3 من دور المجموعات
  'k-b35f578aa23ee70b': {title: "الترجي 4-3 بترو أتلتيكو: المستوري يحسم الفوز في دوري أبطال أفريقيا", rep: []},
  // عنوان ركيك («مبارياته التصفيات») وصياغة الملخص
  'na21431cb185cf6': {title: "منتخب مصر: مواعيد مباراتي أنجولا وجنوب السودان في تصفيات أمم أفريقيا", rep: [["حيث ينتظر المواجهة أمام منتخبي أنجولا وجنوب السودان", "حيث يواجه منتخبي أنجولا وجنوب السودان"]]},
  // شائعة تُنسب لمصدرها في العنوان؛ تناقض «يتصدر... في المركز الثاني» (الجدول: الثاني 22 نقطة من 9) وأخطاء تأنيث
  'nb5980e97dac46d': {title: "الزمالك يتجه لفسخ عقد شركة الملابس بحسب صدى البلد", rep: [["يتصدر الزمالك ترتيب الدوري المصري الممتاز حالياً في المركز الثاني", "يحتل الزمالك المركز الثاني في ترتيب الدوري المصري الممتاز"], ["سجلت الأبيض آخر نتائجها الفوز على مضيفه الجونة (خارج أرضه) بنتيجة 2-1 في 23 نوفمبر 2026، متبوعة بفوزها على ضيفه المقاولون العرب (على أرضه) بنتيجة 2-1 في 28 أكتوبر 2026، وفوزها على مضيفه بترول أسيوط", "وكانت آخر نتائج الأبيض الفوز على مضيفه الجونة (خارج أرضه) بنتيجة 2-1 في 23 نوفمبر 2026، وقبلها الفوز على ضيفه المقاولون العرب (على أرضه) بنتيجة 2-1 في 28 أكتوبر 2026، والفوز على مضيفه بترول أسيوط"]]},
  // شائعة تُنسب لمصدرها، و«شائعاً غير مؤكد»؛ الترتيب مطابق (التاسع عشر 11 نقطة من 15)
  'nb20a9d176ec1ca': {title: "مانشستر يونايتد يبحث عن مهاجم بعد تعثر صفقة ماتيتا (شائعة)", rep: [["وهو خبر يعتبر شائعاً غير مؤكد في الوقت الحالي", "وهو خبر يبقى شائعة غير مؤكدة حتى الآن"]]},
  // عنوان عام لا يذكر المنافس؛ الترتيب والموعد مطابقان (الثاني 40 نقطة من 17، لاكورونيا الاثنين 21 ديسمبر)
  'n38c265d36cbf8a': {title: "ريال مدريد يتخطى أفيلا في كأس إسبانيا رغم غياب نجومه", rep: []},
  // «تتربص بجانب...» صياغة بلا معنى؛ الأرقام مطابقة
  'n472292ba207785': {title: "الزمالك: مصير المدير التنفيذي بين الإقالة وتجديد الثقة (شبكة تواصل)", rep: [["تثير التساؤلات المتداولة حول مستقبل المدير التنفيذي لنادي الزمالك، حيث تتربص بجانب تجديد الثقة به خيارات غير مؤكدة تشمل الإقالة، بحسب شبكة تواصل الإخبارية.", "تتداول تساؤلات حول مستقبل المدير التنفيذي لنادي الزمالك بين تجديد الثقة به والإقالة، دون قرار رسمي حتى الآن، بحسب شبكة تواصل الإخبارية."], ["حيث تتربص بجانب الإقالة أو تجديد الثقة به خيارات متاحة للإدارة.", "وأن الإدارة تملك خياري الإقالة أو تجديد الثقة به."], ["يتربع الزمالك حالياً على المركز الثاني", "يحتل الزمالك حالياً المركز الثاني"]]},
  // العنوان ركيك («عودة للاعب»)؛ اسم اللاعب غير وارد في المصدر فلا يُضاف
  'n858fe96f13dbc3': {title: "لاعب يعود بعد شهر من جراحة السرطان لمواجهة باريس سان جيرمان (شبكة تواصل)", rep: [["يعود لاعب كرة قدم إلى الملاعب", "يعود لاعب إلى الملاعب"]]},
  // تناقض «يتصدر... في المركز الرابع» (الجدول وقت النشر: الرابع 26 نقطة من 13) وأخطاء تأنيث
  'n4927ff02aa2931': {title: "إسماعيل صيباري لاعب بايرن ميونخ يبدأ مرحلة جديدة في التعافي من الإصابة", rep: [["الذي يتصدر ترتيب الدوري الألماني حالياً في المركز الرابع", "الذي كان يحتل المركز الرابع في ترتيب الدوري الألماني"], ["سجلت الفريق آخر نتائجها", "وسجل الفريق في آخر نتائجه"], ["وتستعد الفريق لمواجهة", "واستعد الفريق لمواجهة"]]},
  // تريزيجيه لاعب الرياض (لا «طُرد في مباراتي الرياض والاتحاد»)؛ فقرة أبها مختلقة؛ الرياض يستضيف الهلال 21 ديسمبر 14:45 غرينتش = 06:45 م بتوقيت الإمارات، والاتحاد ضد الشباب 17:00 غرينتش = 09:00 م (API-Football)
  'nf3b68d94d4b47a': {title: "تريزيجيه يغيب عن مواجهة الرياض والهلال بعد طرده أمام الاتحاد", rep: [["تعرض نجم تريزيجيه للطرد في لقائين متتاليين أمام الرياض والاتحاد، ما أدى إلى حظره من خوض مواجهة الهلال في الدوري السعودي.", "تعرض المصري تريزيجيه لاعب الرياض للطرد في مباراة فريقه أمام الاتحاد، ما يحرمه من خوض مواجهة الهلال في الدوري السعودي."], ["أن اللاعب تريزيجيه سيغيب", "أن تريزيجيه لاعب الرياض سيغيب"], ["وتعود الأسباب إلى تعرضه للطرد في مباراتي الرياض والاتحاد.", "ويعود ذلك إلى طرده في مباراة الرياض والاتحاد."], ["## سياق المواجهات", "## موعد مواجهة الهلال"], ["سبقت مواجهة أبها مباراة الهلال في الدوري، بينما سبقت مواجهة الاتحاد مباراة الرياض. وتنتظر الفريقان مواجهات قريبة في 21 ديسمبر؛ حيث يواجه الهلال الرياض في تمام الساعة السابعة والنصف مساء بتوقيت الإمارات، ويواجه الاتحاد الشباب في تمام الساعة العاشرة والنصف مساء بتوقيت الإمارات.", "يستضيف الرياض فريق الهلال يوم الاثنين 21 ديسمبر في تمام الساعة 06:45 م بتوقيت الإمارات، وفي اليوم نفسه يستضيف الاتحاد فريق الشباب في تمام الساعة 09:00 م بتوقيت الإمارات."]]},
  // فحص ساعي 19 ديسمبر 05:20 مكة: أرقام النصر نُسبت لرافينيا (لاعب برشلونة) وهي لفريق رونالدو؛ وصيغ الأيام
  'n013afdb3684f33': { rep: [['يلعب رافينيا حالياً مع نادي النصر السعودي، الذي', 'يلعب كريستيانو رونالدو مع نادي النصر السعودي، الذي'], ['بعد 16 مباراة شارك فيها في 13 فوزاً', 'بعد 16 مباراة حقق فيها 13 فوزاً'], ['بنتيجة 4-2 في الأربعاء', 'بنتيجة 4-2 يوم الأربعاء'], ['بنتيجة 2-1 في السبت', 'بنتيجة 2-1 يوم السبت'], ['بنتيجة 1-0 في الجمعة', 'بنتيجة 1-0 يوم الجمعة'], ['بنتيجة 0-1 في السبت', 'بنتيجة 0-1 يوم السبت'], ['بنتيجة 0-3 في الأحد', 'بنتيجة 0-3 يوم الأحد'], ['بنتيجة 3-3 في الأحد', 'بنتيجة 3-3 يوم الأحد'], ['أمام نادي سوسيداد الإسباني', 'أمام ريال سوسيداد الإسباني']] },
  // «الآزوري» لقب منتخب إيطاليا لا لاتسيو، و«يصدر»؛ العنوان بالنتيجتين (فروزينوني 2-6 لاتسيو، ليتشي 1-5 إنتر في 18 ديسمبر)
  'n65146808abdec7': { title: 'لاتسيو يكتسح فروزينوني 6-2 وإنتر يسحق ليتشي 5-1 قبل العطلة الشتوية', rep: [['يصدر نادي لاتسيو الدوري الإيطالي', 'يتصدر نادي لاتسيو الدوري الإيطالي'], ['سجلت "الآزوري" أحدث نتائجها', 'سجل لاتسيو أحدث نتائجه'], ['كما تعادلت المباراة الماضية مع ضيفه أتالانتا على أرضها', 'كما تعادل مع ضيفه أتالانتا على أرضه']] },
  // «يتصدر المركز الرابع» تناقض، و«تسعى فريق»
  'n6db511ae2c76fb': { rep: [['يتصدر بايرن ميونخ المركز الرابع', 'يحتل بايرن ميونخ المركز الرابع'], ['تسعى فريق بايرن ميونخ', 'يسعى فريق بايرن ميونخ']] },
  // العنوان يقدّم الشائعة كحقيقة
  'nf4c6982b7c9fe9': { title: 'ريال مدريد ونجل فالفيردي: شائعة انتقال غير مؤكدة (365 سكورز)', rep: [['ريال مدريد يتصدر ترتيب الدوري الإسباني حالياً من المركز الثاني', 'ريال مدريد يحتل المركز الثاني في الدوري الإسباني حالياً'], ['وتعادلاً واحداً وخسارة ثلاثة', 'وتعادلاً واحداً وثلاث خسارات']] },
  // عنوان أقوى للبحث من عنوان المصدر نفسه
  'na1dd06819eb30f': { title: 'هل يرحل بوندارينكو عن الأهلي مبكراً بعد هجوم الجماهير واستبعاده؟' },
  'nae6c319b0ef539': { rep: [['سجلت ريال مدريد أحدث نتائجها', 'سجل ريال مدريد أحدث نتائجه'], ['بينما سجلت باريس سان جيرمان فوزها الأخير', 'بينما سجل باريس سان جيرمان فوزه الأخير'], ['تصريحاً لللاعب', 'تصريحاً للاعب']] },
  // جملة مقلوبة المعنى («تشيلسي يستهدفه نادي مانشستر»)
  'n4b33a44f7decf6': { rep: [['تشيلسي يستهدفه نادي مانشستر لضم مدافع من صفوفه', 'يستهدف نادي مانشستر ضم مدافع من صفوف تشيلسي'], ['سجلت تشيلسي أحدث نتائجها', 'سجل تشيلسي أحدث نتائجه'], ['تستعد تشيلسي لمواجهة', 'يستعد تشيلسي لمواجهة']] },
  // فحص ساعي 17 ديسمبر 11:20 مكة: وسم «المصري» (نادي المصري) من صفة «مهاجمه المصري»، وعنوان أوضح للبحث
  'k-1e79b622e7741bdb': { title: 'محمد صلاح يغيب عن طرابزون سبور أمام النجم الأحمر بإصابة الفخذ', untag: [101762] },
  // «مهاجم برشلونة المصري» صفة لا نادي المصري
  'k-aed8258972bb2919': { untag: [101762] },
  // «الاتفاق» و«إبسويتش تاون» غير مذكورين في الخبر
  'k-2fabeaed035d7245': { untag: [101915, 9902] },
  // «الريان» مدينة النهائي لا نادي الريان، و«الهلال» غير مذكور؛ وحسابا الإحصاء بحروف لاتينية داخل النص العربي
  'k-7eb0ba62ca78f273': { title: 'باريس سان جيرمان بطل إنتركونتيننتال 2026: أرقام قياسية لإنريكي وماركينيوس', rep: [['حساب Stats Foot', 'حساب ستاتس فوت'], ['وبحسب OptaJean', 'وبحسب أوبتا جان']], untag: [101898, 2529] },
  // «يونايتد» (نادٍ آخر) و«ماوريسيو» اللاعب وناديه بالميراس: المقصود المدرب ماوريسيو بوتشيتينو
  'k-bfad553637e30482': { untag: [1552577, 1059490, 10283] },
  // عنوان بفعل غير مضبوط وجملة ختامية فارغة
  'n4feb6e088fb98b': { title: 'دين هاوسن: الإصابة تبعده عن ريال مدريد حتى العام الجديد', rep: [['فريقه يستعد لمواجهة صعبة قريباً.', 'يلعب ريال مدريد مباراته المقبلة أمام ديبورتيفو لاكورونيا يوم الاثنين 21 ديسمبر.']] },
  // فحص ساعي 16 ديسمبر 21:20 مكة: اسم الشبكة الفرنسية بحروف لاتينية داخل النص العربي (العنوان والملخص والنص)
  'k-88403608d04650eb': { rep: [['RMC Sport', 'آر إم سي سبورت']] },
  // فحص ساعي 16 ديسمبر 17:20 مكة: وسوم خاطئة — «الاتفاق» كلمة عامة (اتفاق العقد) لا نادي الاتفاق، و«قطر» مكان مونديال 2022 لا نادي قطر، و«ويليام» هو ويليام ساليبا لا الظهير البرازيلي ويليام
  'k-68dd4870fcbd15ad': { untag: [101915, 101900] },
  'k-83b71c0f34c6f16d': { untag: [581920] },
  // أسماء شركات صلاح وشبكة CNN بحروف لاتينية داخل النص العربي
  'k-756ecbabf2faa258': { rep: [['شبكة CNN', 'شبكة سي إن إن'], ['- Salah UK Commercial Limited', '- صلاح يو كيه كوميرشال المحدودة'], ['- MOS Real Estate Ltd', '- إم أو إس ريل إستيت المحدودة'], ['- MOS Investors Limited', '- إم أو إس إنفستورز المحدودة'], ['- Trinity Kensington Ltd', '- ترينيتي كنسينغتون المحدودة']] },
  // عنوان لا يذكر النادي ولا ينسب الخبر غير المؤكد إلى التقارير
  'n1ff2bf5f8487a0': { title: 'محمد صلاح: تقارير عن إصابة تهدد مشاركته مع طرابزون سبور أمام فنربخشة', rep: [['بـ خطتين', 'بخطتين']] },
  // فحص ساعي 16 ديسمبر 15:20 مكة: «yoاجه» بحروف لاتينية، و«مرحلة الخبر غير مؤكدة» غير صحيحة — سكاي نيوز عربية تؤكد الاعتداء وبيان سرقسطة يدينه
  'nbefa5390fdf612': { title: 'حافلة برشلونة تتعرض لاعتداء قبل مواجهة سرقسطة في كأس الملك', rep: [['yoاجه', 'يواجه'], ['وذكرت المصادر أن مرحلة الخبر غير مؤكدة.', 'ووقع الاعتداء يوم الثلاثاء لدى وصول الحافلة إلى ملعب ريال سرقسطة في كأس ملك إسبانيا، وانتهت المباراة بفوز برشلونة 3-0.']] },
  // وسوم خاطئة: إبسويتش تاون والدوري الإنجليزي لا علاقة لهما بقضية ريال مدريد ورابطة الليجا؛ «تورينو» في خبر بالدي هي المدينة لا النادي، و«خوان» هو خوان لابورتا لا لاعب
  'k-98fe5c9dd7774755': { untag: [9902, 47] },
  'k-04113768d11fad2f': { untag: [9804, 2096677] },
  // فحص ساعي 16 ديسمبر 11:40 مكة: خبر سباق هدافي الإنجليزي كُتب من قائمة تيفو المجمّدة — الأرقام الحالية من API-Football (هالاند 13 في 15، جاكسون 9، كالفرت لوين 8، رايس 6 تمريرات)
  'r47-2026-12-16': { title: 'هالاند يتصدر هدافي الدوري الإنجليزي بـ13 هدفاً ورايس الأكثر صناعة', rep: [['برصيد 10 أهداف في 12 مباراة', 'برصيد 13 هدفاً في 15 مباراة'], ['محافظاً على المركز الأول بفارق كبير عن منافسيه.', 'متقدماً بفارق 4 أهداف على أقرب ملاحقيه.'], ['يتصدّر ديكلان رايس قائمة الصناعين برصيد 5 تمريرات حاسمة في 11 مباراة، متقدماً على فلوريان فيرتس وإيفانيلسون اللذين حققاً أيضاً 5 تمريرات حاسمة في 12 مباراة.', 'يتصدّر ديكلان رايس (أرسنال) قائمة الصناعين برصيد 6 تمريرات حاسمة في 14 مباراة، يليه إيفانيلسون (بورنموث) وبيدرو نيتو (تشيلسي) وفلوريان فيرتس (ليفربول) برصيد 5 تمريرات حاسمة لكل منهم في 15 مباراة.'], ['في المركز الثاني يقع ألكسندر إيزاك برصيد 7 أهداف في 11 مباراة، بينما يشترك في المركز الثالث إيفانيلسون وماركوس تافيرنير ونيكولاس جاكسون وتييرنو باري برصيد 6 أهداف في 12 مباراة لكل منهم.', 'في المركز الثاني يأتي نيكولاس جاكسون (أستون فيلا) برصيد 9 أهداف في 14 مباراة، ثم دومينيك كالفرت لوين (ليدز يونايتد) ثالثاً برصيد 8 أهداف في 15 مباراة، بينما يتشارك تييرنو باري (إيفرتون) وألكسندر إيزاك (ليفربول) وأولي ماكبيرني (هال سيتي) المركز الرابع برصيد 7 أهداف لكل منهم.']] },
  // مانشستر سيتي 5-0 برادفورد (af1647903): أحداث API-Football تُظهر خمسة تبديلات لبرادفورد لا ثلاثة
  'k-d558c40e71930863': { rep: [['فيما أجرى مدربه مايكل داف ثلاثة تبديلات', 'فيما أجرى مدربه مايكل داف خمسة تبديلات']] },
  // فحص ساعي 16 ديسمبر 05:30 مكة: ترتيب ونتائج من نسخة تيفو المجمّدة (سيتي 15 مباراة و28 نقطة، ثانٍ؛ آخر مبارياته 3-3 مع تشيلسي 12 ديسمبر — API-Football)، و«التعادل السلبي 2-2»، وجملة مختلقة عن «الأندية الإسبانية»
  'n90852e247f129f': { title: 'أتلتيكو مدريد يستهدف ريان آيت نوري في يناير (تقارير)', rep: [['ذكرت وسائل الإعلام أن الأندية الإسبانية تستهدف الاحتفاظ باللاعب الذي يلعب حالياً لصالح مانشستر سيتي الإنجليزي.', 'ويلعب آيت نوري حالياً في صفوف مانشستر سيتي الإنجليزي.'], ['الذي يتصدر الدوري الإنجليزي الممتاز حالياً برصيد 28 نقطة بعد 15 مباراة. حقق الفريق 8 انتصارات وتعادلين وخسر 3 مباريات.', 'الذي يحتل المركز الثاني في الدوري الإنجليزي الممتاز برصيد 28 نقطة بعد 15 مباراة، إذ حقق 8 انتصارات و4 تعادلات وخسر 3 مباريات.'], ['في آخر المباريات، تعادل مانشستر سيتي مع أرسنال 2-2 خارج أرضه (الأحد 29 نوفمبر)، وتعادل مع فولهام 1-1 على أرضه (السبت 21 نوفمبر)، وخسر أمام نوتينغهام فورست 1-3 خارج أرضه (السبت 7 نوفمبر).', 'وفي آخر مبارياته بالدوري تعادل مانشستر سيتي مع ضيفه تشيلسي 3-3 (السبت 12 ديسمبر).'], ['بالتعادل السلبي 2-2', 'بالتعادل 2-2']] },
  'n9b2ebda03b5a95': { title: 'ريان آيت نوري يعود للتسجيل مع مانشستر سيتي بعد غياب 48 يوماً', rep: [['برصيد 23 نقطة بعد 12 مباراة، حيث فاز في 7 مباريات وتعادل في 2 مباريات وخسر في 3 مباريات.', 'برصيد 28 نقطة بعد 15 مباراة، حيث فاز في 8 مباريات وتعادل في 4 وخسر في 3.'], ['كانت التعادل 2-2 مع مضيفه أرسنال (خارج أرضه) بتاريخ 29 نوفمبر 2026، والتعادل 1-1 مع ضيفه فولهام (على أرضه) بتاريخ 21 نوفمبر 2026، والخسارة 1-3 أمام مضيفه نوتينغهام فورست (خارج أرضه) بتاريخ 7 نوفمبر 2026.', 'كانت التعادل 3-3 مع ضيفه تشيلسي على ملعب الاتحاد يوم السبت 12 ديسمبر 2026.']] },
  // عنوان ضعيف للبحث؛ ومباراة أرسنال ومانشستر يونايتد 20 ديسمبر على ملعب أرسنال
  'n51b5221894f32f': { title: 'نصير مزراوي يشعل صراعاً إيطالياً تركياً في الميركاتو الشتوي (تقارير)', rep: [['وتتواجد مانشستر يونايتد في مواجهة قادمة أمام أرسنال', 'ويستعد مانشستر يونايتد لمواجهة مضيفه أرسنال']] },
  // فحص ساعي 15 ديسمبر 23:20 مكة: موعدان متناقضان لمباراة واحدة؛ الهلال ضد أبها 16:00 غرينتش = 20:00 بتوقيت الإمارات (API-Football وتيفو)
  'nd5cf07c17c1afb': { rep: [['حيث تقام في تمام الساعة 21:30 بتوقيت الإمارات للهلال، والساعة 20:00 بتوقيت الإمارات لأبها.', 'في تمام الساعة 20:00 بتوقيت الإمارات.']] },
  // «أخبار جوجل» مجمّع أخبار لا وسيلة إعلام؛ وعنوان أوضح للبحث يذكر الحالة
  'nd97a6be9943359': { title: 'محمود عاشور: لا ركلة جزاء للزمالك في مباراة سموحة', rep: [['ونجم الجماهير وأخبار جوجل،', 'ونجم الجماهير،']] },
  // فحص ساعي 15 ديسمبر 21:25 مكة: حروف لاتينية (MLS) داخل النص العربي
  'k-93a8a16c6767908d': { rep: [['الدوري الأمريكي MLS لموسم', 'الدوري الأمريكي لموسم'], ['أفضل لاعب في MLS لعام', 'أفضل لاعب في الدوري الأمريكي لعام']] },
  // فحص ساعي 15 ديسمبر 23:30 مكة: عنوان مبهم بلا اسم النادي؛ الخبر شائعة من شبكة تواصل الإخبارية عن صفقة أوروبية للأهلي
  'n629c7db8c246c3': { title: 'الأهلي يقترب من صفقة أوروبية بحسب شبكة تواصل الإخبارية', rep: [] },
  // «الراقي» لقب نادي الأهلي لا مدرب، و«موقع» مذكر
  'n7e9edffec81a96': { rep: [['ذكرت موقع "يلاكورة"', 'ذكر موقع "يلاكورة"'], ['اختباراً مهماً للمدرب الراقي', 'اختباراً مهماً للراقي']] },
  // فالنسيا ليس في دوري أبطال أوروبا: التعادل أمامه في الدوري الإسباني
  'k-a90752fec13a01a3': { rep: [['- تعادلان أمام آيندهوفن وفالنسيا أبعداه عن المراكز الثمانية الأولى في دوري أبطال أوروبا.', '- تعادلان أمام آيندهوفن في دوري أبطال أوروبا (أبعده عن المراكز الثمانية الأولى) وأمام فالنسيا في الدوري الإسباني.']] },
  // فحص ساعي 15 ديسمبر 11:20 مكة: النص لا ينقل إلا تصريحات الجهاز الفني للزمالك (لا «الجهازين الفنيين للزمالك وسموحة» ولا انتقاد للتغييرات)، والنتيجة سموحة 1-0 الزمالك (af1612299)
  'n82936d4b63a5e8': { title: 'سموحة 1-0 الزمالك: معتمد جمال يشرح أسباب الخسارة', rep: [['تداولت وسائل الإعلام المختلفة تصريحات من الجهازين الفنيين للزمالك وسموحة حول أسباب الخسارة الأخيرة للفريق الأبيض، حيث ذكر المدربان الأسباب وانتقد أحدهما التغييرات الأخرى.', 'تداولت وسائل الإعلام تصريحات الجهاز الفني للزمالك حول أسباب خسارة الفريق الأبيض أمام سموحة 1-0 في الدوري المصري، بين إهدار الفرص والإصابات والتمسك بالمنافسة على اللقب.']] },
  // فحص ساعي 15 ديسمبر 08:30 مكة: اللاعب فرانشيسكو كونسيساو (يوفنتوس) لا «كونساو»، والوكيل خورخي مينديز قال إن القرار ليوفنتوس — لا «مفاوضات بين ناديي ليفربول ومانشستر يونايتد» (المصدر 365Scores)
  'n97597072a96a0d': { title: 'فرانشيسكو كونسيساو: مينديز يرد على اهتمام ليفربول ومانشستر يونايتد', rep: [['كشفت مصادر إعلامية عن تفاصيل مفاوضات جارية بين ناديي ليفربول ومانشستر يونايتد تتعلق باللاعب كونساو.', 'أكد خورخي مينديز، وكيل فرانشيسكو كونسيساو جناح يوفنتوس، أن قرار رحيل اللاعب يعود إلى إدارة النادي الإيطالي، وسط أنباء تربطه بليفربول ومانشستر يونايتد، بحسب موقع 365Scores.'], ['ذكرت مصادر إعلامية أن وكيل اللاعب كونساو كشف حقيقة مفاوضات جارية بين ناديي ليفربول ومانشستر يونايتد. تركز المفاوضات حالياً على الوضع الراهن للصفقة.', 'ذكر موقع 365Scores أن خورخي مينديز، وكيل الجناح البرتغالي فرانشيسكو كونسيساو لاعب يوفنتوس، أكد لشبكة سكاي سبورت إيطاليا أن اللاعب سعيد في يوفنتوس وأن القرار النهائي بشأن رحيله يعود إلى إدارة النادي، وسط أنباء تربطه بمانشستر يونايتد ونيوكاسل يونايتد وليفربول.']] },
  // فحص ساعي 15 ديسمبر 08:30 مكة: تقدير الأسابيع الثمانية مضى منها أربعة عند 20 نوفمبر (كما في مصدر كووورة)، وإلا لا يستقيم موعد 18 ديسمبر
  'k-5852e6f35cfc5bce': { rep: [['قدّر في 20 نوفمبر مدة الإصابة بنحو ثمانية أسابيع، ما كان يعني', 'قدّر في 20 نوفمبر مدة الإصابة بنحو ثمانية أسابيع مضى منها أربعة، ما كان يعني']] },
  // فحص ساعي 15 ديسمبر 05:30 مكة: «اخبارنا» موقع لا صحيفة
  'nec4f6dbafa9749': { rep: [['صحيفة اخبارنا', 'موقع أخبارنا']] },
  // فحص ساعي 15 ديسمبر 05:30 مكة: أخطاء لغوية («في السبت الماضي») وجملة مضطربة؛ الأرقام مطابقة (ملقا 0-6، سيلتا 4-1، أتلتيكو 2-1 فجر الخميس 3 ديسمبر بتوقيت الإمارات)
  'n309ababbcec5bf': { rep: [['ذكرت مصادر إعلامية عدة موعد ومستوى مباراة', 'تناولت مصادر إعلامية عدة موعد مباراة'], ['سجل النادي أحدث نتائجه في الدوري في السبت الماضي بفوزه', 'وجاءت أحدث نتائجه في الدوري يوم السبت الماضي بفوزه'], ['بنتيجة 4-1 في الأحد الماضي', 'بنتيجة 4-1 يوم الأحد الماضي'], ['بنتيجة 2-1 في الخميس الماضي', 'بنتيجة 2-1 يوم الخميس الماضي'], ['يخوض برشلونة مواجهة قادمة في الدوري الإسباني ضد ريال سوسيداد', 'يستضيف برشلونة ريال سوسيداد في الدوري الإسباني']] },
  // فحص ساعي 15 ديسمبر 05:30 مكة: فقرة «ماذا بعد؟» تخمين غير وارد في المصادر
  'n3a8bff3997efc9': { rep: [['\n\n## ماذا بعد؟\nتنتظر الأوساط الرياضية أن تطرح القيادات المصرية خيارات جديدة لقيادة المنتخب في المرحلة المقبلة.', '']] },
  // فحص ساعي 15 ديسمبر 05:30 مكة: العنوان منسوخ من عنوان المصدر ولا يبدأ باسم اللاعب
  'nb0b2a7e5a1a6d5': { title: 'محمد صلاح: مصدر في طرابزون سبور يكشف موقفه من مباراة النجم الأحمر' },
  // فحص ساعي 14 ديسمبر 23:20 مكة: ترتيب النتائج معكوس زمنياً (نيوم 27 نوفمبر ثم الخليج 4 ديسمبر ثم الأهلي 11 ديسمبر)، واسم اللاعب أولاً في العنوان
  'n19306ff447c761': { title: 'دومبيا يقترب من العودة إلى الاتحاد بعد غياب طويل', rep: [['ثم تعادل خارج أرضه مع مضيفه الخليج بنتيجة 2-2، وفاز على ضيفه نيوم على أرضه بنتيجة 1-0', 'بعد تعادله خارج أرضه مع مضيفه الخليج بنتيجة 2-2، وفوزه قبلها على ضيفه نيوم على أرضه بنتيجة 1-0']] },
  // فحص ساعي 14 ديسمبر 11:30 مكة: أرقام قديمة ومتناقضة من ملف تيفو المجمّد — جدول API-Football: النصر ثانٍ برصيد 37 نقطة من 15 مباراة (12 فوزاً وتعادل وخسارتان)
  'ne5878881d33307': { rep: [['في وقت تتصدر فيه ناديه المركز الثالث في دوري روشن السعودي', 'في وقت يحتل فيه ناديه المركز الثاني في دوري روشن السعودي'], ['في دوري روشن السعودي برصيد 8 أهداف في 963 دقيقة لعب، محققاً معدل تقييم بلغ 7.43 دون أي تمريرة حاسمة.', 'في دوري روشن السعودي.'], ['يتصدر فيه فريق النصر ترتيب الدوري المحلي في المركز الثالث برصيد 31 نقطة بعد 13 مباراة، جمع خلالها 10 انتصارات و1 تعادل وخسارتين', 'يحتل فيه فريق النصر المركز الثاني في ترتيب الدوري برصيد 37 نقطة بعد 15 مباراة، جمع خلالها 12 انتصاراً وتعادلاً واحداً وخسارتين'], ['تستعد الفريق', 'يستعد الفريق']] },
  // فحص ساعي 14 ديسمبر 11:30 مكة: كوندي لاعب في برشلونة أصلاً (عقده حتى 2030) فلا يصح «خيار قادم»؛ وخطأ لغوي «يطرأها»
  'n0e31253e7abf1e': { title: 'جول كوندي قد يغيّر خطط برشلونة في الميركاتو', rep: [["حيث يُذكر اسم 'كوندي' كخيار قادم للنادي.", 'مرتبطة بمدافعه الفرنسي جول كوندي.'], ['قد يطرأها النادي على خططه', 'قد يُجريها النادي على خططه']] },
  // فحص ساعي 14 ديسمبر 09:00 مكة: هدف إسبي في الدقيقة 87 (af1570490) بعد دخوله في 79، لا 88
  'k-77291a6f0656604c': { rep: [['ليضع الكرة في الشباك عند الدقيقة 88', 'ليضع الكرة في الشباك عند الدقيقة 87'], ['واحتاج تسع دقائق فقط', 'واحتاج ثماني دقائق فقط']] },
  // فحص ساعي 14 ديسمبر 09:00 مكة: عنوان عام ومعلومات غير واردة في المصري اليوم (4437408): اللاعبان الونش ومصطفى محمد (كونيا سبور حالياً)، وتصريح شوقي ليس شائعة
  'n8deb16fda4e5ed': { title: 'نادر شوقي يكشف رفض الونش ومصطفى محمد الانتقال إلى الأهلي', rep: [['كشفت مصادر إعلامية عن اهتمام نادي الأهلي بضم لاعبين من الزمالك، إلا أن نادر شوقي أفاد بأن اللاعبين رفضوا العرض.', 'كشف وكيل اللاعبين نادر شوقي كواليس محاولاته لنقل محمود حمدي الونش مدافع الزمالك، ومصطفى محمد مهاجم الزمالك السابق وكونيا سبور التركي الحالي، إلى الأهلي، وأكد أن اللاعبين رفضا الانتقال.'], ['ذكرت صحيفة "المصري اليوم" أن نادر شوقي صرح بأن ثنائي من لاعبي نادي الزمالك رفض عرض انتقال للنادي الأهلي. وتم تصنيف هذه المعلومة كشائعة غير مؤكدة.', 'ذكرت صحيفة "المصري اليوم" أن وكيل اللاعبين نادر شوقي كشف رفض محمود حمدي الونش مدافع الزمالك، ومصطفى محمد مهاجم الزمالك السابق وكونيا سبور التركي الحالي، الانتقال إلى الأهلي.'], ['ينتظر المشجعون التأكد من مصداقية هذه الشائعات قبل أي تصريحات رسمية من الأندية.', 'تبقى تصريحات شوقي شهادة عن محاولات انتقال لم تكتمل، ولم يعلّق الناديان عليها رسمياً.']] },
  // فحص ساعي 14 ديسمبر 00:40 الإمارات: صلاح لاعب طرابزون سبور واستُبدل أمام فنربخشة (k-d57bcbac75b00c3d)، لا «أمام طرابزون سبور»؛ و«في الجول» موقع لا صحيفة
  'nf22284ac20821d': { title: 'محمد صلاح: توماس ريس يكشف سبب استبداله أمام فنربخشة', rep: [['سبب خروج محمد صلاح أمام طرابزون سبور بالدوري', 'سبب خروج محمد صلاح أمام فنربخشة بالدوري'], ['نقلت صحيفة "في الجول"', 'نقل موقع "في الجول"']] },
  // فحص ساعي 14 ديسمبر 00:40 الإمارات: أخطاء لغوية (تذكير برشلونة، «في السبت»)
  'n49319d5686920f': { title: 'لامين يامال وبيدري يقتربان من العودة لصفوف برشلونة', rep: [['وستواجه برشلونة ريال سوسيداد', 'ويواجه برشلونة ريال سوسيداد'], ['في المباراة التي أقيمت في السبت 12 ديسمبر', 'خارج أرضه في المباراة التي أقيمت يوم السبت 12 ديسمبر'], ['في 310 دقيقة لعب', 'في 310 دقائق لعب']] },
  // فحص ساعي 13 ديسمبر 21:45 مكة: جملة مضطربة عن الدرعية والخلود، ملخص عام، خطأ إملائي واستنتاج غير وارد في المصدر
  'n9e2630bb9ac242': { title: 'الهلال يستعيد ثلاثي المصابين قبل مواجهة أبها في دوري روشن', rep: [['يطمئن النادي السعودي بخيارات إضافية لقمة الدوري القادمة', 'الهلال يستعيد ثلاثة لاعبين مصابين قبل مواجهة أبها في دوري روشن السعودي يوم الخميس 17 ديسمبر، بحسب شبكة تواصل الإخبارية.'], ['ولم يكمل الهلال فوزه الأخير أمام الدرعية بنتيجة 3-0 إلا بعد تعادله مع مضيفه الخلود في مباراة خارج أرضه بنتيجة 2-2 يوم الجمعة 11 ديسمبر.', 'وكانت آخر مبارياته تعادلاً مع مضيفه الخلود 2-2 يوم الجمعة 11 ديسمبر.']] },
  'nb27f523565f0a5': { title: 'الهلال بدون سامرفيل: لغة الأرقام تكشف أثر غياب الجناح الهولندي', rep: [['"365 سكورزز"', '"365 سكورز"'], ['في مباراة الخلود ضد الهلال التي انتهت بالتعادل 2-2، أظهر الفريق قدرته على التعادل رغم غياب اللاعب.', 'وتعادل الهلال مع مضيفه الخلود 2-2 في آخر مبارياته.']] },
  // فحص ساعي 13 ديسمبر 17:30 مكة: عناوين عامة بلا اسم كامل أو نسبة للمصدر، و«تستضيف برشلونة» خطأ تذكير
  'nf636e78e35ea34': { title: 'طرابزون سبور ضد فنربخشة: سيناريوان بديلان تحسباً لغياب محمد صلاح', rep: [] },
  'ne7a770a823caa1': { title: 'برشلونة يستهدف ضم ثنائي من مانشستر سيتي بحسب إرم نيوز', rep: [['بينما تستضيف برشلونة ريال سوسيداد', 'بينما يستضيف برشلونة ريال سوسيداد'], ['وستواجه مانشستر سيتي هال سيتي', 'ويواجه مانشستر سيتي هال سيتي']] },
  // فحص ساعي 13 ديسمبر 14:30 مكة: عنوان ضعيف بلا تاريخ وفيه «لـ محمد»، وصياغة «يستضيف الأحد» و«تشمل جدول» ركيكة
  'n48ab0e5316593a': { title: 'مباريات الأحد 13 ديسمبر: نهائي مونديال الناشئين وظهور محتمل لمحمد صلاح', rep: [['يستضيف الأحد 13 ديسمبر 2026، نهائي', 'يشهد الأحد 13 ديسمبر 2026 نهائي'], ['يستضيف الأحد، 13 ديسمبر 2026، فعاليات', 'يشهد الأحد، 13 ديسمبر 2026، فعاليات'], ['تشمل جدول مباريات اليوم', 'يشمل جدول مباريات اليوم']] },
  // فحص ساعي 13 ديسمبر 11:20 مكة: «النهر» صوابها صحيفة «النهار» (annahar.com) والمصدر ظاهر بحروف لاتينية في البطاقة؛ صياغة «انتهت في السبت الماضي» ركيكة
  'ne2deb2a1db4e7e': { card: { source: 'النهار · شبكة تواصل الإخبارية' }, rep: [['و"النهر"', 'و"النهار"'], ['في المباراة التي انتهت في السبت الماضي', 'في مباراته الأخيرة']] },
  // «سجّل الفريق أحدث نتائجه التعادلي» خطأ نحوي؛ العنوان بلا نسبة للمصدر وهو خبر غير رسمي
  'n48cf948c15e49e': { title: 'أرسنال يدرس ضم الزلزولي في الانتقالات الشتوية (أخبارنا)', rep: [['سجّل الفريق أحدث نتائجه التعادلي 1-1 مع مضيفه توتنهام خارج أرضه', 'وجاءت أحدث نتائجه بالتعادل 1-1 مع مضيفه توتنهام']] },
  // فحص ساعي 13 ديسمبر 08:20 مكة: باريس سان جيرمان فاز بنسخة 2025 على فلامنجو (الذي أقصى بيراميدز في كأس التحدي كما يذكر الخبر نفسه) لا على بالميراس — خطأ منقول من مصدر كووورة
  'k-d59797507cdb73ec': { rep: [['وباريس سان جيرمان لقب الثانية بعد فوزه على بالميراس في النهائي', 'وباريس سان جيرمان لقب الثانية بعد فوزه على فلامنجو في النهائي']] },
  // كايسيدو لاعب تشيلسي (فريق ألونسو) لا مانشستر سيتي؛ الملخص يناقض العنوان ويضيف «تراجع أداء الفريق» غير الوارد في المصدر
  'nafd75812ebc8e9': { title: 'تشيلسي: ألونسو يكشف تفاصيل إصابة كايسيدو أمام مانشستر سيتي', card: { team: { id: 8455, name: 'تشيلسي' } }, rep: [['كشفت شبكة تواصل الإخبارية عن تفاصيل إصابة اللاعب كايسيدو التي تعرض لها أمام مانشستر سيتي، في ظل تراجع أداء الفريق في الموسم الحالي.', 'كشف المدرب ألونسو تفاصيل إصابة لاعب تشيلسي كايسيدو التي تعرض لها في المواجهة أمام مانشستر سيتي، بحسب ما نشرته شبكة تواصل الإخبارية.']] },
  // فحص ساعي 12 ديسمبر 23:45 مكة: كووورة تكتب «مالاجا» وموقعنا «ملقا» (af1570489)؛ العنوان لا يذكر الحدث بوضوح و«22» معلّقة في آخره
  'k-8b337687b1d9b549': { title: 'رافينيا يسجل من ركلة جزاء أديمي أمام ملقا وأرشيفو فار يؤيد القرار', rep: [['مالقا', 'ملقا']] },
  // العمري مدافع النصر (أصيب أمام الشباب في الدقيقة 10 بحسب كووورة) لا الهلال؛ و«المركز الثالث برصيد 34 من 14» سابق لفوز الشباب (النصر 37 من 15 معادلاً الهلال المتصدر)
  'nf08679f343a181': { title: 'عبدالإله العمري: إصابة مدافع النصر تهدد مشاركته في الكلاسيكو أمام الهلال', card: { team: { id: 101918, name: 'النصر' } }, rep: [['تحوم الشكوك حول مشاركة العمري', 'تحوم الشكوك حول مشاركة مدافع النصر عبدالإله العمري'], ['ذكرت هاول لينك أن إصابة العمري', 'ذكرت هاول لينك أن إصابة مدافع النصر عبدالإله العمري'], ['يحتل النصر المركز الثالث في دوري روشن السعودي برصيد 34 نقطة، جمعها من 14 مباراة، حيث حقق الفوز في 11 مباراة وتعادل في واحدة وخسر مباراتين. وقد اختتم النصر آخر مبارياته', 'يتساوى النصر مع الهلال المتصدر في دوري روشن السعودي برصيد 37 نقطة من 15 مباراة، بعدما اختتم آخر مبارياته']] },
  // «الموقع الرسمي للنادي الزمالك» خطأ لغوي في المصدر الظاهر، وتصنيف «منتخبات» لا يناسب خبر تكريم النادي
  'nf6d9efb4642f92': { title: 'الزمالك يتلقى تكريم رئيس الاتحاد الدولي للهوكي لاستضافة كأس العالم', card: { source: 'الموقع الرسمي لنادي الزمالك', label: 'أخبار الأندية' } },
  // فحص ساعي 12 ديسمبر 15:30 مكة: سبورت (عبر كووورة) تذكر خط الدفاع الذي صمد أمام أتلتيكو وسيتي بكوبارسي وإريك جارسيا وجيرارد مارتن، وكوندي عائد من الإصابة لا ضمنه
  'k-c73cf13490ff7664': { rep: [['خط دفاع يضم كوندي وباو كوبارسي وإريك جارسيا وجيرارد مارتن، وقد صمد', 'خط دفاع يضم باو كوبارسي وإريك جارسيا وجيرارد مارتن، صمد'], ['تأتي العودة في وقت استقر فيه فليك', 'تأتي العودة بعد أن استعاد فليك خدمات جول كوندي، وفي وقت استقر فيه']] },
  // فحص ساعي 12 ديسمبر 13:30 مكة: اليوم السابع يذكر تعيين باسم علي مديراً للكرة في المقاولون العرب، لا عودته للمشاركة لاعباً
  'n492882a8abda38': { title: 'باسم علي مديراً للكرة في المقاولون العرب بعد رحيله عن جهاز منتخب مصر', rep: [['## عودة للملاعب', '## مهمة إدارية جديدة'], ['أن باسم علي عاد للمشاركة مع فريق المقاولون العرب، وذلك في أول ظهور له مع النادي', 'أن باسم علي يستعد لبدء مهمته مديراً للكرة بالفريق الأول في المقاولون العرب بعدما عيّنه مجلس إدارة النادي، وذلك في أول ظهور له مع النادي'], ['يسجل باسم علي ظهوره الأول مع المقاولون العرب', 'يسجل باسم علي ظهوره الأول مديراً للكرة في المقاولون العرب']] },
  // فحص ساعي 12 ديسمبر 12:20 مكة: «للنادي الزمالك» خطأ لغوي، وعنوانا الوصل والنصر لا يذكران الحدث بصيغة البحث (المواعيد متحقق منها: 19:30 و21:30 بتوقيت الإمارات)
  'n64d1a484d5bc02': { title: 'الزمالك يستأنف تدريباته استعداداً لمواجهة سموحة في الدوري المصري', rep: [['الموقع الرسمي للنادي الزمالك', 'الموقع الرسمي لنادي الزمالك']] },
  'nc623508a98cbdd': { title: 'الوصل ضد الشارقة: موعد المباراة ومعاينة دوري أدنوك للمحترفين' },
  'n8d846167e19cf8': { title: 'النصر ضد الشباب: تقديم موعد المباراة 90 دقيقة في دوري روشن' },
  // فحص ساعي 12 ديسمبر 10:45 مكة: حروف لاتينية داخل النص العربي (RMC وTicketPlace وTEAMtalk)، وعنوان سيتي غامض («الخصم» تُقرأ منافساً لا خصم نقاط)
  'k-8a931b95c33bf985': { rep: [['شبكة RMC الفرنسية', 'شبكة آر إم سي الفرنسية'], ['منصة TicketPlace', 'منصة تيكت بليس']] },
  'k-442b144d5ebf0c24': { rep: [['موقع TEAMtalk الإنجليزي', 'موقع تيم توك الإنجليزي']] },
  'k-a57ddcb642739d5b': { title: 'مانشستر سيتي مهدد بخصم 42 إلى 77 نقطة وفق تقديرات بي بي سي' },
  // فحص ساعي 12 ديسمبر 08:30 مكة: ترتيب قديم (الهلال 33 نقطة من 12 مباراة والخلود 11 بـ15) والصحيح بعد التعادل 2-2: الهلال 37 في الصدارة والخلود ثامن بـ20 (كووورة)، و«CNN Arabic» بحروف لاتينية، وعنوان عام
  'n9de0cb7d4a6074': { title: 'إنزاغي: الهلال كان قادراً على تسجيل 9 أهداف أمام الخلود (الشرق الأوسط)', rep: [['يحتل الهلال المركز الأول في دوري روشن السعودي برصيد 33 نقطة من 12 مباراة، حيث فاز في 11 مباراة وخسر واحدة. وجاء', 'يتصدر الهلال دوري روشن السعودي برصيد 37 نقطة. وجاء'], ['يحتل الخلود المركز الحادي عشر برصيد 15 نقطة، بعد', 'يحتل الخلود المركز الثامن برصيد 20 نقطة، بعد'], ['في تقرير لـ CNN Arabic', 'في تقرير لشبكة سي إن إن عربية']] },
  // فحص ساعي 8 ديسمبر 23:30 مكة: خبر «شائعات انتقالات» بلا أي انتقال في مصدريه (موندو: أجواء أرسنال قبل استقبال الريال، وشبكة إخبارية: نجم مصاب يرافق البعثة) — الملخص اخترع انتقال لاعب من الريال إلى أرسنال
  'nfab2a987c23e69': { title: 'ريال مدريد قبل مواجهة أرسنال: نجم مصاب ينضم إلى البعثة بحسب تقارير', rep: [['تصدرت أخبار الانتقالات عناوين الصحافة الرياضية العالمية، تحديداً قبل مواجهة ريال مدريد وأرسنال، حيث تداولت وسائل الإعلام تقارير تتحدث عن إمكانية وصول لاعب من ريال مدريد للانضمام لصفوف أرسنال.', 'قبل مواجهة أرسنال وريال مدريد في دوري أبطال أوروبا، تناولت موندو ديبورتيفو أجواء أرسنال قبل استقبال الفريق الملكي، وذكرت شبكة إخبارية أن نجماً مصاباً في ريال مدريد ينضم إلى البعثة المسافرة.']] },
  // «Coman» بحروف لاتينية و«كوماني» خطأ إملائي، و«سوق الانتقالات الصيفي» يناقض يناير المذكور في الخبر نفسه، و«تعادلين سلبيين» والمذكور تعادل سلبي واحد
  'ndf0ec100bced89': { title: 'كينغسلي كومان يوصي بايرن ميونخ بالتعاقد مع نجم إنجليزي في يناير', rep: [['Coman', 'كومان'], ['كوماني', 'كومان'], ['لسوق الانتقالات الصيفي القادم', 'لسوق الانتقالات الشتوي القادم'], ['متبوعاً بتعادلين سلبيين أمام مضيفه هامبورغ بنتيجة 0-0، ثم تعادلاً', 'ثم تعادلاً سلبياً أمام مضيفه هامبورغ 0-0، وتعادلاً'], ['بحسب موقع FanPiece', 'بحسب موقع فان بيس']], card: { source: 'فان بيس' } },
  // الأهلي «يتصدر» وهو رابع، و«ثلاثية نظيفة أمام النصر والتعاون» والنتيجتان 3-1 (بيانات المباراتين 20 و28 نوفمبر)
  'nbd1395a2cdc0f8': { title: 'الأهلي السعودي يتقدم على مانشستر يونايتد في سباق صفقة كبرى بحسب تقارير', rep: [['الأهلي يتصدر ترتيب دوري روشن السعودي في المركز الرابع', 'الأهلي يحتل المركز الرابع في دوري روشن السعودي'], ['سجل ثلاثية نظيفة أمام النصر والتعاون، رغم الهزيمة الساحقة 1-6 أمام الشباب', 'فاز 3-1 على النصر و3-1 على التعاون، رغم خسارته 1-6 أمام الشباب']] },
  // بيريز رئيس لا لاعب، و«طارئة» و«تحديات صحية متعددة» وربط مقال موندو بصحته غير واردة، و«وحشه السوداء» ترجمة خاطئة لـ«bestia negra» (العقدة)، و«الكروت البيضاء»
  'n0e5025bb977567': { title: 'فلورنتينو بيريز رئيس ريال مدريد يخضع لجراحة في وتر أكيلس', rep: [['لجراحة طارئة في وتر أكيلس، بينما يواجه النادي تحديات صحية متعددة.', 'لجراحة في وتر أكيلس.'], ['لجراحة طارئة في وتر أكيلس، لتعزيز العلاج الطبي الذي بدأه اللاعب مؤخراً.', 'لجراحة في وتر أكيلس.'], [' أن الجراحة ستجرى لاستكمال العلاج،', ' خبر الجراحة،'], ['"El Real Madrid, ante su moderna bestia negra" (ريال مدريد أمام وحشه السوداء الحديثة) يربط بين الوضع الصحي للرئيس والتحديات القادمة.', '«ريال مدريد أمام عقدته الحديثة».'], ['التي أقيمت في الأحد الماضي 6 ديسمبر بالتعادل الإيجابي بنتيجة 1-1، وهو النتيجة التي سجلتها الأندية في المباراة التي أقيمت في ملعب سان ماميس.', 'يوم الأحد الماضي 6 ديسمبر بالتعادل الإيجابي 1-1.'], ['وتستعد الكروت البيضاء', 'ويستعد الفريق الملكي'], ['تُعد هذه الإصابة تحدياً إدارياً إضافياً للنادي الذي يواجه ظروفاً صحية متعددة في الوقت الحالي.', '']] },
  // ياسر الزبيري ثالث بـ12 هدفاً لا «يتصدر»، والملخص يتحدث عن «لاعبين من برشلونة» في الصدارة والمتصدر رافينيا وحده
  'r87-2026-12-08': { title: 'رافينيا يتصدر هدافي الدوري الإسباني بـ18 هدفاً أمام مبابي والزبيري', rep: [['يتسم الدوري الإسباني هذا الموسم بوجود لاعبين من برشلونة في صدارة ترتيب الهدافين، بينما يظهر لاعب آخر في القائمة كأفضل صانعي ألعاب في الموسم.', 'يتصدر رافينيا لاعب برشلونة هدافي الدوري الإسباني برصيد 18 هدفاً في 13 مباراة، يليه كيليان مبابي بـ14 هدفاً ثم ياسر الزبيري بـ12 هدفاً.'], ['كيليان مبابي صاحب ريال مدريد', 'كيليان مبابي مهاجم ريال مدريد'], ['بينما يتصدر ياسر الزبيري ترتيب الهدافين بفارق هدفيين عن مبابي برصيد 12 هدفاً في 14 مباراة', 'ثم ياسر الزبيري ثالثاً برصيد 12 هدفاً في 14 مباراة بفارق هدفين عن مبابي']] },
  // الملخص «ستة لاعبين» في المركز الثالث والمذكورون أربعة، و«الكأس الذهبي» صوابه الحذاء الذهبي، وعنوان عام بلا اسم المتصدر
  'r47-2026-12-08': { title: 'إيرلينغ هالاند يتصدر هدافي الدوري الإنجليزي بـ10 أهداف وإيزاك ثانياً', rep: [['بينما يطارد مجموعة من ستة لاعبين متعادلة في المركز الثالث بـ 6 أهداف', 'يليه ألكسندر إيزاك بـ7 أهداف ثم أربعة لاعبين بالتساوي في المركز الثالث بـ6 أهداف'], ['المنافسة على الكأس الذهبي', 'المنافسة على الحذاء الذهبي']] },
  // فحص ساعي 8 ديسمبر 06:30 مكة: العنوان بلا النتيجة وبصيغة توحي بتصريح، وجملة السلسلة يُفهم منها أن توتنهام هو من مدّها بلا سياق (كووورة: التعادل مدّد سلسلة أرسنال)
  'k-46e7b74d9d4c4231': { title: 'ديكلان رايس وجدل ركلة هدف أرسنال في التعادل مع توتنهام 1-1', rep: [['توتنهام في المركز العاشر، ومدّ سلسلة أرسنال', 'توتنهام في المركز العاشر، ومدّ هذا التعادل سلسلة أرسنال']] },
  // فحص ساعي 8 ديسمبر 04:30 مكة: «أولى خطواته الاستثمارية» تناقض المصدر (كووورة: «امتداداً لاستثماراته في المملكة»)
  'k-ad81ef9a1e587b35': { rep: [['، في أولى خطواته الاستثمارية المعلنة بقطاع التجزئة في المغرب.', '، في خطوة تمثل امتداداً لاستثماراته في المملكة.']] },
  // فحص ساعي 7 ديسمبر 21:30 مكة: «قد تجديد» خطأ نحوي، والعنوان لا يذكر أنه فريق اليد ولا مدة العقد
  'nc5c59b070f9b40': { title: 'إبراهيم المصري: أنباء عن تجديد عقد قائد يد الأهلي حتى 2030', rep: [['الأهلى قد تجديد عقد', 'الأهلى قد جدّد عقد']] },
  // فحص ساعي 7 ديسمبر 18:30 مكة: عنوان جملة طويلة وملخص «تفاصيل الخبر»، و«يتصدر الدوري» تناقض المركز الثاني في النص نفسه، و«يأثر» خطأ إملائي
  'n4ca25ea1bf4165': { title: 'فينيسيوس جونيور: تقارير عن فتح ريال مدريد باب رحيله في الميركاتو الشتوي', rep: [['تفاصيل الخبر', 'تقارير إعلامية تشير إلى أن ريال مدريد فتح الباب أمام رحيل فينيسيوس جونيور في الميركاتو الشتوي، في شائعة غير مؤكدة حتى الآن.'], ['يأتي قرار محتمل يأثر على فريق يتصدر الدوري الإسباني حالياً بفارق بسيط، حيث يقع ريال مدريد', 'يأتي هذا القرار المحتمل بينما يقع ريال مدريد']] },
  // عنوان عام لا يذكر الحدث
  'n68c956d6637d59': { title: 'الأهلي: جدل بين استمرار قمصان والتعاقد مع مدرب أجنبي' },
  // «كلاسيكو الخليج» غير وارد في المصدرين، وعنوان أوضح للبحث
  'nf3649007f9a8d1': { title: 'الهلال يستضيف العين الإماراتي في دوري أبطال آسيا للنخبة', rep: [['يحتضن ملعب الهلال مواجهة كلاسيكو الخليج ضمن', 'يستضيف الهلال العين الإماراتي ضمن']] },
  // رصيد الهلال قديم: فاز على الدرعية 3-0 الخميس 3 ديسمبر (الجولة 14) ورفع رصيده إلى 36 نقطة (سبق) — كما في الخبر nf3649007f9a8d1
  'n8152a416aa4862': { rep: [['يحتل الهلال المركز الأول في دوري روشن السعودي برصيد 33 نقطة بعد 12 مباراة، حيث فاز في 11 مباراة وخسر واحدة. وكانت آخر نتائج الهلال فوزه على الاتفاق 3-1 يوم السبت 28 نوفمبر، وعلى الفتح 2-0 يوم السبت 31 أكتوبر، وعلى القادسية 3-2 يوم الجمعة 23 أكتوبر.', 'يتصدر الهلال دوري روشن السعودي برصيد 36 نقطة بعد 13 مباراة، فاز في 12 منها وخسر واحدة. وكانت آخر نتائجه فوزه على ضيفه الدرعية 3-0 يوم الخميس 3 ديسمبر، وقبلها على مضيفه الاتفاق 3-1 يوم السبت 28 نوفمبر.']] },
  // عنوان عام: الحدث الحقيقي (عرض قطري) ونسبته للمصدر
  'ne965317f8a7599': { title: 'يوسف النصيري: عرض قطري قد يبعده عن الاتحاد بحسب كووورة' },
  // دوري الأبطال بنظام «مرحلة الدوري» منذ 2024-2025 ولا دور مجموعات فيه
  'k-460afa077b8f7cd7': { rep: [['دور المجموعات', 'مرحلة الدوري']] },
  // فحص ساعي 7 ديسمبر 16:30 مكة: كووورة/لو باريزيان يصفانه «مهاجم المنتخب الفرنسي» فقط — «قائد هجوم» إضافة غير واردة في المصدر
  'k-b3b7121b1caaa535': { rep: [['مهاجم ريال مدريد وقائد هجوم منتخب فرنسا', 'مهاجم ريال مدريد ومنتخب فرنسا']] },
  // فحص ساعي 7 ديسمبر 15:30 مكة: نُشر بعد المباراة بعنوان «القائمة» قديم؛ بيلينجهام وإندريك عادا إلى القائمة (إندريك بدأ احتياطياً بحسب كووورة/سبورت)،
  // و«alghad.tv» و«VAR» بحروف لاتينية، وموعد أوساسونا في بياناتنا (af1570490) الأحد 13 ديسمبر 16:00 غرينتش = 20:00 الإمارات لا الاثنين 00:00،
  // وبي بي سي: انتقد مورينيو حكام الفيديو بعد تدخلهم لطرد تشواميني في التعادل 1-1
  nefb4abf9fb90d2: { title: 'ريال مدريد بعد التعادل 1-1 مع بلباو: مورينيو ينتقد حكام الفيديو', rep: [
    ['مؤكدة على عودة بيلينجهام وإندريك إلى التشكيلة الأساسية', 'مؤكدة عودة بيلينجهام وإندريك إلى قائمة الفريق'],
    ['ورد في بيان من شبكة alghad.tv أن', 'وذكرت الشبكة أن'],
    ['الحكام المسؤولين عن نظام الفيديو للمساعدة (VAR) بعد الحصول على بطاقة حمراء لفريقه', 'حكام تقنية الفيديو بعد تدخلهم لطرد لاعبه أوريليان تشواميني'],
    ['التي أقيمت في الأحد، 6 ديسمبر،', 'التي أقيمت يوم الأحد 6 ديسمبر'],
    ['يوم الاثنين، 14 ديسمبر، على الساعة 00:00 بتوقيت الإمارات', 'يوم الأحد 13 ديسمبر الساعة 20:00 بتوقيت الإمارات']] },
  // «الأهلي المصري» في قائمة النادي التاريخي وُسم خطأً بنادي المصري (وأُصلح السبب في enrichTags)
  'k-ca331ebe5c099352': { untag: [101762] },
  // فحص ساعي 7 ديسمبر 14:40 مكة: عنوان عام لا يبدأ باسم اللاعب ولا يذكر ناديه الحالي ولا المصدر
  nfb97937c4c3d31: { title: 'فراس البريكان: شائعة انتقاله من الأهلي إلى الهلال (إرم نيوز)' },
  // فحص ساعي 7 ديسمبر 13:30 مكة: مباراتا الهلال-العين والوصل-الاتحاد في دوري أبطال آسيا للنخبة (الجولة 6) لا في دوري روشن
  nb7e6a5546736f8: { title: 'الهلال ضد العين والوصل ضد الاتحاد: مباريات نخبة آسيا الإثنين', rep: [['تشهد ملاعب دوري روشن السعودي اليوم الإثنين 7 ديسمبر 2026 مباريات هامة', 'يشهد دوري أبطال آسيا للنخبة اليوم الإثنين 7 ديسمبر 2026 مباريات هامة'], ['تغييرات في جدول ترتيب دوري روشن السعودي', 'تغييرات في جدول ترتيب مجموعة الغرب بدوري أبطال آسيا للنخبة']] },
  // زيزو لاعب الأهلي أصلاً؛ تصريحات إبراهيم سعيد التلفزيونية (إرم نيوز): «ليس مستوى الأهلي ويجب أن يرحل» — لا انتقال إلى الأهلي ولا شائعة مفاوضات
  n01781d0f959e0f: { title: 'إبراهيم سعيد عن زيزو: ليس مستوى الأهلي ويجب أن يرحل (إرم نيوز)', rep: [['انتقادات حادة من إبراهيم سعيد تجاه زيزو وسط تساؤلات حول إمكانية انتقاله إلى الأهلي. الخبر يأتي في إطار شائعات غير مؤكدة حول مستقبل اللاعب.', 'انتقادات حادة من إبراهيم سعيد، نجم الأهلي السابق، تجاه زيزو لاعب الأهلي، إذ رأى في تصريحات تلفزيونية أن مستواه ليس مستوى الأهلي وأنه يجب أن يرحل.'], ['يرى إبراهيم سعيد أن زيزو لا يرتقي للمستوى المطلوب للانضمام إلى صفوف الأهلي، واصفاً إمكانية هذه الخطوة بأنها غير مناسبة في الوقت الراهن.', 'يرى إبراهيم سعيد، نجم الأهلي ومنتخب مصر السابق، أن زيزو لاعب الأهلي ليس في المستوى الذي يليق بالنادي، وأنه يجب أن يرحل.'], ['تظل هذه الأنباء في إطار الشائعات غير المؤكدة حتى الآن، حيث لم يصدر أي تعليق رسمي من اللاعب أو الأطراف المعنية حول صحة هذه التصريحات أو وجود مفاوضات فعلية.', 'تبقى هذه التصريحات رأياً شخصياً لإبراهيم سعيد في برنامج تلفزيوني، ولم يصدر أي تعليق رسمي من اللاعب أو من النادي بشأن مستقبله.']] },
  // عنوان إرم نيوز: «أول عرض يصل المغربي يوسف النصيري» — كلمة «رسمي» غير واردة في المصدر
  n981cee7e69c3e2: { title: 'يوسف النصيري: أول عرض خارجي يصل مهاجم الاتحاد بعد تألقه (إرم نيوز)', rep: [['تلقى يوسف النصيري أول عرض رسمي للانتقال', 'تلقى يوسف النصيري أول عرض خارجي للانتقال']] },
  // «Google News» بحروف لاتينية داخل النص، والعنوان لا يذكر الفريقين بوضوح (الوصل يستضيف الاتحاد في نخبة آسيا)
  n0fcf4f3b82bada: { title: 'الوصل ضد الاتحاد: ورقة هجومية جديدة في تشكيل الاتحاد المتوقع', rep: [['كما أشارت تقارير عبر Google News إلى أن', 'كما أشارت تقارير إلى أن']] },
  // عنوان عام لا يذكر المواجهة: برشلونة يستضيف مانشستر سيتي في دوري أبطال أوروبا (8 ديسمبر)
  naba06079f845f6: { title: 'برشلونة ضد مانشستر سيتي: جناح البارسا أمام اختبار أوروبي جديد' },
  // العنوان يبدأ بالغياب لا بالحدث
  // «الأهلي المصري» في المصدر وُسم خطأً بنادي المصري
  'k-016571b3422561e7': { untag: [101762] },
  n555d6d88d83082: { title: 'بيراميدز بثلاثي في تشكيلة الأفضل لجولة دوري الأبطال وغياب الزمالك' },
  // فحص ساعي 7 ديسمبر 12:30 مكة: «في الجولة الخامسة عشرة» غير واردة في مصدر كووورة
  'k-47d1a7f251f7b2f8': { rep: [['على ملعب سان ماميس في الجولة الخامسة عشرة من الدوري الإسباني', 'على ملعب سان ماميس في الدوري الإسباني']] },
  // فحص ساعي 7 ديسمبر 11:30 مكة: «الدوري الفرنلي» و«2 تعادلات» و«فرقة باريس»، والعنوان بلا نسبة للمصدر
  nbe7a5eea02f3f4: { title: 'وكيل نجم القادسية يحسم جدل انتقاله لباريس سان جيرمان (شبكة تواصل)', rep: [['الدوري الفرنلي', 'الدوري الفرنسي'], ['10 انتصارات و2 تعادلات وخسارة واحدة', '10 انتصارات وتعادلين وخسارة واحدة'], ['تستعد فرقة باريس سان جيرمان', 'يستعد فريق باريس سان جيرمان']] },
  // فحص ساعي 7 ديسمبر 08:30 مكة: «فرقة بورنموث» صياغة خاطئة
  // إلتشي: «مسجلة منذ 1968/1969» توحي بأن السلسلة ممتدة منذ ذلك الموسم، و«خصم قوي» و«قمة التشكيلة» غير موجودة في البيانات
  // تصويت أفضل لاعب أفريقي: وسم نادٍ بلا اسم (يظهر فارغاً في الصفحة)
  // فحص ساعي 7 ديسمبر 05:30 مكة: تعادل ريال مدريد وأتلتيك بلباو 1-1 (لا «بهدفين»)، و«الأسباني» خطأ إملائي؛ وعنوان يبدأ باللاعب وينسب الشائعة لمصدرها
  n280bbc75ddbf69: { title: 'جود بيلينجهام: ريال مدريد يغلق ملف تجديد عقده (شبكة تواصل)', rep: [['تعادل ريال مدريد مع أتلتيك بلباو أمس (الأحد، 6 ديسمبر) بهدفين،', 'تعادل ريال مدريد مع مضيفه أتلتيك بلباو 1-1 أمس (الأحد، 6 ديسمبر)،'], ['يواجه الفريق الأسباني', 'يواجه الفريق الإسباني']] },
  // فحص ساعي 7 ديسمبر 03:30 مكة: خبر علي علوان (لاعب السيلية) والأهلي — تيفو ربطه بالأهلي السعودي فأُلحقت به نتيجة «الأهلي 2-1 الفيصلي» ومباراة «الأهلي ضد الاتحاد» وهي لنادٍ آخر غير المعني بالخبر؛ وجملة «الشائعات غير المؤكدة» تناقض أن اللاعب نفسه تحدث
  n08b6d791ac1458: { title: 'علي علوان لاعب السيلية يكشف أسباب تعثر انتقاله إلى الأهلي (شبكة تواصل)', card: { team: null }, untag: [2530, 205687, 536], rep: [
    ['ذكرت الشبكة أن علوان أعلن عن تفاصيل هذا الأمر، مؤكدة أن المعلومة لا تزال في حيز الشائعات غير المؤكدة.', 'وذكرت الشبكة أن علوان تحدث بنفسه عن تفاصيل هذا الأمر.'],
    ['شهدت الجولة الأخيرة فوز الأهلي بنتيجة 2-1 على الفيصلي، فيما خسر السيلية منزلياً أمام الدحيل بنتيجة 1-2.', 'وفي الجولة الأخيرة خسر السيلية منزلياً أمام الدحيل بنتيجة 1-2.'],
    [' من جانبه، يواجه الأهلي تحدي الاتحاد يوم الجمعة، 11 ديسمبر، في تمام الساعة 21:30 بتوقيت الإمارات.', '']] },
  // أخبار كووورة 7 ديسمبر (قرار محمد): عنوان نتيجة بصيغة «المضيف X-Y الضيف» للبحث، وجائزة كاف القارية ليست خبر دوري مغربي محلي
  'k-d865043a870c7ac9': { title: 'توتنهام 1-1 أرسنال: خامس تعادل متتالٍ للمتصدر في كل المسابقات' },
  'k-5ca40ccd0e1e146a': { region: null },
  // فحص ساعي 7 ديسمبر 00:30 مكة: خطأ لغوي «وتستعد الفريق»، وبطاقة «انتقالات» لخبر استئناف لا صفقة؛ ونسبة الخبر لمصدره
  nf0fc9a0b7faf05: { title: 'مانشستر سيتي يعترض على قرار لجنة الدوري الإنجليزي ويرسل أدلته الكاملة (شبكة تواصل)', card: { label: 'أخبار الأندية' }, rep: [['وتستعد الفريق لمواجهة تشيلسي يوم السبت', 'ويستعد الفريق لمواجهة تشيلسي في الدوري الإنجليزي يوم السبت']] },
  // عنوان أوضح بالحدث الحقيقي من النص (عكاظ والشرق: المدرب ينز فيسينغ يحذر من قوة الوصل)
  n3f58511a8567f5: { title: 'الاتحاد يتدرب في دبي وفيسينغ يحذر لاعبيه من قوة الوصل' },
  // شائعة منسوبة لليوم السابع لا بيان من النادي («يوضح» مبالغة)، وبطاقة «انتقالات» لخبر تأديبي
  n1ba977a687ea9b: { title: 'الزمالك: أزمة محمد صلاح لا تستلزم جلسة استماع لحسم إيقافه (اليوم السابع)', card: { label: 'أخبار الأندية' } },
  // فحص ساعي 6 ديسمبر 21:30 مكة: أخبار غرفة الكرة العربية — عناوين عامة أو غير دقيقة، ووسم «الجزيرة» (نادٍ إماراتي) جاء من اسم المصدر «الجزيرة نت»
  n4128b43e200c68: { title: 'الاتحاد يعمل على حسم مستقبل أحد لاعبيه وسط أنباء رحيله مجاناً (يلاكورة)' },
  n55d9185705eb62: { title: 'الزمالك يجمّد التعاقد مع مدير رياضي لحين حسم الملفات العاجلة (شبكة تواصل)' },
  n8be5f25f694fcd: { title: 'قائمة الهلال لمواجهة العين: عودة عنصر مهم وغياب لاعبَين (وين وين)', rep: [['يستعد الهلال لمواجهة الخلود يوم الجمعة 11 ديسمبر', 'يستعد الهلال بعد مواجهة العين لملاقاة الخلود في الدوري يوم الجمعة 11 ديسمبر']] },
  nbc69743918c2eb: { title: 'البدري يكشف أسباب فوز أهلي طرابلس على الجيش الملكي في الكونفيدرالية', untag: [102101] },
  n5bb84ea194a2e8: { title: 'لوشيسكو ومصطفى طارق في مؤتمر السد قبل مواجهة القوة الجوية', rep: [['ويواجه السد فريق قطر يوم', 'وفي الدوري يواجه السد فريق قطر يوم'], ['ويخوض القوة الجوية مواجهة ضد الكهرباء', 'وفي الدوري يخوض القوة الجوية مواجهة ضد الكهرباء'], ['يتواجد القوة الجوية في المركز العاشر', 'يأتي القوة الجوية في المركز العاشر']] },
  // فحص ساعي 6 ديسمبر 19:30 مكة: جملة مبتورة المعنى في خبر مبابي (beIN وSI: جلس على الدكة بسبب انزعاج عضلي في الساق)
  n566587c1ddab4e: { title: 'مبابي يغيب عن التشكيلة الأساسية لريال مدريد أمام أتلتيك بلباو', rep: [['ذكرت مصادر إخبارية عاجلة أن الإصابة ستمنح اللاعب غياباً أساسياً أمام فريق أتلتيك بلباو.', 'ذكرت مصادر إخبارية أن الإصابة أبعدت اللاعب عن التشكيلة الأساسية أمام أتلتيك بلباو.']] },
  // فحص ساعي 6 ديسمبر 18:30 مكة: خبر «الأهلي وألاميدا» — الاتفاقية للبنك الأهلي المصري مع مجموعة ألاميدا لعملاء «الأهلي بلاتينم» (حابي، المال، إيجي إن) لا للنادي، وليست شائعة
  n249c25057ca8e0: { title: 'البنك الأهلي المصري يوقع اتفاقية مزايا طبية مع ألاميدا (الديار)', rep: [
    ['تداولت تقارير إعلامية أنباءً حول توجه النادي الأهلي لتوقيع اتفاقية تعاون مع ألاميدا لتقديم خدمات طبية. وتأتي هذه الأنباء في وقت يسعى فيه النادي لتعزيز شراكاته المؤسسية.', 'وقّع البنك الأهلي المصري اتفاقية تعاون مع مجموعة ألاميدا لتقديم مزايا طبية لعملاء «الأهلي بلاتينم». الخبر يخص البنك لا النادي الأهلي.'],
    ['تتردد شائعات غير مؤكدة حول توقيع الأهلي اتفاقية تعاون مع ألاميدا، تهدف إلى تقديم مزايا وخدمات طبية حصرية لعملاء بلاتينم. ولم يصدر عن النادي أي تأكيد رسمي بخصوص هذه الخطوة حتى الآن.', 'وقّع البنك الأهلي المصري اتفاقية تعاون مع مجموعة ألاميدا، تهدف إلى تقديم مزايا وخدمات طبية حصرية لعملاء «الأهلي بلاتينم». والخبر يخص البنك لا النادي الأهلي لكرة القدم.'],
    ['## مسيرة الأهلي', '## النادي الأهلي في الدوري']] },
  // العناوين العامة: ذكر الأسماء والحدث الوارد في الخبر نفسه
  n8102e66e7333aa: { title: 'الهلال يفتقد سامرفيل وبوابري أمام العين ويستعيد واتكينز (تواصل)', rep: [] },
  n3030ce084d1d9f: { title: 'الهلال يتلقى ضربة قبل مواجهة العين الآسيوية (تواصل ووين وين)', rep: [] },
  n085a47f5c70eab: { title: 'الاتحاد ضد الوصل: مواجهة آسيوية بعد تعادل الخليج 2-2 (أخبار 24)', rep: [] },
  nfbcf52d69faa10: { title: 'الموصل ينفي رحيل مهدي هاشم ويؤكد ارتباطه بعقد رسمي (المعلومة)', rep: [] },
  // فحص ساعي 6 ديسمبر 17:30 مكة: خبر الزمالك — المصدر (إرم نيوز) يقول «رغم عدم الاعتماد عليه» لا «إصابته/غيابه الطويل»، ومعتمد جمال المدير الفني لا «مدير فريق»
  n153734d7a373a0: { title: 'معتمد جمال يرفض رحيل لاعب الزمالك رغم عدم الاعتماد عليه (إرم نيوز)', rep: [
    ['يصر مدير فريق الزمالك، معتمد جمال، على بقاء أحد لاعبيه رغم إصابته الطويلة،', 'يصر المدير الفني للزمالك، معتمد جمال، على بقاء أحد لاعبيه رغم عدم الاعتماد عليه أساسياً،'],
    ['رغم غيابه الطويل', 'رغم عدم الاعتماد عليه أساسياً']] },
  // فحص ساعي 6 ديسمبر 16:40 مكة: خبر برشلونة ومانشستر سيتي — عنوان بلا نسبة للمصدر، ووصف «كلاسيكية» غير وارد في المصدر، وخطأ «الفرقان»
  n063f0e5690fe3b: { title: 'برشلونة ومانشستر سيتي: الإصابات تهدد المواجهة المقبلة (شبكة تواصل)', rep: [
    ['مواجهة كلاسيكية قادمة بين برشلونة ومانشستر سيتي', 'المواجهة المقبلة بين برشلونة ومانشستر سيتي'],
    ['وستواجه الفرقان تحديات', 'وتنتظر الفريقين تحديات']] },
  // فحص ساعي 6 ديسمبر 13:20 مكة: خبر ساكا احتوى حرف «t» لاتينياً في بداية فقرتين (بقايا \\t من رد النموذج — أُصلح السبب في extractFields)، ووصف مرموش بـ«لاعب وسط» غير وارد في المصدر، و«تؤكد» بينما المصدر تشكيل متوقع، و«رغم ذلك» بلا معنى؛ عنوان أقوى منسوب للمصدر
  n1b4199d77f81c8: { title: 'بوكايو ساكا خارج تشكيل أرسنال المتوقع أمام توتنهام (شبكة تواصل)', rep: [
    ['tثير أخبار التشكيلات', 'تثير أخبار التشكيلات'],
    ['حيث تؤكد تقارير صحفية عن غياب', 'حيث تتحدث تقارير صحفية عن غياب'],
    ['يبدو أن لاعب وسط توتنهام مرموش سيكون أساسياً في المباراة القادمة', 'يبدو أن عمر مرموش سيكون أساسياً مع توتنهام في المباراة القادمة'],
    ['tتصدر أرسنال', 'يتصدر أرسنال'],
    ['ورغم ذلك، يواصل بوكايو ساكا مسيرته مع الفريق، حيث سجل', 'وعلى صعيد بوكايو ساكا، فقد سجل هذا الموسم']
  ] },
  // عنوان أقوى للبحث: صاحب التصريح والحدث كما في الخبر (والده يؤكد بقاءه ورفض الإغراءات المالية — صحيفة أخبارنا)
  ne357356c71069d: { title: 'والد أحمد شريف: نجله باقٍ في الزمالك ويرفض الإغراءات المالية (أخبارنا)', rep: [] },
  // فحص ساعي 6 ديسمبر (12:20 مكة): «وكالة Mea News» بحروف لاتينية داخل النص (الخبر مذكور في 365 سكورز وشبكة تواصل)؛ عنوان أقوى للبحث — الهلال مضيف العين الاثنين 7 ديسمبر (af1630003)
  n446b86098a93aa: { title: 'الهلال ضد العين: موعد المباراة الاثنين في دوري أبطال آسيا للنخبة', rep: [['ذكرت وكالة Mea News، بالإضافة إلى 365 سكورز وشبكة تواصل الإخبارية،', 'ذكرت 365 سكورز وشبكة تواصل الإخبارية']] },
  // عنوان أقوى للبحث يذكر البطولة (المصدر: «الهلال يعين نجمًا سابقًا مديرًا للأمن.. وبوابري يغيب عن مواجهة العين» — شبكة تواصل)
  nc8ee385892ffd6: { title: 'سايمون بوابري يغيب عن الهلال أمام العين في دوري أبطال آسيا للنخبة', rep: [] },
  // فحص ساعي 6 ديسمبر (06:30 مكة): سامي قمصان مدرب الأهلي المصري (اليوم السابع) لا شباب الأهلي الإماراتي — نُسب الخبر لنادٍ خاطئ وأُلحقت به نتائج ومواعيد شباب الأهلي
  n5daacb6d9ae8a8: { title: 'سامي قمصان: 6 أسماء تنتظر فرصتها في الأهلي المصري (اليوم السابع)', card: { team: null }, untag: [102119, 182933, 538], rep: [
    ['فرص جديدة في شباب الأهلي تحت قيادة سامي قمصان', 'سامي قمصان: 6 أسماء تنتظر فرصتها في الأهلي المصري (اليوم السابع)'],
    ['في صفوف شباب الأهلي تسعى', 'في صفوف الأهلي المصري تسعى'],
    ['يأتي ذلك في وقت يواصل فيه الفريق تقديم مستويات قوية في المنافسات المحلية.', 'وفق ما ذكرته صحيفة اليوم السابع.'],
    ['أن فريق شباب الأهلي يمر', 'أن فريق الأهلي يمر'],
    ['## نتائج ومسيرة\nيأتي هذا التوجه بعد النجاح الذي حققه الفريق في مباراته الأخيرة أمام النصر التي أقيمت يوم الجمعة 4 ديسمبر، حيث انتهت المواجهة بفوز شباب الأهلي بنتيجة 1-0.\n\n## الموعد التالي\nيستعد شباب الأهلي لخوض مواجهة جديدة في دوري أدنوك للمحترفين أمام بني ياس، وذلك يوم السبت 12 ديسمبر في تمام الساعة 16:45 بتوقيت الإمارات.\n\n', '']] },
  // فحص ساعي 6 ديسمبر (05:30 مكة): عنوانان أقوى للبحث ونسبة الخبر لمصدره (الفوز 1-0 في الجزائر مؤكد: فرانس 24، RT)
  n3f298b203e3944: { title: 'طاهر محمد يتعرض لإصابة جديدة مع الأهلي (يلاكورة)', rep: [] },
  nc310391bdf569b: { title: 'الزمالك يهزم مولودية الجزائر في عقر داره (المصري اليوم)', rep: [] },
  // فحص ساعي 6 ديسمبر (04:30 مكة): الرياض المضيف خسر 2-6 (tmatch af1603094) — لا «سداسية دون مقابل»، وحذف «رقم قياسي» غير الموجود في المصادر، وحذف نطاقات لاتينية من النص
  n486f3701b42195: { title: 'الرياض 2-6 الحزم: سداسية للحزم خارج أرضه في دوري روشن', rep: [
    ['حيث حقق الفوز بسداسية أهداف دون مقابل', 'حيث حقق الفوز بستة أهداف مقابل هدفين'],
    ['، وهو الفوز الذي أثار حماس الجماهير وحقق رقماً قياسياً للفريق', ''],
    ['مثل الشرق الأوسط وalsaudi.news وalraynews.net على', 'مثل الشرق الأوسط على']
  ] },
  // فحص ساعي 6 ديسمبر (03:30 مكة): عنوان معاينة بصيغة البحث، وحذف «القمة» و«ترقب جماهيري كبير» غير الموجودين في المصدرين
  n9dd7e39aba7836: { title: 'الوصل ضد الاتحاد: موعد المباراة ومعاينة دوري أبطال آسيا للنخبة', rep: [
    ['تتجه الأنظار نحو القمة الآسيوية التي تجمع الوصل والاتحاد', 'يلتقي الوصل والاتحاد'],
    [' يأتي هذا اللقاء وسط ترقب جماهيري كبير لمتابعة أداء الفريقين في البطولة القارية.', '']
  ] },
  // شائعة من مصدر واحد: اسم اللاعب أولاً ونسبة الخبر لمصدره
  n0e505a8d466c61: { title: 'أحمد شريف: والده يرفض انتقاله إلى الزمالك (نجم الجماهير)' },
  // فحص ساعي 6 ديسمبر (02:30 مكة): المصدر (وين وين) يسمّي اللاعب عيد المولد والرسالة عبر إنستغرام، وتوني سجل هدفي الأهلي من ركلتي جزاء ورصيده 18 هدفاً في الدوري — لا «15 هدفاً خلال 954 دقيقة»
  ndbb7fd47563123: { title: 'إيفان توني يمازح عيد المولد برسالة ساخرة بعد فوز الأهلي على الفيصلي', rep: [
    ['برسالة غير متوقعة وجهها إلى أحد لاعبي الفيصلي عقب نهاية المباراة التي جمعت الفريقين.', 'برسالة ساخرة وجهها عبر إنستغرام إلى زميله السابق ولاعب الفيصلي عيد المولد بعد المباراة التي جمعت الفريقين.'],
    ['أن إيفان توني وجه رسالة ساخرة إلى لاعب الفيصلي، في واقعة', 'أن إيفان توني وجه رسالة ساخرة عبر إنستغرام إلى لاعب الفيصلي عيد المولد بعدما جذب الأخير قميصه خلال المباراة، في واقعة'],
    ['حيث سجل 15 هدفاً وقدم 4 تمريرات حاسمة خلال 954 دقيقة لعب، محققاً معدل تقييم بلغ 8.42.', 'إذ سجل هدفي الأهلي أمام الفيصلي من ركلتي جزاء في الشوط الأول، ورفع رصيده إلى 18 هدفاً في صدارة هدافي دوري روشن.']
  ] },
  // المصدر (شبكة تواصل) رأي خبير تحكيمي لا «انتقالات»؛ عنوان يبدأ باسم النادي ويذكر الحدث
  n45e0cbd8a2915e: { title: 'مولودية الجزائر: خبير تحكيمي يؤكد تعرض الفريق للظلم أمام الزمالك (تواصل)', card: { label: 'أخبار الأندية' }, rep: [
    ['أمام الزمالك، في معلومات لا تزال في إطار غير مؤكد.', 'أمام الزمالك.']
  ] },
  // الخبر عن النصر لا الغرافة؛ عنوان أوضح منسوب للمصدر دون إضافة اسم غير وارد
  nb17d258e251941: { title: 'النصر ينتظر فحصاً طبياً حاسماً لنجمه قبل مواجهة الغرافة آسيوياً (تواصل)', card: { team: { id: 101918, name: 'النصر' } } },
  // فحص ساعي 6 ديسمبر (01:30 مكة): أولي واتكينز لاعب الهلال (غاب عن مران الهلال قبل مواجهة العين الإماراتي الاثنين) لا لاعب العين
  n325d73e117086f: { title: 'أولي واتكينز يغيب عن مران الهلال قبل مواجهة العين الإماراتي (يلاكورة)', card: { team: { id: 2529, name: 'الهلال' } }, rep: [
    ['تزايدت التساؤلات حول جاهزية اللاعب واتكينز للمشاركة في اللقاءات القادمة بعد غيابه عن التدريبات الجماعية. يأتي ذلك في وقت يسعى فيه الفريق لتصحيح مساره بعد التعثر الأخير في الدوري.', 'تزايدت التساؤلات حول جاهزية مهاجم الهلال أولي واتكينز بعد غيابه عن التدريبات الجماعية لفريقه قبل مواجهة العين الإماراتي يوم الاثنين.'],
    ['أن اللاعب واتكينز غاب عن المران الجماعي لفريقه العين، مما أثار حالة من الترقب حول إمكانية لحاقه بالمواجهات القادمة للفريق.', 'أن المهاجم الإنجليزي أولي واتكينز غاب عن المران الجماعي لفريقه الهلال، مما أثار حالة من الترقب حول إمكانية لحاقه بمواجهة العين الإماراتي.'],
    ['## سياق النتائج\nيأتي هذا الغياب في أعقاب خسارة العين أمام الجزيرة', '## عن المنافس\nيدخل العين المواجهة بعد خسارته أمام الجزيرة'],
    [' وتتطلع الجماهير لمعرفة التقرير الطبي النهائي للاعب قبل هذا الموعد.', '']
  ] },
  // المصدر (المصري اليوم): اللاعب هو كايو سيزار المعار إلى كورينثيانز، والعقبة مبلغ 6 ملايين يورو بتصريح رسمي من النادي — لا «شائعات»؛ و«الكلاسيكو البرازيلي» و«الفريقان في دوري روشن» مخترعان
  n3e92c2c0f45dad: { title: 'كايو سيزار: كورينثيانز يفاوض الهلال لشراء عقده والعقبة 6 ملايين يورو', rep: [
    ['تسود أخبار صحفية عن محاولة نادي كورينثيانز البرازيلي الاستحواذ على عقد نجم نادي الهلال، إلا أن هذه المعلومات لا تزال في حيز الشائعات غير المؤكدة.', 'بدأ كورينثيانز البرازيلي التفاوض رسمياً مع الهلال لتفعيل بند شراء كايو سيزار المعار إليه حتى نهاية ديسمبر، لكن المبلغ المطلوب (6 ملايين يورو) يمثل العقبة الأبرز.'],
    ['هناك عقبات تمنع كورينثيانز من إتمام عملية شراء عقد اللاعب المحترف في صفقة قد تكون مصيرية للكلاسيكو البرازيلي.', 'قال المسؤول الإعلامي في كورينثيانز إن النادي لا يستطيع حالياً توفير ستة ملايين يورو لشراء عقد كايو سيزار، المرتبط بعقد مع الهلال حتى يونيو 2028، وإن المفاوضات قد تنتقل إلى الإدارة الجديدة للنادي.'],
    ['حقق الهلال فوزاً صاروخياً بنتيجة', 'حقق الهلال فوزاً بنتيجة'],
    ['من جهته، أحرز كورينثيانز فوزاً ثقيلاً بنتيجة 3-0 على ريمو في لعبته التي أقيمت في نفس اليوم.', 'من جهته، فاز كورينثيانز 3-0 على ريمو خارج أرضه في الدوري البرازيلي.'],
    ['وسيواجه الهلال تحدياً كبيراً أمام الخلود يوم الجمعة 11 ديسمبر في مواجهة تنتظرها الجماهير السعودية.', 'ويواجه الهلال الخلود يوم الجمعة 11 ديسمبر.'],
    ['تظل صفقة اللاعب محط جدل، بينما يستعد الفريقان للمواجهات القادمة في دوري روشن السعودي.', 'يبقى مستقبل كايو سيزار مرهوناً بمفاوضات الناديين، بينما يستعد الهلال لمواجهاته القادمة في دوري روشن السعودي.']
  ] },
  // المصادر: نيفيز رفع رصيده إلى 31 تمريرة حاسمة مع الهلال في الدوري ودخل قائمة أساطير النادي — «رقم قياسي» و«تصدر القائمة» مبالغة غير موجودة
  n425a8f2fdea173: { title: 'روبن نيفيز يبلغ 31 تمريرة حاسمة ويقتحم قائمة أساطير الهلال', rep: [
    ['حيث تصدر قائمة تاريخية للاعبين الأجانب في النادي.', 'بعدما رفع رصيده إلى 31 تمريرة حاسمة مع الهلال في الدوري بصناعته هدف أولي واتكينز أمام الدرعية.']
  ] },
  // خبر إداري لا «إصابات»، وعنوان يبدأ باسم النادي
  nc46b284cdd2c40: { title: 'الزمالك: حقيقة تغريم أعضاء الجمعية العمومية المتغيبين عن اجتماع الثلاثاء', card: { label: 'أخبار الأندية' } },
  // فحص ساعي 6 ديسمبر (00:30 مكة): العنوان يوحي بأن تينا وصف عرض الأهلي بالأفضل، والمصدر (365 سكورز) يقول إن البقاء في فياريال هو القرار الأفضل له؛ وفقرة «بالأرقام» مخترعة (لا الأهلي واجه الفيصلي الجمعة ولا فياريال واجه ريال سوسيداد السبت — آخر مباراتين: الأهلي 3-1 التعاون، سيلتا فيغو 1-2 فياريال)
  n9f965225e76c2d: { title: 'ميجيل أنخيل تينا يرفض عرض الأهلي ويفضّل البقاء في فياريال (365 سكورز)', untag: [205687, 8560], rep: [
    ['مؤكدة رفضه للاقتراب من صفقة نادي الأهلي.', 'مؤكدة رفضه عرض الأهلي وتمسكه بالبقاء في فياريال.'],
    ['مشيرة إلى رفض العرض ووصفه بأنه الأفضل في مسيرته المهنية.', 'مشيرة إلى رفضه العرض لأن البقاء في فياريال هو القرار الأفضل له مهنياً ولعائلته.'],
    ['معلناً رسالة نارية لجماهيره.', 'موجهاً رسالة تقدير لجماهير الأهلي.'],
    ['ذكرت مصدر يلاكورة أن المدير الرياضي لفياريال أكد رفض العرض الأهلي السعودي، معتبراً إياه الأفضل له.', 'ذكر موقع يلاكورة أن المدير الرياضي لفياريال أكد رفض عرض الأهلي السعودي، معتبراً البقاء القرار الأفضل له.'],
    ['\n\n## بالأرقام\nفي سياق الأحداث، حقق الأهلي فوزاً بنتيجة 2-1 على أرضه في مباراة جمعته بالفيصلي يوم الجمعة الماضي. من جهته، سجلت فياريال فوزاً مضحكاً بنتيجة 3-1 على أرضه أمام ريال سوسيداد في السبت الماضي.', '']] },
  // فحص ساعي 5 ديسمبر (23:50 مكة): «مواجهة غزل المحلة ضد الأهلي» تكرار ركيك لاسم الفريق؛ وعنوان يذكر الطرفين ونسبة الخبر لمصدره
  ncba22579e93e64: { title: 'الأهلي وستانكوفيتش: حقيقة عرض التعاقد معه (شبكة تواصل)', rep: [['يستعد الأهلي لخوض مواجهة غزل المحلة ضد الأهلي، والتي تقام', 'يستعد الأهلي لمواجهة غزل المحلة، والتي تقام']] },
  // فحص ساعي 5 ديسمبر (23:50 مكة): عنوان عام مبالغ («تطورات مثيرة») ← الحدث الحقيقي من الملخص
  nef316e983a246e: { title: 'الإفريقي يهزم يانج أفريكانز ويلحق بمولودية الجزائر في مجموعة الزمالك' },
  // فحص ساعي 5 ديسمبر (21:30 مكة): فوز برشلونة على أتلتيكو مدريد 2-1 كان الأربعاء 2 ديسمبر (الجزيرة) لا «أمس الخميس»؛ وعنوان باسم اللاعب ونسبة الشائعة لمصدرها
  // فحص ساعي 5 ديسمبر (17:40 مكة): باستوني (إنتر) لم يفز على أتلتيكو؛ برشلونة فاز 2-1 مساء الأربعاء 2 ديسمبر (af1570555) لا الخميس، ويستقبل سيلتا السبت 5 ديسمبر 20:00 غرينتش (af1570476)؛ «المفاوضات جارية» و«أعلن» غير موجودين في المصدر (365 سكورز عن موندو ديبورتيفو)
  // فحص ساعي 5 ديسمبر (17:40 مكة): اللاعب هو ماتيو كوفاتشيتش والشرط تأمين بديل (365 سكورز)؛ فوز السيتي على ليدز 2-0 كان الأربعاء 2 ديسمبر (tf5795542) لا «أمس»، ومباراة برينتفورد السبت 5 ديسمبر 20:00 غرينتش (af1557499) خارج أرضه
  nd0a2c0845b7b64: { title: 'النصر يدرس ضم كوفاتشيتش من مانشستر سيتي وشرط وحيد يعطل الصفقة (365 سكورز)', rep: [['اهتمام نادي النصر بضم نجمة مانشستر سيتي', 'اهتمام نادي النصر بضم لاعب وسط مانشستر سيتي ماتيو كوفاتشيتش'], ['يواصل النصر استهداف ضم نجم فريق مانشستر سيتي، إلا أن الصفقة تعاني من توقف مؤقت بسبب شرط وحيد يمنع إتمام الصفقة.', 'يدرس النصر ضم الكرواتي ماتيو كوفاتشيتش من مانشستر سيتي في يناير، ولا يمانع السيتي رحيله بشرط تأمين بديل مناسب أولاً، دون اتفاق نهائي حتى الآن.'], ['حقق مانشستر سيتي فوزاً كبيراً على ليدز يونايتد بنتيجة 2-0 في المباراة التي أقيمت أمس الأربعاء. وستواجه الفريق الإنجليزي مباراة قوية أمام برينتفورد يوم الأحد القادم في تمام الساعة 12:00 صباحاً بتوقيت الإمارات.', 'فاز مانشستر سيتي على ليدز يونايتد 2-0 يوم الأربعاء 2 ديسمبر، ويحل ضيفاً على برينتفورد مساء السبت 5 ديسمبر في الساعة 11:00 ليلاً بتوقيت مكة (منتصف الليل بتوقيت الإمارات).']] },
  // فحص ساعي 5 ديسمبر (15:30 مكة): رونالدو (مواليد 5 فبراير 1985) عمره 41 عاماً لا 42 — كما في بيانات خبر nddf22eace8d0e3
  // فحص ساعي 5 ديسمبر (11:30 مكة): ألونسو مدرب تشيلسي لا «الفريق الألماني»، والاسم «ألونسو» لا «ألونس»؛ فاز تشيلسي على كريستال بالاس 2-1 الأربعاء 2 ديسمبر (tf5795538) بنتيجة لا «بمجموع»
  n484c0b050a6c1d: { title: 'خافي ألونسو يكشف الأوضاع الصحية قبل قمة تشيلسي وليفربول (شبكة تواصل)', rep: [['كشف المدير الفني خافي ألونس عن', 'كشف المدير الفني لتشيلسي خافي ألونسو عن'], ['المدير الفني للفريق الألماني، خافي ألونس، عن', 'المدير الفني لتشيلسي، خافي ألونسو، عن'], ['فوزاً مؤثراً على كريستال بالاس بمجموع 2-1 في المباراة التي انتهت الأربعاء الماضي', 'فوزاً على كريستال بالاس بنتيجة 2-1 يوم الأربعاء الماضي'], ['تتطلع الجماهير إلى رد فاعل من تشيلسي في المباراة القادمة أمام ليفربول.', 'تترقب الجماهير مواجهة تشيلسي القادمة أمام ليفربول.']] },
  // عنوانان أوضح للبحث لخبري خسارة مولودية الجزائر أمام الزمالك في دوري أبطال أفريقيا (af1647683)
  nb9c1025fe690bf: { title: 'مولودية الجزائر بعد الخسارة أمام الزمالك: حسابات معقدة قبل رحلة تونس' },
  na0d78c502ead16: { title: 'مدرب مولودية الجزائر: الزمالك استحق الفوز والحسم في الجولة الأخيرة' },
  // نُشر الخبر بعد مباراة النصر والقادسية (1-0 مساء 4 ديسمبر، af1603093) فلا يصح «قبل مواجهة النصر» في العنوان
  n4dd53fd15a8847: { title: 'مدرب القادسية يشيد بكريستيانو رونالدو في حديثه عن مواجهة النصر' },
  // فحص ساعي 5 ديسمبر (08:30 مكة): خبر إندريك شائعة متداولة (وين وين) فيُنسب للمصدر؛ وريال مدريد ضيف على أتلتيك بلباو (af1570474)
  n717d108289347a: { title: 'إندريك: ريال مدريد يحسم موقفه من رحيله في الميركاتو الشتوي (وين وين)', rep: [['بخصوص إحدى صفقاته المستقبلية', 'بخصوص مستقبل لاعبه إندريك'], ['وتتواجد فرق الميركاتو في حالة تأهب، حيث يواجه ريال مدريد خصمه أتلتيك بلباو', 'وفي الدوري الإسباني، يحل ريال مدريد ضيفاً على أتلتيك بلباو']] },
  // فحص ساعي 5 ديسمبر (04:30 مكة): ديربي الهلال والنصر في الجولة 17 مطلع يناير وفق المصادر (المصري اليوم/يلاكورة)، لا «مباراته القادمة» (القادمة أمام الخلود)
  n6118d5914fa3a2: { title: 'الهلال يطلب طاقم تحكيم أجنبياً لديربي النصر في دوري روشن', rep: [['لإدارة مباراته القادمة أمام النصر في الدوري السعودي', 'لإدارة مباراة الديربي أمام النصر المقررة مطلع يناير المقبل في الجولة 17 من الدوري السعودي']] },
  // عنوان أوضح للبحث ونسبة للمصدر؛ السائل صحفي سويسري (بودكاست Tagesanzeiger) لا «جهة»
  ne6305f39f0410a: { title: 'مارسيل كولر يرد بشكل غريب على سؤال عرض تدريب الأهلي (شبكة تواصل)', rep: [['عند سؤاله من قبل جهة سويسرية', 'عند سؤاله من صحفي سويسري']] },
  // عنوان يذكر المدرب وتصريحه الحقيقي
  nf1cd11d6289dd9: { title: 'ميشيل جونزاليس: إصابات بعض نجوم شباب الأهلي خطيرة للغاية' },
  // فحص ساعي 5 ديسمبر (05:30 مكة): العنوان لا يذكر اللاعب، وجملة افتتاحية مبتورة («نجمي»، «نادٍ كبرى») وذكر «إصابة» غير وارد في عنوان المصدر، و«تستعد الفريق»
  nb30de3a7dd90a0: { title: 'لامين يامال: محلل إسباني يكشف الثمن الباهظ لغيابه عن برشلونة (شبكة تواصل)', rep: [
    ['لغياب لاعبه القادم، في حين تظهر الأرقام تفوق اللاعب الشاب في الأداء.', 'لغياب لامين يامال، في حين تُظهر الأرقام تألقه هذا الموسم.'],
    ['يثير خبر إصابة نجمي مخاوف لدى جمهور نادٍ كبرى، حيث كشف محلل إسباني عن الثمن الباهظ الذي سيدفعه نادي برشلونة لغياب لاعبه عن الملاعب. ', 'كشف محلل إسباني عن الثمن الباهظ الذي سيدفعه نادي برشلونة لغياب لاعبه عن الملاعب. '],
    ['يبلغ اللاعب لامين يامال من برشلونة 19 عاماً.', 'يبلغ لامين يامال 19 عاماً.'],
    ['تستعد الفريق لمواجهة', 'يستعد الفريق لمواجهة']] },
  // فحص ساعي 5 ديسمبر (03:30 مكة): الخبر شائعة فتُنسب للمصدر، و«الواجهة» خطأ إملائي، وجملة «نقطة انطلاق لفترة الانتقالات» غير موجودة في المصدر
  nd49f374a16fdec: { title: 'إندريك: ريال مدريد يحسم موقفه من رحيله في الميركاتو الشتوي (شبكة تواصل)', rep: [['يستعد للواجهة الكبيرة أمام', 'يستعد لمواجهة'], ['## ما بعد الميركاتو\nوستكون هذه المباراة نقطة انطلاق لفترة الانتقالات الشتوية التي قد تشهد تغييرات كبيرة في صفوف النادي الملكي.\n\n', '']] },
  // فحص ساعي 5 ديسمبر: عنوان أوضح للبحث، و«ودون صناعة» صياغة ركيكة
  nddf22eace8d0e3: { title: 'بوستيكوغلو: رونالدو متحمس ومتوتر لتدريب ابنه إلى جانبه في النصر', rep: [['وقد سجل 8 أهداف ودون صناعة في 963 دقيقة', 'وقد سجل 8 أهداف دون أي تمريرة حاسمة في 963 دقيقة']] },
  // ينس فيسينغ مدرب الاتحاد (عُيّن في يوليو 2026) لا لاعب فيه؛ وجملة تأثير الأنباء على تركيز الفريق غير موجودة في المصدر
  n866de736c5846d: { title: 'الاتحاد يخطط لتمديد عقد مدربه ينس فيسينغ بمزايا مالية أفضل (جول)', rep: [['عقد ينز فيسينج', 'عقد مدربه الألماني ينس فيسينغ'], ['مزايا مالية أفضل للاعب', 'مزايا مالية أفضل للمدرب'], ['للحفاظ على استقرار تشكيلته', 'للحفاظ على استقرار جهازه الفني'], [' وتترقب الجماهير مدى تأثير هذه الأنباء على تركيز الفريق قبل المواجهة المرتقبة.', '']] },
  // مباراة الزمالك القادمة في الدوري أمام المصري البورسعيدي (لا «نظيره المصري»)، وهمزة «أخبارنا»
  n744690c34f65e5: { title: 'الزمالك يواجه مولودية الجزائر في الجولة الثانية أفريقياً متسلحاً بالتاريخ', rep: [['أن يواجه الزمالك نظيره المصري يوم الأربعاء', 'أن يواجه الزمالك المصري البورسعيدي في الدوري يوم الأربعاء'], ['صحيفة اخبارنا', 'صحيفة أخبارنا'], ['فاز في 7 وتعادل في 1 وخسر 1', 'فاز في 7 وتعادل في مباراة وخسر مباراة']] },
  // ── فحص ساعي 2026-12-05 01:30 مكة ──
  // عنوان مبهم وصياغة ركيكة؛ «يتصدر النادي الأهلي الدوري المصري» غير صحيح (الأهلي ثالث برصيد 20 كما في بياناتنا) وغير موجود في المصدرين
  n5ecadd5fc9ee80: { title: 'الزمالك وشائعات رحيل نجم منتخب مصر للناشئين بعد تألقه في المونديال', rep: [['حيث يثير خبره تألقه في مونديال الناشئين تساؤلات', 'إذ أثار تألقه في مونديال الناشئين تساؤلات'], ['حيث يثير أدائه المميز في مونديال الناشئين تساؤلات', 'إذ أثار أداؤه المميز في مونديال الناشئين تساؤلات'], ['غير مؤكدة ومرحلة الخبر تندرج تحت بند الشائعات.', 'غير مؤكدة ويندرج الخبر تحت بند الشائعات.'], ['يتصدر النادي الأهلي الدوري المصري الممتاز، ويحتل الزمالك المركز الثاني برصيد', 'يحتل الزمالك المركز الثاني في الدوري المصري الممتاز برصيد']] },
  // المباراة انتهت بفوز الزمالك 1-0 (بياناتنا وبوابة الأهرام المذكورة في الخبر) والعنوان يقول «يتقدم»
  nb6596a34a46bb8: { title: 'مولودية الجزائر 0-1 الزمالك: أحمد شريف يحسم المواجهة من ركلة جزاء', rep: [['نجح الزمالك في خطف هدف التقدم أمام مولودية الجزائر في مواجهة إفريقية مثيرة.', 'فاز الزمالك على مولودية الجزائر 1-0 في الجزائر ضمن دوري أبطال إفريقيا.'], ['أن أحمد شريف سجل هدف التقدم لصالح الزمالك في مرمى مولودية الجزائر من ركلة جزاء.', 'أن أحمد شريف سجل هدف المباراة الوحيد لصالح الزمالك في مرمى مولودية الجزائر من ركلة جزاء.']] },
  // فيسينغ هو المدرب الألماني ينز فيسينغ لا «اللاعب»؛ الترتيب المذكور سابق لتعادل الاتحاد مع الخليج 2-2 يوم 4 ديسمبر
  n624a8634e268ee: { title: 'الاتحاد يدرس تحسين عقد مدربه ينز فيسينغ (أخبار 24)', rep: [['دراسة تعديل عقد اللاعب فيسينج', 'دراسة تعديل عقد المدرب الألماني ينز فيسينغ'], ['إجراء تعديلات على عقد فيسينج، تتضمن', 'إجراء تعديلات على عقد مدربه ينز فيسينغ، تتضمن'], ['يحتل الاتحاد المركز الخامس في دوري روشن السعودي برصيد 27 نقطة، جمعها من 12 مباراة،', 'قبل تعادله مع الخليج 2-2 يوم 4 ديسمبر، كان الاتحاد يحتل المركز الخامس في دوري روشن السعودي برصيد 27 نقطة من 12 مباراة،'], ['وقد جاءت آخر نتائج الفريق بفوز على الدرعية', 'وقبل ذلك جاءت نتائج الفريق بفوز على الدرعية']] },
  // الأرقام سابقة لفوز شباب الأهلي على النصر 1-0 في ديربي دبي (4 ديسمبر)، و«العودة إلى سكة الانتصارات» خطأ بعد الفوز
  n9ab33d2867fa22: { title: 'مدرب شباب الأهلي يشتكي من سوء الحظ (الإمارات اليوم)', rep: [['يحتل شباب الأهلي المركز الثالث في دوري أدنوك للمحترفين برصيد 19 نقطة، وذلك بعد خوض 9 مباريات، حيث حقق الفريق الفوز في 6 مباريات وتعادل في واحدة وخسر في مباراتين.', 'كان شباب الأهلي قبل فوزه على النصر 1-0 في ديربي دبي يحتل المركز الثالث في دوري أدنوك للمحترفين برصيد 19 نقطة من 9 مباريات (6 انتصارات وتعادل وخسارتان)، ورفع رصيده بهذا الفوز إلى 22 نقطة.'], ['شهدت نتائج شباب الأهلي الأخيرة تذبذباً، حيث فاز الفريق على عجمان', 'وقبل الديربي فاز الفريق على عجمان'], ['يتطلع الفريق للعودة إلى سكة الانتصارات في مباراته القادمة ضد بني ياس', 'ويلتقي الفريق في مباراته القادمة بني ياس']] },
  // عنوان عام؛ «المركز 1»
  ne9c859043f6b52: { title: 'الهلال يستهدف نجماً من ليفربول في صفقة مدوية (إرم نيوز)', rep: [['يحتل الهلال المركز 1 في', 'يحتل الهلال المركز الأول في']] },
  // عنوان عام لا يذكر الفريقين؛ «المركز 2/5»؛ مباراة المصري تأتي بعد مواجهة المولودية
  n20b00961e9496f: { title: 'الزمالك ضد مولودية الجزائر والنصر ضد شباب الأهلي: مواعيد مباريات 4 ديسمبر', rep: [['يحتل الزمالك المركز 2 في', 'يحتل الزمالك المركز الثاني في'], ['ويستعد الزمالك لمواجهة المصري يوم الأربعاء، 9 ديسمبر.', 'وبعد مواجهة المولودية يلتقي الزمالك المصري في الدوري يوم الأربعاء، 9 ديسمبر.'], ['يأتي مولودية الجزائر في المركز 5 في', 'يأتي مولودية الجزائر في المركز الخامس في']] },
  // عنوان عام؛ «المركز 2»؛ مباراة المصري تأتي بعد مواجهة المولودية في دوري الأبطال
  n8ee69d54c5b989: { title: 'الزمالك: ضربة مزدوجة في خط الهجوم تربك حسابات معتمد جمال (شبكة تواصل)', rep: [['يحتل الزمالك المركز 2 في', 'يحتل الزمالك المركز الثاني في'], ['يستعد الفريق لخوض مباراته القادمة ضد المصري يوم الأربعاء، 9 ديسمبر.', 'وبعد مواجهة مولودية الجزائر في دوري الأبطال، يلتقي الفريق المصري في الدوري يوم الأربعاء، 9 ديسمبر.']] },
  // عنوان لا يذكر سياق الإصابة؛ «المركز 1»
  n8d9888584876f2: { title: 'الوصل يكشف تطورات إصابة ماليرو بعد مواجهة الوحدة (شبكة تواصل)', rep: [['يحتل الوصل المركز 1 في', 'يحتل الوصل المركز الأول في']] },
  // عنوان معاينة ضعيف للبحث؛ كلمات لاتينية «Mea News»؛ كووورة وجول ليست وكالات أنباء
  n3a1fc11ea4d500: { title: 'الأهلي ضد الفيصلي: موعد المباراة ومعاينة دوري روشن السعودي', rep: [['ذكرت وكالات أنباء منها كووورة وجول وشبكة تواصل الإخبارية ووكالة Mea News،', 'ذكرت مواقع منها كووورة وجول وشبكة تواصل الإخبارية وميا نيوز،'], ['وهو في المركز 4 برصيد', 'وهو في المركز الرابع برصيد'], ['يحتل الفيصلي المركز 14 برصيد', 'يحتل الفيصلي المركز الرابع عشر برصيد']] },
  // عنوان عام لا يذكر الحدث؛ «المركز 3»
  n362f3885cd7505: { title: 'اتحاد الكرة يتكفل بعلاج حسين أمين لاعب الأهلي ومنتخب مصر السابق', rep: [['يحتل الأهلي حالياً المركز 3 في', 'يحتل الأهلي حالياً المركز الثالث في']] },
  // ── فحص ساعي 2026-12-04 23:45 مكة ──
  // عنوان عام؛ «مباراته القادمة أمام المصري» خطأ لأن مواجهة المولودية القارية تسبقها؛ «المركز 2»
  n71f6edfefaaf62: { title: 'معتمد جمال يثق في لاعبي الزمالك رغم الإصابات قبل مواجهة المولودية', rep: [['يحتل الزمالك المركز 2 في', 'يحتل الزمالك المركز الثاني في'], ['يستعد الزمالك لخوض مباراته القادمة أمام المصري، وذلك يوم', 'وبعد مواجهة المولودية، يستعد الزمالك لملاقاة المصري في الدوري يوم']] },
  // الخبر عن الزمالك والبطاقة نسبته لمولودية الجزائر؛ «يعلن التشكيل» والنص يقول «استقر على خياراته»؛ «مباراته القادمة أمام المصري» تسبقها مواجهة المولودية
  n904ee8db10416d: { title: 'مولودية الجزائر ضد الزمالك: معتمد جمال يحسم تشكيل دوري الأبطال', card: { team: { id: 80591, name: 'الزمالك' } }, rep: [['يحتل الزمالك المركز 2 في', 'يحتل الزمالك المركز الثاني في'], ['في المركز 5 في', 'في المركز الخامس في'], ['يستعد الزمالك لمواجهة المصري يوم', 'وبعد هذه المواجهة، يستعد الزمالك لملاقاة المصري في الدوري يوم']] },
  // العنوان والنص لا يذكران الخصم ولا النتيجة (النصر 0-1 شباب الأهلي، 4 ديسمبر)، والرصيد المذكور هو رصيد ما قبل الديربي
  n35e98e35fc20d3: { title: 'النصر 0-1 شباب الأهلي: فوز ثمين يحسم ديربي دبي في دوري أدنوك', rep: [['في تحقيق انتصار ثمين في مواجهة الديربي الأخيرة، مما زاد', 'في تحقيق انتصار ثمين على النصر 1-0 خارج أرضه في ديربي دبي، مما زاد'], ['تمكن من اقتناص الفوز في مباراة الديربي، في نتيجة', 'تمكن من اقتناص الفوز على النصر 1-0 في ديربي دبي، في نتيجة'], ['يحتل شباب الأهلي المركز 3 في دوري أدنوك للمحترفين برصيد 19 نقطة، جمعها من خوض 9 مباريات، حيث حقق الفوز في 6 مواجهات وتعادل في واحدة، بينما تعرض للخسارة في مباراتين.', 'كان شباب الأهلي قبل الديربي يحتل المركز الثالث في دوري أدنوك للمحترفين برصيد 19 نقطة من 9 مباريات (6 انتصارات وتعادل وخسارتان)، ورفع رصيده بهذا الفوز إلى 22 نقطة.']] },
  // عنوان لا يذكر الحدث الحقيقي؛ وسوم خاطئة: «كايو» لاعب الشارقة ونادي الشارقة والدوري الإماراتي لا علاقة لها بالخبر؛ «المركز 1»
  nd5ee0952dfa20b: { title: 'كايو سيزار: كورينثيانز يدرس 3 حلول لشراء عقده من الهلال (365 سكورز)', untag: [523663, 102124, 538], rep: [['يحتل الهلال المركز 1 في', 'يحتل الهلال المركز الأول في']] },
  // المباراة على ملعب النصر وانتهت 1-0 لشباب الأهلي؛ «حالياً» مع ترتيب ما قبل المباراة
  nb5ac22e6625a5c: { title: 'يوري سيزار يغادر مباراة النصر وشباب الأهلي مصاباً وباكياً', rep: [['في قمة شباب الأهلي ضد النصر،', 'في مباراة النصر وشباب الأهلي التي انتهت بفوز شباب الأهلي 1-0،'], ['ويحتل شباب الأهلي حالياً المركز 3 في دوري أدنوك للمحترفين برصيد 19 نقطة، بينما يأتي النصر في المركز 8 برصيد 11 نقطة.', 'وكان شباب الأهلي قبل المباراة في المركز الثالث في دوري أدنوك للمحترفين برصيد 19 نقطة، والنصر في المركز الثامن برصيد 11 نقطة.']] },
  // عنوان مبهم؛ الخبر عن صفقة للأهلي والبطاقة نسبته للزمالك (المذكور فقط عبر مدربه السابق)
  n3070fa7fc072d0: { title: 'الأهلي: تعثر صفقة جديدة بسبب مدرب الزمالك السابق (شبكة تواصل)', card: { team: null } },
  // ── فحص ساعي 2026-12-04 21:30 مكة ──
  // خبر أرتيتا: قصة نيوكاسل من الماضي لا «مستقبل المدير الفني»، والملخص لا يذكر الخبر الحقيقي (نفي إعارة داونمان)، و«2 تعادلات»
  'na9e394b9b28512': { title: 'أرتيتا ينفي إعارة داونمان ويبحث مع إدارة آرسنال الانتقالات الشتوية', rep: [['تتصاعد الشائعات حول مستقبل المدير الفني، بينما تركز الإدارة على خطة الانتقالات الشتوية وثبات المواهب الشابة.', 'نفى أرتيتا وجود خطط لإعارة اللاعب الشاب ماكس داونمان، وسط تقرير عن اجتماعه بإدارة آرسنال لمناقشة خطة الانتقالات الشتوية.'], ['تتعلق بمستقبل المدير الفني', 'تتعلق بالمدير الفني'], ['9 انتصارات و2 تعادلات', '9 انتصارات وتعادلين']] },
  // ── فحص ساعي 2026-12-04 19:30 مكة ──
  // بيانات /api/players?comp=54: تيتس وابن الطالب وغريغوريتش «يتقاسمون» الثالث لا «يتصدرون»، ونميشا ضمن ستة لاعبين بـ6 أهداف، و«ولايبزج/غرويل فيردر بريمن» صياغة مختلطة، و«ماذا بعد» بلا معلومة
  'r54-2026-12-04': { title: 'فولكروغ يتصدر هدافي الدوري الألماني بـ11 هدفاً وشيك يلاحقه بـ10', rep: [
    ['تشهد منافسات الدوري الألماني موجة هجومية ملحوظة، حيث يتصدر نيكلاس', 'يتصدر نيكلاس'],
    ['محققاً معدل هجومي مثير للإعجاب', 'بمعدل هدف في كل مباراة'],
    ['ويشهد الترتيب تنافساً شرساً لاحتلال المركز الثالث، حيث يتصدر فيليب تيتس ويونس ابن الطالب وميكائيل غريغوريتش بكل منهم 7 أهداف', 'ويتقاسم المركز الثالث فيليب تيتس (ماينز) ويونس ابن الطالب (آينتراخت فرانكفورت) وميكائيل غريغوريتش (أوجسبورغ) برصيد 7 أهداف لكل منهم'],
    ['بينما يأتي فيليكس نميشا في المركز السادس برصيد 6 أهداف في 11 مباراة', 'ثم فيليكس نميشا (دورتموند) ضمن ستة لاعبين برصيد 6 أهداف، وقد سجلها في 11 مباراة'],
    ['يتزامن صعود نيكلاس فولكروغ مع قوة هجومية عامة في الدوري، حيث يأتي هاري كين صاحب بايرن ميونخ في صدارة صناع الأهداف', 'وفي صناعة الأهداف يتصدر هاري كين لاعب بايرن ميونخ القائمة'],
    ['متقدماً على أنطونيو نوسا ولايبزج وماركو غرويل فيردر بريمن بكل منهما 7 تمريرات حاسمة في 11 و 9 مباريات على التوالي', 'متقدماً على أنطونيو نوسا (لايبزج) وماركو غرول (فيردر بريمن) برصيد 7 تمريرات حاسمة لكل منهما في 11 و9 مباريات على التوالي'],
    ['يستمر الصراع على صدارة الترتيب، حيث يواجه نيكلاس فولكروغ تحديات كبيرة للحفاظ على صدارة الترتيب أمام منافسين يملكون نفس القدرات الهجومية.', 'يتقدم نيكلاس فولكروغ بفارق هدف واحد على باتريك شيك، وبفارق 4 أهداف على ثلاثي المركز الثالث.']] },
  // ── فحص ساعي 2026-12-04 15:30 مكة ──
  // المصدر (شبكة تواصل عن elsport): إعلان رسمي لتمديد عقد القائد فيديريكو فالفيردي حتى 30 يونيو 2031 — لا «شائعات غير مؤكدة»؛
  // ترتيب النتائج خاطئ (فالنسيا 0-3 يوم 7 نوفمبر، ثم سيلتا فيغو 2-1 يوم 21 نوفمبر، ثم الخسارة 1-2 أمام ألافيس يوم 28 نوفمبر هي الأخيرة)؛ حذف التخمين والمبالغة
  n4529d21c5fea31: { title: 'فيديريكو فالفيردي: ريال مدريد يمدد عقد قائده رسمياً حتى 2031', rep: [
    ['عن تمديد عقد قائد ريال مدريد لينتهي في عام 2031، وهو خبر يثير اهتمام المشجعين في ظل استقرار الفريق الكروي.', 'أن ريال مدريد مدّد رسمياً عقد قائده الأوروغوياني فيديريكو فالفيردي حتى عام 2031.'],
    ['فإن ريال مدريد قام بتمديد عقد قائده بشكل رسمي حتى موسم 2031، وهو خبر يُعد حالياً من الشائعات غير المؤكدة.', 'أعلن ريال مدريد رسمياً تمديد عقد قائده الأوروغوياني فيديريكو فالفيردي حتى 30 يونيو 2031، وهو الذي انضم إلى النادي عام 2016.'],
    ['يتصدر ريال مدريد المركز الثالث', 'يحتل ريال مدريد المركز الثالث'],
    ['ورغم خسارته الأخيرة على أرضه أمام ألافيس بنتيجة 1-2، إلا أنه عاد بقوة بفوزه على سيلتا فيغو 2-1، ثم فاز على فالنسيا خارج أرضه بنتيجة 3-0.', 'وكان قد فاز على فالنسيا خارج أرضه 3-0 ثم على سيلتا فيغو 2-1، قبل أن يخسر في آخر مبارياته على أرضه أمام ألافيس 1-2.'],
    ['ستكون المباراة القادمة أمام أتلتيك بلباو يوم الأحد، 6 ديسمبر، وربما يساهم هذا الخبر في تعزيز الروح المعنوية للفريق قبل المواجهة الحاسمة.', 'يحل ريال مدريد ضيفاً على أتلتيك بلباو في الدوري الإسباني يوم الأحد 6 ديسمبر.'],
  ] },
  // ‏«12 مباريات» خطأ لغوي، والعنوان عام لا يذكر الأرقام
  's53-9746-2026-12-04': { title: 'لو هافر بلا فوز في 12 مباراة و8 هزائم متتالية في الدوري الفرنسي', rep: [
    ['12 مباريات', '12 مباراة'],
    ['تعد أطول رقم له منذ 1933/1934', 'تعد أطول سلسلة له منذ موسم 1933/1934'],
    ['وهو أطول رقم له منذ 1933/1934', 'وهي أطول سلسلة له منذ موسم 1933/1934'],
  ] },
  // ── فحص ساعي 2026-12-04 14:30 مكة ──
  // المصدر (الميدان، زاوية «ميدان العرب»): «ميدان العرب» اسم الزاوية لا موضوع الخبر؛ «عرض جدي يطالب برحيل» و«المفاوضات جارية» غير موجودين في المصدر؛
  // الملخص نسب لقطر استضافة «المباراة القادمة للبطولة» والمقصود كأس السوبر المصري؛ ترتيب النتائج الأخيرة خاطئ (القناة 3-3 يوم 21 أكتوبر، ثم مودرن سبورت 1-0 يوم 29 أكتوبر، ثم بيراميدز 0-2 يوم 23 نوفمبر)؛ «فريقاً» خطأ نحوي؛ المصدر «الميدان» لا Howl.Link
  nb243723b4ce523: { title: 'الأهلي: عرض خليجي لأحد نجومه وقطر تريد استضافة السوبر (الميدان)', card: { source: 'الميدان' }, rep: [
    ['تسربت أنباء عن اهتمام خليجي بنجم الأهلي، في وقت تتجه فيه أنظار قطر لاستضافة المباراة القادمة للبطولة', 'نشر موقع الميدان أن عرضاً خليجياً قد يقود أحد نجوم الأهلي للرحيل، وأن قطر تريد استضافة كأس السوبر المصري'],
    ['بدأت أنباء رياضية تتداولها وسائل الإعلام حول "ميدان العرب"، حيث ذكرت تقارير صحفية أن هناك عرضاً خليجياً جدياً يطالب برحيل نجم الأهلي، في وقت تتجه فيه أنظار مسؤولي كرة القدم في قطر لاستضافة السوبر المصري. وذكرت المصادر أن المفاوضات جارية في هذه المرحلة.', 'نشر موقع الميدان ضمن زاويته «ميدان العرب» أن عرضاً خليجياً قد يقود أحد نجوم الأهلي للرحيل، في وقت تسعى فيه قطر لاستضافة كأس السوبر المصري.'],
    ['يتصدره فريقاً بيراميدز ومودرن سبورت', 'يتصدره بيراميدز ومودرن سبورت'],
    ['ورغم الفوز الأخير خارج أرضه أمام مودرن سبورت بنتيجة 1-0، إلا أن الفريق تعرض لخسارة مؤلمة على أرضه أمام بيراميدز بهدفين مقابل لا شيء، قبل أن يتعادل مع القناة 3-3.', 'ومن نتائجه الأخيرة التعادل مع القناة 3-3، ثم الفوز على مودرن سبورت 1-0، ثم الخسارة أمام بيراميدز بهدفين دون رد.']] },
  's54-9823-2026-12-04': { title: 'بايرن ميونخ بلا خسارة خارج أرضه في أكثر من 30 مباراة ويهدد رقم 33', rep: [['يسجل حضوراً قوياً في الدوري الألماني، محاطاً بسلسلة من الإنجازات التي تهدد الأرقام القياسية التاريخية منذ موسم 1945/1946', 'بلا خسارة في أكثر من 30 مباراة خارج أرضه في الدوري الألماني، ويهدد الرقم القياسي البالغ 33 مباراة'], ['يواصل استعراض قوته في الدوري الألماني بأسلوب يثير الدهشة، حيث سجّل رقماً قياسياً جديداً يفوق الـ 30 مباراة خارج أرضه دون خسارة', 'يواصل في الدوري الألماني سلسلة تفوق 30 مباراة خارج أرضه دون خسارة'], [' هذا الظهور القوي على أرض المنافسين يضيف طبقة جديدة من الإحصائيات المذهلة لفريق بايرن ميونخ.', ''], ['حيث تشير الإحصائيات إلى أن أطول سلسلة خالية من الخسارة حققها الفريق كانت 53 مباراة في موسم 1945/1946', 'بينما يبلغ الرقم القياسي التاريخي في هذا الجانب 53 مباراة'], ['مع اقتراب مباراة القادمة، يواجه بايرن ميونخ فرصة ذهبية لتعزيز مكانته القيادية وتحقيق المزيد من الإنجازات التاريخية التي تاريخها يمتد لسنوات طويلة، مما يبشر بموسم قوي ومليء بالإنجازات.', 'مع اقتراب المباراة القادمة، يملك بايرن ميونخ فرصة لمواصلة سلسلته خارج أرضه والاقتراب أكثر من الرقم القياسي.']] },
  // ── فحص ساعي 2026-12-04 12:30 مكة ──
  // عنوان عام لا يذكر الأندية؛ «خسارة برشلونة الوحيدة أمام أتلتيكو خارج أرضه» خطأ: برشلونة فاز على أتلتيكو (1-2 في مدريد يوم 8 نوفمبر)، والجدول الرسمي بعد الجولة 14: 13 فوزاً وخسارة واحدة (39 نقطة)، والريال ثالث بـ33 بعد الخسارة 1-2 أمام ألافيس
  nf3feb69e6cd5aa: { title: 'ريال مدريد وبرشلونة وليفربول يتنافسون على صفقة دفاعية (كووورة)', rep: [
    ['تتداول أخبار غير مؤكدة حول صفقة دفاعية قد تضيف طابعاً جديداً للمنافسة بين ريال مدريد وبرشلونة وليفربول.', 'تتداول تقارير غير مؤكدة، منها كووورة، تنافس ريال مدريد وبرشلونة وليفربول على صفقة دفاعية.'],
    ['ذكرت مصادر إخبارية متعددة، من بينها كووورة وشبكة تواصل الإخبارية، عن خبر يتعلق بصفقة دفاعية،', 'نشرت مصادر إخبارية، من بينها كووورة وشبكة تواصل الإخبارية، خبراً عن صفقة دفاعية،'],
    ['محققاً 13 انتصاراً وواحدة فقط خسارة أمام أتلتيكو مدريد خارج أرضه.', 'محققاً 13 انتصاراً وخسارة واحدة دون أي تعادل.']] },
  // ── فحص ساعي 2026-12-04 11:30 مكة ──
  // الهلال 33 نقطة من 12 مباراة = 11 فوزاً وخسارة واحدة بلا تعادل («وتعادلاً» خطأ)؛ «شهدت الفريق» خطأ نحوي؛ عنوان وملخص أوضح من عناوين المصدرين
  nc068e4fb1064b2: { title: 'ياسين بونو حارس الهلال يكشف سبب غيابه عن حفل جوائز الكاف', rep: [
    ['أكدت وسائل الإعلام أن اللاعب الهلالي ياسين بونو صرح عن سبب غيابه عن الحفل الكبير.', 'كشف حارس الهلال ياسين بونو سبب غيابه عن حفل جوائز الاتحاد الأفريقي (الكاف)، وفق ما نشرته أخبار 24 والقدس العربي.'],
    ['حيث حقق 11 فوزاً وتعادلاً وخسر مباراة واحدة', 'حيث حقق 11 فوزاً وخسر مباراة واحدة دون أي تعادل'],
    ['شهدت الفريق آخر نتائجه', 'شهد الفريق في آخر نتائجه']] },
  // ── فحص ساعي 2026-12-04 10:30 مكة ──
  // سباق هدافي الدوري السعودي (r536): رونالدو ورايندرز والنصيري متساوون بـ8 أهداف (لا «ثانٍ» منفرد)، فيليكس 7 تمريرات في 12 مباراة (لا 11) والجوير 6 في 13 (لا 12)، «يرصد ثغرات الشباك ببراعة» و«كأس الذهبي» و«المعركة مفتوحة» غير موجودة في البيانات (توني متقدم بفارق 7 أهداف)
  'r536-2026-12-04': { title: 'إيفان توني يتصدر هدافي دوري روشن بـ15 هدفاً وبفارق 7 أهداف', rep: [
    ['فيما يرصد النجم كريستيانو رونالدو ثغرات شباك المنافسين ببراعة', 'فيما يتقاسم كريستيانو رونالدو وتيجاني رايندرز ويوسف النصيري المركز الثاني بـ8 أهداف لكل منهم'],
    ['ويحافظ النجم كريستيانو رونالدو على المركز الثاني برصيد 8 أهداف في 12 مباراة، بينما يتصدر تيجاني رايندرز ويوسف النصيري مشهد الهدافين الثلاثة برصيد 8 أهداف لكل منهما في 11 و12 مباراة على التوالي.', 'ويتقاسم المركز الثاني برصيد 8 أهداف كل من كريستيانو رونالدو (النصر) في 12 مباراة، وتيجاني رايندرز (القادسية) في 11 مباراة، ويوسف النصيري (الاتحاد) في 12 مباراة.'],
    ['برصيد 7 تمريرات حاسمة في 11 مباراة', 'برصيد 7 تمريرات حاسمة في 12 مباراة'],
    ['برصيد 6 تمريرات حاسمة في 12 مباراة', 'برصيد 6 تمريرات حاسمة في 13 مباراة'],
    ['يبدو أن معركة كأس الذهبي في الدوري السعودي لا تزال مفتوحة أمام كل من يطمح للصعود إلى القمة، خاصة مع تواجد لاعبين من القادسية والنصر في صدارة القوائم المختلفة.', 'يبتعد إيفان توني (الأهلي) بفارق 7 أهداف عن أقرب ملاحقيه، فيما يحضر لاعبو النصر والقادسية بقوة في قائمتي الهدافين وصناعة الأهداف.']] },
  // ── فحص ساعي 2026-12-04 09:30 مكة ──
  // «عودته للمشافي» و«ربط نقده بتراجع مستواه» مختلقان؛ المصدر: انتقاد بابلو بينتو (دازن) لتعامله مع إصابته أمام أتلتيكو. برشلونة 13 فوزاً بلا تعادل وخسارة (39 نقطة)، والفوز على أتلتيكو 2-1 يوم 2 ديسمبر هو الأحدث وعلى أرضه (af1570555)، و«360 دقيقة» يناقض «1597 دقيقة» في المصدر
  nf3b0bf8a702899: { title: 'لامين يامال: بابلو بينتو ينتقد قلة خبرته في التعامل مع إصابته أمام أتلتيكو', rep: [
    ['أثار خبر عودة اللاعب الشاب إلى المشافي جدلاً واسعاً في الأوساط الرياضية، حيث ربطت تقارير صحفية بين نقده الحاد وتراجع مستواه.', 'انتقد بابلو بينتو عبر شبكة «دازن» تعامل لامين يامال مع الإصابة التي تعرض لها أمام أتلتيكو مدريد، معتبراً أنها تعكس قلة خبرة اللاعب بحدود قدرات جسده.'],
    ['وصلت الانتقادات إلى مستوى "النار" واصفة إياها بأن قلة الخبرة لدى اللاعب هي العامل الذي ضاعف من وطأة إصابته.', 'أشار خوليو بوليدو إلى أن يامال طلب استبداله ثم تراجع عن طلبه، محذراً من أن الدقائق التي استمر فيها ربما زادت حدة الإصابة. وأعلن برشلونة يوم 3 ديسمبر أنها إصابة عضلية خفيفة في العضلة الخلفية للفخذ الأيمن، وأن عودته إلى التدريبات الجماعية منتظرة بعد عطلة أعياد الميلاد.'],
    ['حقق هذا الموسم 3 أهداف و4 تمريرات حاسمة في 360 دقيقة لعب، بمعدل تقييم بلغ 8.73.', 'خاض هذا الموسم 1597 دقيقة مع برشلونة، وهي الحصيلة الأعلى بين لاعبي الفريق الميدانيين بحسب صحيفة «إل باييس».'],
    ['جمع خلالها 13 انتصاراً وتعادلاً وخسارة واحدة. شهدت الفريق آخر مبارياته فوزاً على ديبورتيفو لاكورونيا خارج أرضه بنتيجة 5-1، ثم فوزاً على فياريال على أرضه بنتيجة 3-2، وفوزاً آخر على أتلتيكو مدريد خارج أرضه بنتيجة 2-1.', 'جمع خلالها 13 انتصاراً وخسارة واحدة، وآخرها الفوز على أتلتيكو مدريد 2-1 يوم 2 ديسمبر، وهي المباراة التي خرج فيها يامال مصاباً في الدقيقة 62 بعد أن سجل الهدف الثاني.']] },
  // ── فحص ساعي 2026-12-04 07:30 مكة ──
  // دونيل مالين ليس «رومانياً» ولا «صانع ألعاب» (لاعب روما)، ورايموندو ثالث لا «يشارك في الصدارة»، ودوفيكاس 7 أهداف في 13 مباراة لا 8، وكرستوفيتش في 13 مباراة، و«الترتيز»
  'r55-2026-12-04': { title: 'دونيل مالين يتصدر هدافي الدوري الإيطالي بـ13 هدفاً أمام فاريلا', rep: [
    ['يتصدر صافرات الأهداف في الدوري الإيطالي حالياً صانع الألعاب الروماني دونيل مالين', 'يتصدر قائمة الهدافين في الدوري الإيطالي حالياً دونيل مالين لاعب روما'],
    ['بينما يشارك أنطونيو رايموندو من فروزينوني في صدارة التهديف برصيد 8 أهداف في 10 مباريات.', 'بينما يحل أنطونيو رايموندو من فروزينوني ثالثاً برصيد 8 أهداف في 10 مباريات.'],
    ['بينما يتنافس ثلاثة لاعبون آخرون على المركز الثالث برصيد 8 أهداف لكل منهما. يأتي ماركوس تورام من إنتر ميلان ونيكولا كرستوفيتش من أتالانتا وأنستاساس دوفيكاس من كومو في المركز الثالث، وهم يملكون 8 أهداف لكل منهما في 12 مباراة.', 'بينما يتقاسم ثلاثة لاعبين المركز الثالث برصيد 8 أهداف لكل منهم: أنطونيو رايموندو من فروزينوني في 10 مباريات، وماركوس تورام من إنتر ميلان في 12 مباراة، ونيكولا كرستوفيتش من أتالانتا في 13 مباراة، ويليهم أناستاسيوس دوفيكاس من كومو بـ7 أهداف في 13 مباراة.'],
    ['في منافسة شرسة على صدارة الترتيز', 'في منافسة على صدارة الترتيب']] },
  // غرفة الكرة العربية: عناوين أقوى للبحث وتصحيح أخطاء لغوية ونص لاتيني
  n424dd1310265bb: { title: 'الزمالك يعلن إصابة آدم كايد وأحمد الجفالي قبل مواجهة المولودية', rep: [
    ['ويستعد الزمالك لخوض مباراته القادمة ضد المصري', 'ويستعد الزمالك لخوض مباراته القادمة في الدوري أمام المصري']] },
  n80390e1ac40570: { title: 'خيمينيز: شخصية لاعبي الوصل سر صدارة الدوري الإماراتي' },
  nc84fb0f697326b: { title: 'الأهلي ضد الفيصلي: غيابات مؤثرة قبل الجولة 14 من الدوري السعودي', rep: [
    ['منها «يلاكورة» و«شبكة تواصل الإخبارية» و«youlyou.com»،', 'منها «يلاكورة» و«شبكة تواصل الإخبارية»،']] },
  ne6b6ad5f438733: { title: 'إنزاغي يوضح موقف واتكينز ويكشف سبب غياب الدوسري أمام الدرعية' },
  n6b886dcadbd9e5: { title: 'غضب بين لاعبي الزمالك بسبب عرض الـ12 مباراة قبل مواجهة المولودية', rep: [
    ['جدلاً واساً', 'جدلاً واسعاً']] },
  n094c9ce255c84d: { title: 'الجزيرة يفوز على العين في ديربي أبوظبي ويرفع رصيده إلى 21 نقطة' },
  nab83c3bc357899: { title: 'عبدالرزاق حمدالله يصف الاتحاد بالحب الحقيقي ويوجه رسائل للنصر' },
  ncfda4de1407f24: { rep: [['صاحب الـ 24 عاماً والملعب ضمن صفوف الأهلي', 'صاحب الـ 24 عاماً واللاعب ضمن صفوف الأهلي']] },
  // ── فحص ساعي 2026-12-04 05:30 مكة ──
  // كارلوس تيفيز أرجنتيني لا «برازيلي» واسمه ليس «جافيير»؛ ومقدمة مبتورة الصياغة
  n4a74d4ca603f6f: { title: 'ميسي يشارك ورونالدو يغيب عن مباراة اعتزال كارلوس تيفيز', rep: [
    ['اللاعب البرازيلي جافيير تيفيز', 'اللاعب الأرجنتيني كارلوس تيفيز'],
    ['نشرت وسائل الإعلام الكاملة القائمة المشاركة في مباراة اعتزال جافيير تيفيز', 'كُشفت القائمة الكاملة للمشاركين في مباراة اعتزال كارلوس تيفيز'],
    ['جافيير تيفيز', 'كارلوس تيفيز']] },
  // ── فحص ساعي 2026-12-04 03:30 مكة ──
  // مباراة الهلال والدرعية لُعبت في 3 ديسمبر (الجولة 14) قبل النشر، فـ«قبل مواجهة الدرعية» خطأ والأرقام تسبقها؛ البطاقة والوسم نسبا الخبر للدرعية لا للهلال
  n9a90c991653896: { title: 'إنزاغي يكشف سبب عدم بدء سالم الدوسري أمام الدرعية وحقيقة إصابة واتكينز', card: { team: null }, untag: [1787233], rep: [
    ['قبل مواجهة الدرعية، وذلك لتبديد الشكوك حول جاهزية العناصر الأساسية للفريق.', 'بعد مواجهة الدرعية في الدوري السعودي.'],
    ['يحتل الهلال المركز 1 برصيد 33 نقطة بعد 12 مباراة', 'كان الهلال قبل مواجهة الدرعية يحتل المركز 1 برصيد 33 نقطة بعد 12 مباراة']] },
  // ── فحص ساعي 2026-12-04 01:20 مكة ──
  // «أطول سلسلة خسارات منذ 90 عاماً» خطأ: السلسلة 9 مباريات بلا فوز، والرقم المهدد من موسم 1929/1930؛ «يواجه فريقاً يمر بفترة» توحي بالخصم
  's55-7943-2026-12-04': { title: 'ساسولو بلا فوز في 9 مباريات متتالية ورقم سلبي من 1929-1930 مهدد', rep: [
    ['حيث يتراوح بين تحطيم الرقم القياسي التاريخي أو كسر سلسلة من الفشل المتواصل.', 'إذ يمر بسلسلة من 9 مباريات متتالية دون فوز تهدد رقماً سلبياً من موسم 1929/1930.'],
    ['حيث يواجه فريقاً يمر بفترة من التدهور الشديد في الأداء.', 'حيث يمر بفترة من التراجع الشديد في النتائج.']] },
  // ── فحص ساعي 2026-12-03 23:30 مكة ──
  // أحمد رضا لاعب الأهلي (وفق المصادر: صدى البلد، اليوم السابع)، لا لاعب وادي دجلة الذي يحمل الاسم نفسه؛ فقرة الأرقام كانت لذلك اللاعب
  na1862d79fbbee9: { title: 'أحمد رضا: وكيله يعرضه على البنك الأهلي والمصري بعد فتح الأهلي باب رحيله', card: { player: null }, untag: [1594969], rep: [
    ['ناديي البنك الأهلي والمصري', 'ناديي البنك الأهلي والمصري البورسعيدي'],
    ['عرض اللاعب على البنك الأهلي والمصري بعد', 'عرض اللاعب على البنك الأهلي والمصري البورسعيدي بعد'],
    ['## بالأرقام والموقف الحالي\n\nيأتي هذا وسط مشاركات أحمد رضا لاعب وادي دجلة صاحب الـ 23 عاماً هذا الموسم حيث لعب 647 دقيقة دون تسجيل أو صناعة، بمعدل تقييم 6.69، بينما يقبع وادي دجلة في المركز 16 برصيد 8 نقاط من 9 مباريات.\n\n', ''],
    ['في ظل ارتباط الأندية بمبارياتهم المقبلة في الدوري.', 'مع اقتراب فترة الانتقالات المقبلة.'],
  ] },
  // ── فحص ساعي 2026-12-03 22:30 مكة ──
  // برشلونة: 13 فوزاً بلا تعادل وخسارة واحدة (39 نقطة من 14)، والفوز على أتلتيكو 2-1 كان على أرضه (af1570555)؛ جملة «وتجتاح النتيجة الحالية» بلا معنى، و«البلانغا» خطأ
  n821e1431682453: { title: 'سيميوني يكشف نقطة ضعف برشلونة وغضب في أتلتيكو بعد الخسارة 2-1', card: { source: 'شبكة تواصل الإخبارية' }, rep: [
    ['أثار تصريحات "سيميوني" غضباً', 'أثارت تصريحات "سيميوني" غضباً'],
    ['بينما أكد موقع "youlyou.com" نفس الرؤية. كما أفاد الموقع', 'ونقل موقع إخباري آخر الرؤية نفسها، وأفاد'],
    ['حقق خلالها 13 فوزاً وتعادلاً واحداً وخسر واحداً', 'حقق خلالها 13 فوزاً دون أي تعادل وخسر مرة واحدة'],
    ['وتجتاح النتيجة الحالية الفريق، حيث فاز', 'وفي آخر نتائجه فاز'],
    ['وفاز أيضاً على أتلتيكو مدريد خارج أرضه بنتيجة 2-1', 'وفاز أيضاً على أتلتيكو مدريد على أرضه بنتيجة 2-1'],
    ['وتستعد "البلانغا"', 'ويستعد "البلاوغرانا"'], ['فيما تبحث برشلونة عن', 'فيما يبحث برشلونة عن']] },
  // مباراة الأهلي (المضيف) والفيصلي af1603089؛ وسم «جدة» (1017737) فريق آخر لا علاقة له بالخبر
  n3465f22989d6d9: { title: 'أبو الشامات يغيب عن أهلي جدة أمام الفيصلي (المصري اليوم)', untag: [1017737], rep: [['هذه اللقاء', 'هذا اللقاء'], ['11 نقطة حصدهما بعد', '11 نقطة حصدها بعد']] },
  // الطعن رفضته المحكمة الرياضية الدولية (كاس) لا «الفيدرالية»
  ne5389e73f41c45: { title: 'الأهلي يعلن رفض «كاس» طعن بيراميدز وتأكيد لقب الدوري المصري 2024-2025', rep: [
    ['رفض الفيدرالية طعن', 'رفض المحكمة الرياضية الدولية (كاس) طعن'], ['وششبكة تواصل', 'وشبكة تواصل'],
    ['بعد 9 مباراة حقق خلالها فاز 6 وتعادل 2 وخسر 1', 'بعد 9 مباريات حقق خلالها 6 انتصارات وتعادلين وخسارة واحدة'],
    ['من 9 مباراة بفوزه في 9 مباريات', 'من 9 مباريات بفوزه فيها جميعاً']] },
  n8280000c8cefb3: { title: 'الوصل يعلن استقرار الحالة الصحية للاعبه مالهيرو (البيان)', rep: [
    ['في خطوة بعثبت الطمأنية في نفوس', 'في خطوة بعثت الطمأنينة في نفوس'],
    ['بعد خوض 10 مباراة، حيث حقق الفوز في 7 مواجهات وتعادل في مباراتخرى وخسر مرتين', 'بعد خوض 10 مباريات، حيث حقق الفوز في 7 مواجهات وتعادل في مباراة واحدة وخسر مرتين'],
    ['وفوز على حتا على أرضه', 'وفاز على حتا على أرضه'], ['تؤكد تحسن وضع اللاعب واستقرار حالته بشكل كامل', 'تؤكد تحسن وضع اللاعب واستقرار حالته']] },
  n100e2f6b93eb75: { card: { source: 'صدى البلد · اليوم السابع' }, rep: [
    ['وبحسب ما نشرته شبكة تواصل الإخبارية وموقع www.youlyou.com، شدد', 'وبحسب ما نشرته شبكة تواصل الإخبارية، شدد'],
    ['جمعها من 9 مباراة', 'جمعها من 9 مباريات'], ['بعد 9 مباراة حقق', 'بعد 9 مباريات حقق'], ['وتعادل في 2 وخسر مثلها', 'وتعادل في مباراتين وخسر مثلهما']] },
  // ── فحص ساعي 2026-12-03 20:40 مكة ──
  // فوز برشلونة على أتلتيكو 2-1 كان على أرضه (af1570555) لا خارجها؛ «أمام … برشلونة» و«فريقيه السابقين» خطأ (جوردون لاعب برشلونة ولم يلعب لأي من الفريقين سابقاً)
  ne079db0c2851e8: { title: 'جوردون يواصل اللعب مع برشلونة رغم الإصابة (يلاكورة)', rep: [
    ['شارك في المواجهات الكبرى أمام أتلتيكو مدريد وبرشلونة رغم معاناته من إصابة.', 'شارك مع فريقه في المواجهات الكبرى ومنها مباراة أتلتيكو مدريد رغم معاناته من إصابة.'],
    ['حيث شارك فعلياً في المباريات التي جمعته بفريقيه السابقين.', 'حيث واصل المشاركة مع برشلونة.'],
    ['بفضل فوزه في 13 منها وتعادله في صفر وخسارته واحدة فقط. ورغم ذلك، حقق الفريق فوزاً تاريخياً على أتلتيكو مدريد بنتيجة 2-1 خارج أرضه، وهو', 'بفضل فوزه في 13 منها دون أي تعادل وخسارته مرة واحدة فقط، وآخرها الفوز على أتلتيكو مدريد 2-1 على أرضه، وهو']] },
  // ── فحص ساعي 2026-12-03 19:20 مكة ──
  // المصدر عن معرض في «قاعة الزمالك للفن» (حي الزمالك بالقاهرة) لا عن النادي؛ التصنيف «انتقالات» خاطئ — نُبقي فقط وقائع النادي من بياناتنا
  n61efc20a0232a1: { title: 'الزمالك ثانياً في الدوري المصري بـ22 نقطة قبل مواجهة المصري', card: { label: 'أخبار الأندية' }, rep: [
    ['تستعد قاعة الزمالك للفن لافتتاح معرض جديد للفنان ماهر دياب بالتزامن مع تقديم فريق كرة القدم مستويات قوية في الدوري.', 'يحتل الزمالك المركز الثاني في الدوري المصري برصيد 22 نقطة من 9 مباريات، ويلتقي المصري يوم الأربعاء 9 ديسمبر.'],
    ['## انطلاق المعرض الفني\n\nبحسب ما نشرته وسائل الإعلام في معلومات غير مؤكدة، تفتتح قاعة الزمالك للفن معرض "فانتازماغوريا" للفنان ماهر دياب يوم 6 ديسمبر.\n\n', ''],
    ['## تألق الفريق الكروي\n\nوفي السياق الرياضي، يحتل نادي الزمالك', '## موقع الزمالك في الدوري\n\nيحتل نادي الزمالك']] },
  // ── فحص ساعي 2026-12-03 18:20 مكة ──
  // المصدر (أبوظبي الرياضية): «خروج بيدرو مالهيرو من المباراة بعد تعرضه للإصابة»؛ التصنيف «انتقالات» خاطئ، و«ودمج» صوابها «وصنع»
  n6b6d0a20aabd58: { title: 'بيدرو مالهيرو يغادر مباراة الوحدة والوصل مصاباً', card: { label: 'إصابات' }, rep: [['ودمج تمريرتين حاسمتين', 'وصنع تمريرتين حاسمتين']] },
  // المصدر (365 سكورز): «بوسيتش يؤكد غياب ثنائي الأهلي ضد الفيصلي» وهما زكريا هوساوي وروجير إيبانيز؛ الخبر لم يسمّهما وكرّر «نجم الأهلي وثنائي الفريق»
  n6de224116037df: { title: 'الأهلي يفتقد هوساوي وإيبانيز أمام الفيصلي بتأكيد من بوسيتش', card: { source: '365 سكورز · يلاكورة' }, rep: [
    ['تلقى النادي الأهلي ضربة موجعة قبل مباراته المرتقبة أمام الفيصلي بتأكيد غياب اثنين من نجوم الفريق بداعي الإصابة.', 'أكد مارينو بوسيتش مدرب الأهلي غياب زكريا هوساوي وروجير إيبانيز عن مواجهة الفيصلي لعدم جاهزيتهما بسبب الإصابة.'],
    ['تعرض النادي الأهلي لصدمة مدوية بعد تأكيد غياب ثنائي الفريق عن المواجهة المرتقبة القادمة.', 'أكد المدرب مارينو بوسيتش في المؤتمر الصحفي غياب الثنائي زكريا هوساوي وروجير إيبانيز عن مواجهة الفيصلي لعدم جاهزيتهما.'],
    ['فإن نجم الأهلي وثنائي الفريق سيغيبان رسمياً عن لقاء الفيصلي القادم.', 'فإن إيبانيز يعاني إصابة في الساق تعرض لها أمام النصر، فيما لم يتعافَ هوساوي بعد من إصابة في رباط الركبة.'],
    ['«365Scores»', '«365 سكورز»'], ['هذه اللقاء', 'هذا اللقاء']] },
  // «القناة» نادٍ أُقحم من «القناة الناقلة»: فقرتا الأرقام والمباراة القادمة عن نادي القناة لا علاقة لهما بالخبر؛ و«Masrawy» بحروف لاتينية
  n36f00bd3c80d7a: { title: 'المغرب ضد إسبانيا في كأس العالم للناشئين: القناة الناقلة للمباراة', card: { team: null, source: 'مصراوي' }, untag: [316488, 101757, 101754, 797212, 519], rep: [
    ['وموقع Masrawy', 'وموقع مصراوي'],
    ['\n\n## بالأرقام\n\nفي سياق متصل، تشير بيانات AZ SPORT إلى أن فريق القناة يحتل المركز 17 برصيد 8 نقاط بعد خوض 9 مباريات، حيث حقق فوزاً واحداً وتعادل في 5 لقاءات وتعرض لـ3 هزائم. وتضمنت آخر نتائج الفريق الخسارة أمام المقاولون العرب 1-2 خارج أرضه، والخسارة أمام إنبي 1-3 على أرضه، والتعادل الإيجابي 3-3 مع الأهلي خارج أرضه.\n\n## ماذا بعد؟\n\nيستعد فريق القناة لمواجهة قادمة مرتقبة ضد فريق مودرن سبورت يوم الأربعاء، 9 ديسمبر، يسعى خلالها لتحسين نتائجه والتقدم في جدول الترتيب.', '']] },
  // «www.winwin.com» بحروف لاتينية، وبطاقة الخبر تنسب اللاعب لمولودية الجزائر وهو لاعب الزمالك
  nb56eb8efbcbe41: { title: 'عمر جابر: الزمالك جاهز لمواجهة مولودية الجزائر وهدفنا التأهل', card: { team: { id: 80591, name: 'الزمالك' } }, rep: [['و«www.winwin.com»', 'و«وين وين»']] },
  // المصدر (أخبار 24): الإصابة في الرباط الجانبي الإنسي للركبة اليمنى أمام النصر تحت 21 عاماً؛ الخبر أغفل الإصابة نفسها
  n78174d77c4824f: { title: 'الاتحاد يعلن إصابة فرحة الشمراني في الرباط الجانبي للركبة', rep: [
    ['كشف فيه عن تفاصيل الإصابة التي تعرض لها لاعبه فرحة الشمراني، دون تقديم مزيد من الإيضاحات حول مدة غيابه المتوقعة عن الملاعب.', 'كشف فيه أن لاعبه فرحة الشمراني أُصيب في الرباط الجانبي الإنسي للركبة اليمنى خلال مواجهة فريق النصر تحت 21 عاماً، وأنه بدأ برنامجاً علاجياً وتأهيلياً، دون تحديد مدة غيابه.'],
    ['كشف نادي الاتحاد عن الحالة الصحية للاعبه الشاب فرحة الشمراني بعد تعرضه لإصابة مؤخراً.', 'أعلن نادي الاتحاد إصابة لاعبه الشاب فرحة الشمراني في الرباط الجانبي الإنسي للركبة اليمنى.']] },
  // المصدر (شبكة تواصل): 9 غيابات للزمالك أمام مولودية الجزائر في دوري أبطال أفريقيا بين إصابات وعدم جاهزية واستبعاد فني
  n1d21e10ddd25d3: { title: 'الزمالك يواجه مولودية الجزائر بـ9 غيابات في دوري أبطال أفريقيا', rep: [
    ['يواجه نادي الزمالك تحديات كبيرة في تشكيلته الأساسية قبل مباراته المرتقبة، وسط تساؤلات حول البدائل المتاحة.', 'يفتقد الزمالك 9 لاعبين بين مصابين وغير جاهزين ومستبعدين فنياً قبل مواجهة مولودية الجزائر في دوري أبطال أفريقيا.'],
    ['مما يضع الجهاز الفني في حيرة لاختيار البدلاء المناسبين.', 'إذ يغيب عدي الدباغ ومحمد حمد ومحمد السيد ومحمد إبراهيم للإصابة، ولم تكتمل جاهزية عمرو ناصر ومصطفى الزناري، واستبعد المدرب معتمد جمال سيف فاروق جعفر ويوسف وائل الفرنسي ومحمد صبحي لأسباب فنية.']] },
  // المصدر (كازا 24): الأهلي يستقبل الرجاء الأحد 20 ديسمبر على ملعب القاهرة الدولي؛ «radiomars.ma» بحروف لاتينية و«دجنبر» بدل ديسمبر؛ العنوان مبهم
  n113dd95dde88d5: { title: 'الأهلي يبلغ أحد لاعبيه بالرحيل ويستقبل الرجاء في القاهرة 20 ديسمبر', card: { source: 'إرم نيوز · راديو مارس' }, rep: [['radiomars.ma وكازا 24', 'راديو مارس وكازا 24'], ['يوم 20 دجنبر الجاري', 'يوم الأحد 20 ديسمبر على ملعب القاهرة الدولي']] },
  // المصدر (إرم نيوز): «خارج الحسابات تماماً.. الجيش الملكي يصدم نجم الأهلي المصري» وهو رضا سليم؛ الخبر لم يسمّه
  nc8cc1169d5359c: { title: 'الجيش الملكي يغلق باب عودة رضا سليم: «خارج الحسابات تماماً»', rep: [
    ['كشفت تقارير إعلامية عن خروج أحد لاعبي الأهلي من حسابات الجيش الملكي.', 'كشفت تقارير إعلامية عن خروج رضا سليم لاعب الأهلي من حسابات ناديه السابق الجيش الملكي.'],
    ['حول رغبته في ضم أحد نجوم الأهلي المصري، مؤكدة أن اللاعب', 'حول عودة رضا سليم نجم الأهلي المصري إلى ناديه السابق، مؤكدة أن اللاعب']] },
  // ── فحص ساعي 2026-12-03 17:20 مكة ──
  // المصدر: «أرسنال يقترب من تجديد عقدي رايس وتيمبر... راتب أفضل»؛ «آرثر واغنر» اسم مختلق (مدرب أرسنال ليس كذلك)، و«اتفاق مبدئي» و«قائديه» غير واردة؛ أرقام موسم رايس ناقصة (450 دقيقة)؛ نص مبتور في الخاتمة
  n5c7bb88c49a88b: { title: 'أرسنال يقترب من تجديد عقدي ديكلان رايس ويوريان تيمبر براتب أفضل', rep: [
    ['تجديد عقود قائديه اللاعب ديكلان رايس ويوريان تيمبر، حيث يبدو أن الاتفاق المبدئي قيد التوقيع.', 'تجديد عقدي ديكلان رايس ويوريان تيمبر مع راتب أفضل للاعبين.'],
    [' وذكرت المصادر أن الاتفاق جاء في مرحلة مبدئية، حيث يسعى الجهاز الفني والإداري للضمان بقوة قيادات الفريق خلف المدير آرثر واغنر.', ''],
    ['في سياق ذلك، يبدو أن رايس في مستوى رفيع، حيث بلغ من العمر 27 عاماً، وقد سجل هدفاً واحداً دون صناعة خلال 450 دقيقة لعب، وحصل على تقييم بلغ 7.75 في هذا الموسم. هذا النجاح ينعكس على ترتيب فريقه الذي يتصدر', 'يتصدر أرسنال'],
    ['جمع خلالها 9 انتصارات و2 تعادلات وخسارة واحدة. سجلت أرسنال نتائج قوية في الفترة الأخيرة، حيث تعادلت على أرضها مع مانشستر سيتي 2-2، ثم تعادلت خارج أرضها مع نيوكاسل 2-2، قبل أن يحقق فوزاً صعباً على هال سيتي على أرضه بنتيجة 1-0.', 'بعدما فاز في 9 مباريات وتعادل في مباراتين وخسر مرة واحدة. ومن نتائجه الأخيرة التعادل مع مانشستر سيتي 2-2 ومع نيوكاسل 2-2، والفوز على هال سيتي 1-0.'],
    ['تتطلع الأجواء الآن إلى مواجهة', 'ويستعد أرسنال لمواجهة'],
    ['يوم الأحد، 6 ديسمبر، حيث قد يرى هذا التعاقد الجديد قوة', 'يوم الأحد 6 ديسمبر.']
  ] },
  // ── فحص ساعي 2026-12-03 16:00 مكة ──
  // المصدر (365Scores): الحارس حمزة علاء استُبعد من السفر إلى توجو بسبب نزلة برد حادة، والمباراة لم تُلعب بعد وهي في الكونفدرالية؛ «يتصدر المركز الثالث» متناقضة؛ وسم المصري من «الدوري المصري» ووسم دوري أبطال أفريقيا خاطئ
  // المصدر (شبكة تواصل): لا انتقال ولا «اتفاق مبدئي»؛ الخبر عن تعافي رودريغو من إصابة الرباط الصليبي وإشادة مورينيو، و«صفقة شتوية» مجازٌ لعودته المتوقعة مطلع 2027
  n56af74984573cc: { title: 'رودريغو يقترب من العودة لريال مدريد ومورينيو يشيد بتحوله (ماركا)', card: { label: 'إصابات' }, rep: [['تتداول وسائل الإعلام أخباراً بشأن لاعب من ريال مدريد قد يصبح صفقة الشتاء لمورينيو، في وقت تشهد فيه صفوف الملكي تقلبات جوهرية.', 'رودريغو يتعافى من إصابة الرباط الصليبي ومورينيو يشيد بتحوله، وعودته المتوقعة مطلع 2027 قد تكون بمثابة «صفقة شتوية» لريال مدريد.'], ['بحسب شبكة تواصل الإخبارية، يجهز لاعب من ريال مدريد ليكون "صفقة الشتاء" لمورينيو، حيث تشير التقارير إلى وجود اتفاق مبدئي في هذا الصدد.', 'نقلت شبكة تواصل الإخبارية عن صحيفة ماركا تطوراً ملموساً في تعافي رودريغو من قطع الرباط الصليبي الأمامي وتمزق الغضروف في ركبته اليمنى، وأشاد المدرب جوزيه مورينيو بجديته وتغيّر عقليته، وسط توقعات بعودته مطلع 2027 لتكون عودته بمثابة «صفقة شتوية» للفريق.'], ['تلتها الفوز على سيلتا فيغو 2-1، وفوزاً خارج أرضه على فالنسيا', 'وسبقها الفوز على سيلتا فيغو 2-1، والفوز خارج أرضه على فالنسيا'], ['يوم الأحد 6 ديسمبر، لسداد الدين في البطولة.', 'يوم الأحد 6 ديسمبر في الدوري الإسباني.']] },
  // ── تقارير: عنوان «المضيف X-Y الضيف: الحدث الأبرز» (أقوى للبحث) + تصحيح الوقائع ──
  m5749761: { title: 'كالياري 0-1 ميلان: هدف رابيو يحسم المواجهة في الدوري الإيطالي' },
  m5749765: { title: 'ليتشي 1-2 أتالانتا: إلماس وكرستوفيتش يقودان أتالانتا للفوز', rep: [['تغلب فريق أتالانتا على ضيفه ليتشي', 'تغلب أتالانتا على مضيفه ليتشي']] },
  m5868145: { title: 'إسبانيول 0-0 خيتافي: تعادل سلبي رغم سيطرة إسبانيول', rep: [['ملعب RCDE Stadium في مدينة Cornella de Llobregat', 'ملعب إسبانيول في مدينة كورنيا دي يوبريغات'], ['التسديدات المتوقعة', 'الأهداف المتوقعة']] },
  m5868149: { title: 'ريال سوسيداد 2-4 إشبيلية: إشبيلية يخطف فوزاً مثيراً في أنويتا', rep: [['سجل فريق إشبيلية أهدافاً متأخرة في الوقت بدل الضائع لينتزع الفوز من على أرضية فريق ريال سوسيداد', 'انتزع إشبيلية الفوز من ملعب ريال سوسيداد'], ['روبن فاغاريس', 'روبن فارغاس']] },
  m5795534: { title: 'سندرلاند 0-2 توتنهام: ثنائية ماديسون تمنح توتنهام الفوز', rep: [['حقق فريق توتنهام هدفاً واضحاً في الدوري الإنجليزي الممتاز، بفوزه', 'فاز توتنهام في الدوري الإنجليزي الممتاز']] },
  // «ثلاثية» خطأ، و«الديوك» لقب توتنهام لا بورنموث، والملعب كرافن كوتيج
  m5795529: { title: 'فولهام 1-2 بورنموث: كلايفرت يمنح بورنموث الفوز في كرافن كوتيج', rep: [['حيث عاد "الديوك" للفوز في الجولة 12', 'ضمن الجولة 12'], ['بعد مباراة انتهت بالتعادل في الشوط الأول', 'بعد شوط أول انتهى بالتعادل 1-1'], ['كراون كوتيج', 'كرافن كوتيج']] },
  m5795527: { title: 'كريستال بالاس 2-3 هال سيتي: هال سيتي يصمد أمام عودة بالاس المتأخرة', rep: [['بفوز مفاجئ لصالح هال سيتي بهدفين مقابل', 'بفوز مفاجئ لصالح هال سيتي بثلاثة أهداف مقابل هدفين']] },
  // ── معاينات: «المضيف ضد الضيف: موعد المباراة…» + تصحيح الوقائع (2 ديسمبر 2026 يوم أربعاء) ──
  m5795540p: { title: 'هال سيتي ضد نوتينغهام فورست: موعد المباراة ومعاينة الجولة 13 من الدوري الإنجليزي', rep: [['مانشستر سيتي', 'هال سيتي']] },   // كانت تذكر مانشستر سيتي خطأً
  m5795542p: { title: 'مانشستر سيتي ضد ليدز يونايتد: موعد المباراة ومعاينة الجولة 13 من الدوري الإنجليزي', rep: [['يوم الأحد الموافق 2 ديسمبر 2026', 'يوم الأربعاء 2 ديسمبر 2026']] },
  m5795538p: { title: 'تشيلسي ضد كريستال بالاس: موعد المباراة ومعاينة الجولة 13 من الدوري الإنجليزي', rep: [['يوم الأحد، الموافق 2026-12-02', 'يوم الأربعاء 2 ديسمبر 2026']] },
  m5795541p: { title: 'ليفربول ضد سندرلاند: موعد المباراة ومعاينة الجولة 13 من الدوري الإنجليزي', rep: [['في تمام الساعة الثانية والثلاثين دقيقة من منتصف الليل، بتوقيت الإمارات العربية المتحدة', 'في تمام الساعة 23:30 بتوقيت الإمارات العربية المتحدة']] },
  m5868239p: { title: 'ريال سوسيداد ضد ريال مدريد: موعد المباراة ومعاينة الدوري الإسباني', rep: [['ضمن جدول مباريات الجولة رقم 23 من الدوري الإسباني', 'ضمن جدول مباريات الدوري الإسباني']] },
  // ── أخبار صحفية (مراجعة 3 ديسمبر 2026): عناوين أقوى للبحث + تصحيح الوقائع حسب المصادر وبيانات تيفو ──
  // مباراة برشلونة وأتلتيكو لُعبت الأربعاء 2 ديسمبر (فاز برشلونة 2-1)، ومباراته التالية ضد سيلتا فيغو السبت 5 ديسمبر
  nfe031b51a9122e: { title: 'جول كوندي يقلق برشلونة بإصابة أمام أتلتيكو مدريد', rep: [['قبل المواجهة المرتقبة بين برشلونة ضد أتلتيكو مدريد يوم الخميس، 3 ديسمبر.', 'قبل مواجهة برشلونة المقبلة ضد سيلتا فيغو يوم السبت، 5 ديسمبر.']] },
  // 4-4 تعادل لا فوز؛ مباراة يونايتد التالية ضد كوفنتري سيتي السبت 5 ديسمبر
  n364f6b3236fdde: { title: 'مانشستر يونايتد يستهدف مهاجماً من منتخب إسبانيا لتعويض سيسكو', rep: [['بحسب شبكة التواصل الإخبارية', 'بحسب شبكة تواصل الإخبارية'], ['ليعويض غياب سيسكو', 'ليعوّض غياب سيسكو'], ['ورغم الفوز بنتيجة 4-4 أمام أستون فيلا، إلا أن النادي تعرض', 'وبعد التعادل 4-4 مع أستون فيلا، تعرض النادي'], ['تتجه الأنظار الآن إلى مواجهة نيوكاسل أمام مانشستر يونايتد يوم الخميس، 3 ديسمبر، حيث يأمل الفريق في تحسين الوضع قبل نهاية الجولة.', 'تتجه الأنظار الآن إلى مواجهة مانشستر يونايتد المقبلة ضد كوفنتري سيتي يوم السبت، 5 ديسمبر، حيث يأمل الفريق في تحسين وضعه.']] },
  // ليست مباراة كلاسيكو؛ فليك وصف التغيير بالاحترازي (إي إس بي إن)؛ أرقام الموسم من إي إس بي إن؛ الفوز على فياريال هذا الموسم
  neabbb4732f6b0c: { title: 'لامين يامال يخرج أمام أتلتيكو مدريد وفليك: تغيير احترازي', rep: [['في مواجهة العدو التقليدي', 'في مواجهة أتلتيكو مدريد'], ['و"ESPN"', 'و"إي إس بي إن"'], ['إصابة عضلية مشبوهة', 'إصابة عضلية محتملة'], ['بينما أكدت صحيفة "موندو ديبتورتيو" أن الإصابة تخص العضلة الأليفية (الإسكياو)، مما اضطره لطلب تغييره من قبل المدرب.', 'بينما ذكرت صحيفة "موندو ديبورتيفو" أن المخاوف تعلقت بالعضلة الخلفية للفخذ، مما اضطره لطلب تغييره، قبل أن يؤكد المدرب هانزي فليك أن التغيير كان احترازياً.'], ['هذا الموسم، سجل اللاعب 3 أهداف وصنع 4 تمريرات حاسمة في 360 دقيقة لعب، محققاً تقييماً عالياً بلغ 8.73.', 'وبحسب إي إس بي إن، سجل هذا الموسم 15 هدفاً وصنع 15 تمريرة حاسمة في 19 مباراة بكل المسابقات.'], ['وتعادله في الموسم الماضي مع فياريال بنتيجة 3-2', 'وفوزه على فياريال بنتيجة 3-2'], ['ومع ذلك، فإن خسارة يامال يضع علامة استفهام كبيرة على مواجهة الذهاب القادمة ضد أتلتيكو مدريد المقررة يوم الخميس، 3 ديسمبر.', 'وتبقى حالة يامال محل متابعة قبل مواجهة سيلتا فيغو المقررة يوم السبت، 5 ديسمبر.']] },
  // هاري كين إنجليزي؛ أرقام موسم ناقصة (360 دقيقة) تخالف سجله؛ نص مبتور «من»
  n9a5aa1ab486642: { title: 'بايرن ميونخ يستهدف موهبة من إنتر ميلان لتعويض غياب هاري كين', rep: [['تسعى نادي بايرن', 'يسعى نادي بايرن'], ['نجمه الهولندي هاري كين', 'نجمه الإنجليزي هاري كين'], ['، وقد سجل 4 أهداف وصنع 3 تمريرات حاسمة في 360 دقيقة لعب فقط هذا الموسم، بمعدل تقييم بلغ 8.47. ورغم ذلك، يبحث الفريق عن بديل.', '، ويبحث فريقه عن بديل له خلال غيابه.'], ['القادم.\n\nمن\n\n', 'القادم.\n\n']] },
  's55-7943-2026-12-03': { title: 'ساسولو بلا فوز في 9 مباريات ويهدد رقماً سلبياً من موسم 1929-1930', rep: [['## ساسولو يهدد رقماً تاريخياً من عهد التأسيس', '## ساسولو يهدد رقماً سلبياً من موسم 1929-1930'], ['تفاصيل الوضع تظهر أن النجومية الحالية للفريق قد توقفت تماماً، حيث لم يتمكن', 'تظهر الأرقام أن الفريق لم يتمكن']] },
  n9fdadc48beb513: { title: 'باريس يراقب نجماً من منتخب المغرب في الميركاتو الشتوي (وين وين)', rep: [['ذكر موقع winwin.com', 'ذكر موقع وين وين']] },
  // إي إس بي إن: كدمة في الجمجمة خلال الفوز 6-1 على هيرتا برلين في كأس ألمانيا
  nba1a1172e95c31: { title: 'يوناس أوربيغ حارس بايرن يتعرض لكدمة في الجمجمة أمام هيرتا برلين', rep: [['بحسب شبكة التواصل الإخبارية', 'بحسب شبكة تواصل الإخبارية'], ['أوربيغ بالجمجمة', 'أوربيغ بكدمة في الجمجمة'], ['صحيفة "إس بي إس إن" الإنجليزية التي ذكرت', 'شبكة "إي إس بي إن" التي ذكرت'], ['تورم في الجمجمة', 'كدمة في الجمجمة تعرض لها خلال فوز فريقه 6-1 على هيرتا برلين في كأس ألمانيا'], ['وقد جمع هزائم صفرية في الموسم الحالي', 'ولم يتعرض لأي خسارة في الدوري هذا الموسم'], ['وتعادلاً سلبياً مع هامبورغ', 'وتعادلاً مع هامبورغ']] },
  // «الضفادع» ليس لقب بايرن ميونخ
  nba22c15b11a78a: { title: 'إسماعيل صيباري يحضر حفل جوائز كاف 2026 على عكازين بسبب الإصابة', rep: [['بفضل تقييم بلغ', 'وبتقييم بلغ'], ['ويرى فريقه بايرن ميونخ في المركز الثاني', 'ويحتل فريقه بايرن ميونخ المركز الثاني'], ['وتستعد "الضفادع" لمواجهة', 'ويستعد بايرن ميونخ لمواجهة']] },
  n16558bf5766aae: { title: 'نيكو باز: أرسنال يسرّع مساعي ضمه من كومو وسط منافسة مانشستر يونايتد', rep: [['الترتيج', 'الترتيب'], ['بينما يضيف كومو مواجهة مونزا', 'بينما يخوض كومو مواجهة مونزا']] },
  n2cbc2d7741dfd2: { title: 'نيمار يكشف سبب غيابه عن سانتوس ويرد على لويس إنريكي', rep: [['بحسب ما نشرته شبكة التواصل الإخبارية ووكالة العربية', 'بحسب ما نشرته شبكة تواصل الإخبارية وقناة العربية'], ['تستعد سانتوس', 'يستعد سانتوس']] },
  // ── مراجعة 3 ديسمبر 2026 (الجولة الثانية): أخبار صحفية وقصص أرقام — مقارنة بعناوين المصادر وبيانات تيفو ──
  // عنوان المصدر فقط (إرم نيوز): حذف التحليل والتبعات المخترعة
  n0b0836b4e11246: { title: 'منتخب السنغال: 5 ضربات موجعة في حفل جوائز الكاف و«انتقام مغربي» (إرم نيوز)', rep: [[' مواجهة رمزية بين المنتخب المغربي والسنغالي، حيث تعرض الأخير لعدد من الضربات الموجعة', ' ما وصفه المصدر بانتقام مغربي من منتخب السنغال عبر عدد من الضربات الموجعة'], ['، مما يعكس التوترات أو الصراعات القائمة بين المنتخبات في القارة السمراء.', '.'], ['يترتب على هذا الحدث تبعات سياسية ورياضية قد تمتد لتشمل المباريات القادمة، حيث ينتظر الجمهور ردود فعل منتخب السنغال تجاه هذا التصريح الذي وصفه المصدر بالانتقام.', 'لم يذكر المصدر تفاصيل إضافية في عنوانه، ويمكن الاطلاع على تقريره الكامل عبر رابط المصدر.']] },
  // السلسلة سلسلة عدم خسارة خارج الأرض لا سلسلة انتصارات (تعادل مع هامبورغ وكولن مؤخراً)؛ حذف حشو «القرن العشرين»
  's54-9823-2026-12-03': { title: 'بايرن ميونخ يقترب من رقم قياسي تاريخي بلا خسارة خارج أرضه', rep: [['محققاً إنجازات تاريخية تضع الفريق ضمن قائمة الأندية الأبرز في القرن العشرين والحادي والعشرين', 'ويقترب من رقم قياسي تاريخي في المباريات خارج أرضه'], ['يواصل بايرن ميونخ سلسلة من الانتصارات التي تجاوزت الثلاثين مباراة خارج أرضه دون أي خسارة', 'يواصل بايرن ميونخ سلسلة تجاوزت الثلاثين مباراة خارج أرضه دون أي خسارة'], ['وهو رقم يضعف مع الرقم القياسي التاريخي البالغ 53 مباراة في تاريخ النادي', 'بينما يبلغ الرقم القياسي التاريخي في هذا الجانب 53 مباراة']] },
  // «بطولات» موقع مصري لا صحيفة تركية؛ المفاوضات فشلت حسب المصدرين لا «مستمرة»
  na290974ad4ab67: { title: 'محمد صلاح يرفض عرض بشكتاش: كواليس فشل الصفقة (بطولات واليوم السابع)', rep: [['بحسب تقرير نشرته صحيفة "بطولات" التركية', 'بحسب تقرير نشره موقع "بطولات"'], [' وتؤكد هذه المصادر أن المفاوضات لا تزال في طور التشخيص، حيث يرى الطرفان صعوبة في إتمام الصفقة في الوقت الراهن.', ''], ['تظل المفاوضات في مرحلة مستمرة، حيث يركز النقاش على التوصل إلى اتفاق يلبي رغبات الطرفين، مع استمرار الأنباء في التردد حول مستقبل اللاعب', 'يبقى مستقبل محمد صلاح محل متابعة في ظل تعدد الروايات حول أسباب فشل الصفقة.']] },
  // دويه اسمه ديزيري؛ أرقام كفاراتسخيليا من سجله (هدف وصناعة في 377 دقيقة)؛ ترتيب آخر النتائج
  n6eb00843a3bf76: { title: 'باريس سان جيرمان يدرس ضم أديمي والخنوس لتعويض كفاراتسخيليا ودويه', rep: [['غيلسون دويه', 'ديزيري دويه'], ['كما ذكرت شبكة التواصل الإخبارية', 'كما ذكرت شبكة تواصل الإخبارية'], ['أن خفيتشا كفاراتسخيليا لم يسجل هذا الموسم ولم يقدم صناعة أهداف، حيث شارك مشاركة محدودة لم تتجاوز 83 دقيقة، بمعدل تقييم 6.85. ورغم ذلك، يتصدر', 'أن خفيتشا كفاراتسخيليا سجل هدفاً وصنع آخر في 377 دقيقة هذا الموسم، بمعدل تقييم 7.19. ويتصدر'], ['شهدت الفترة الأخيرة فوزاً بثلاثية على نيس، ثم فوزاً بضربة هدف وحيدة أمام تروا، قبل أن يحقق فوزاً بثنائية على لوريان.', 'وجاءت آخر نتائجه في الدوري: الفوز على لوريان 2-0، وعلى نيس 3-2، وعلى تروا 1-0.']] },
  // برشلونة وأتلتيكو ليست «ديربي كلاسيكو»؛ لا مباراة بينهما يوم الخميس 3 ديسمبر في بيانات تيفو (مباراة برشلونة التالية ضد سيلتا فيغو)
  nba471bb5835560: { title: 'برشلونة وأتلتيكو مدريد: قائمة الغيابات قبل قمة الدوري الإسباني', rep: [['مواجهة مصيرية بين صدارة الدوري الإسباني', 'مواجهة مصيرية بين متصدر الدوري الإسباني ووصيفه'], ['قبل المواجهة المقررة يوم الخميس.', 'قبل مواجهتهما.'], ['قبل مواجهة "الديربي" الكلاسيكي.', 'قبل مواجهة برشلونة وأتلتيكو مدريد.'], ['بحسب موقع 365Scores وشبكات التواصل الإخبارية، تسعى فرق برشلونة', 'بحسب موقع 365 سكورز وشبكة تواصل الإخبارية، يسعى فريقا برشلونة'], ['حقق خلالها 13 فوزاً و0 تعادلات و1 خسارة', 'حقق خلالها 13 فوزاً وخسارة واحدة'], ['سجلت برشلونة انتصارات كبيرة', 'سجل برشلونة انتصارات كبيرة'], ['المباراة المقررة يوم الخميس 3 ديسمبر ستكون', 'مواجهة الفريقين ستكون']] },
  // صياغة مبتورة لأرقام اللاعب؛ حروف لاتينية
  nd01c64d0660b8c: { title: 'إينيغو مارتينيز: النصر يكشف تشخيص إصابة مدافعه الإسباني', rep: [['حيث ذكر موقع Goal.com وجود', 'حيث ذكر موقع غول وجود'], ['بموسم لم يسجل فيه وتمريرة حاسمة واحدة خلال 990 دقيقة لعب', 'بموسم لم يسجل فيه أي هدف خلال 990 دقيقة لعب']] },
  // «بيسيو» هو المطلوب من أياكس لا المراقب؛ إعارة لا استعارة؛ أتلتيكو لُعبت (2-1) والمباراة التالية ضد سيلتا فيغو السبت 5 ديسمبر
  nb1470f5d632bbb: { title: 'برشلونة يدرس إعارة بيسيو في يناير وسط اهتمام أياكس ورينجرز', rep: [['دراسة خطة لاستعارة أحد لاعبيه', 'دراسة خطة لإعارة أحد لاعبيه'], ['بحسب شبكة التواصل الإخبارية', 'بحسب شبكة تواصل الإخبارية'], ['أن "بيسيو" (Bisiwu) يراقب الوضع من جانب أياكس دون تقديم عرض، بينما يستمع برشلونة للخيارات المطروحة.', 'أن أياكس يستطلع إمكانية ضم بيسيو دون تقديم عرض رسمي، بينما يستمع برشلونة للخيارات المطروحة.'], ['حقق خلالها 13 فوزاً و0 تعادلات و1 خسارة', 'حقق خلالها 13 فوزاً وخسارة واحدة'], ['وستكون المباراة القادمة أمام أتلتيكو مدريد يوم الخميس 3 ديسمبر.', 'وستكون المباراة القادمة أمام سيلتا فيغو يوم السبت 5 ديسمبر.'], ['خاصة قبل مواجهة أتلتيكو مدريد في الجولة القادمة.', 'خاصة قبل مواجهة سيلتا فيغو في الجولة القادمة.']] },
  // إلتشي خسر مبارياته الثلاث الأخيرة على أرضه: حذف ادعاء «الابتعاد عن الخسارة» وحشو «الموسم الماضي»
  's87-10268-2026-12-02': { title: 'إلتشي بلا خسارة في 5 مباريات خارج أرضه ويطارد رقماً من 1929', rep: [['يواصل فريق إلتشي تحقيق نتائج إيجابية ملفتة للنظر في الدوري الإسباني، حيث يظهر في المباريات خارج أرضه', 'يواصل فريق إلتشي الظهور في المباريات خارج أرضه'], [' هذا النهج القوي جعل الفريق يبعد نفسه عن نتائج الخسارة المتكررة التي كانت تلاحقه في الموسم الماضي، مما يعكس تطوراً إيجابياً في أداء الفريق.', ''], ['هذا الإنجاز يعد الأطول في تاريخ النادي منذ عام 1929، وهو رقم قياسي تاريخي عريق يسعى الفريق لكسره أو على الأقل تحقيقه', 'وتهدد هذه السلسلة رقماً قياسياً يعود إلى عام 1929 يسعى الفريق لمعادلته أو كسره']] },
  // «المصري» نادٍ لا المنتخب؛ ترتيب آخر النتائج (الجونة 1-2 الأحدث)؛ «المجلس الأعلى للرعاية الرياضية» غير وارد في المصدر
  n017570d3d00dd8: { title: 'الزمالك وبيسيرو: ميدو يكشف خلاف المقابل المالي بين الاتفاق الشخصي وعرض المجلس', rep: [['حيث يتفق المدرب ميدو مع مستشاره بيسيرو على مبلغ 60 ألف دولار مقابل التدريب.', 'حيث تحدث ميدو عن اتفاق شخصي مع بيسيرو على 60 ألف دولار.'], ['أن المدرب "ميدو" اتفق مع "بيسيرو" على مبلغ 60 ألف دولار لتدريب نادي الزمالك، إلا أن المجلس الأعلى للرعاية الرياضية أرسل', 'أن "ميدو" تحدث عن اتفاق مع "بيسيرو" على مبلغ 60 ألف دولار لتدريب الزمالك، إلا أن المجلس أرسل'], ['جمع خلالها 7 انتصارات و1 تعادل و1 خسارة', 'جمع خلالها 7 انتصارات وتعادلاً وخسارة'], ['سجل الفريق الأبيض آخر نتائجه بفوزه على بترول أسيوط بهدف نظيف، ثم فوزًا ثقيلاً على المقاولون العرب بنتيجة 2-1، وتغلب على الجونة في مباراة سابقة. وستكون المباراة القادمة أمام المنتخب المصري يوم الأربعاء 9 ديسمبر.', 'وفي آخر مبارياته بالدوري فاز الفريق الأبيض على الجونة 2-1 خارج أرضه، وقبلها على المقاولون العرب 2-1، وعلى بترول أسيوط 1-0. وتأتي مباراته المقبلة في الدوري أمام المصري يوم الأربعاء 9 ديسمبر.']] },
  // كومان المقصود في عنوان المصدر زميله كينغسلي كومان لا «المدرب رودي كومان» (مدرب النصر أنجي بوستيكوغلو)؛ النتائج مقلوبة: خسر أمام الأهلي 1-3 وفاز على الخلود 5-3
  n25d46c058b9399: { title: 'كريستيانو رونالدو وشائعات اعتناقه الإسلام بعد كومان: لا تأكيد رسمي', rep: [['، في ظل ترشيح رودي كومان لتولي تدريب النصر.', '.'], ['سيعلن إسلامه بعد انضمام المدرب رودي كومان للنصر،', 'سيعلن إسلامه بعد زميله في النصر كينغسلي كومان،'], ['ذكرت مصادر مثل Kooora وشبكة التواصل الإخبارية وـ annahar.com هذه الشائعات', 'وتناقلت مواقع مثل كووورة وشبكة تواصل الإخبارية والنهار هذه الشائعات'], ['ورغم فوز النصر الأخير على الحزم بنتيجة 1-0، إلا أن التعادل السلبي مع الأهلي وانهزامه أمام الخلود بنتيجة 3-5 أثارا قلقاً لدى الجماهير.', 'وجاءت آخر نتائجه في الدوري: فوز على الحزم 1-0، وخسارة أمام الأهلي 1-3، وفوز على الخلود 5-3.'], ['يبقى الأمر رهاناً على ما ستؤول إليه الأحداث بعد انضمام كومان للنادي، حيث تنتظر الجماهير المزيد من التوضيحات حول هذه الشائعات الغامضة.', 'ولا يوجد أي تأكيد رسمي لهذه الشائعات حتى الآن.']] },
  // ── مراجعة 3 ديسمبر 2026 (الجولة الثالثة): مقارنة ببيانات تيفو (الترتيب وآخر النتائج) وعناوين المصادر ──
  // 4-4 تعادل لا «بهدف لكل منهما»؛ 0-4 أمام ليفربول ليست ثلاثية؛ يونايتد في المركز 19 لا متذيلاً؛ صياغة مبتورة؛ حروف لاتينية
  n54ba2594374fd0: { title: 'بوتشيتينو يطالب إدارة مانشستر يونايتد بالإنفاق في سوق الانتقالات', rep: [['تتجه الانظار إلى مانشستر يونايتد التي يعيش فريقها', 'تتجه الأنظار إلى مانشستر يونايتد الذي يعيش'], ['حيث يتصدر الفريق القاع في الدوري الإنجليزي', 'حيث يحتل الفريق المركز التاسع عشر في الدوري الإنجليزي'], ['عبر موقع Vietnam.vn', 'عبر موقع فيتنامي'], ['حيث سجل فريقه 1 فوزاً و5 تعادلات و6 خسائر', 'محققاً فوزاً واحداً و5 تعادلات و6 خسائر'], ['وتشير الأرقام إلى تراجعاً ملحوظاً في الأداء، حيث تعادلت مع أستون فيلا بهدف لكل منهما (4-4)، ثم خسر من ليفربول بثلاثية نظيفة (0-4)، وفشل في الفوز على برينتفورد (0-4).', 'وتشير الأرقام إلى تراجع ملحوظ في الأداء، إذ تعادل مع أستون فيلا 4-4، ثم خسر أمام ليفربول 0-4، وخسر على أرضه أمام برينتفورد 0-4.'], ['محاولاً منهجاً طريقه للخروج من القاع', 'سعياً للابتعاد عن مراكز الهبوط']] },
  // اسم موقع صيني بحروف صينية داخل النص
  n4b622bb0490208: { title: 'الشباب يستضيف الاتفاق في دوري روشن: سلسلة انتصارات أمام عقدة تاريخية', rep: [['بحسب ما نشرته "懂球帝"', 'بحسب ما نشره موقع "دونغ تشيو دي" الصيني']] },
  // فوز شبيبة الأبيار (الثامن) على أولمبي الشلف (الثالث عشر) ليس «مفاجأة»
  'dalgeria-2026-12-03': { title: 'الدوري الجزائري: شبيبة الأبيار تهزم أولمبي الشلف 2-0', rep: [['وفي مفاجأة لافتة، نجحت شبيبة الأبيار', 'وفي مباراة أخرى، نجحت شبيبة الأبيار']] },
  nd0aa83d38e4157: { title: 'الزمالك: نجم يتحرك للرحيل بسبب أزمة تجديد عقده (شبكة تواصل)', rep: [['تغلب على بترول أسيوط بنتيجة 0-1', 'تغلب على بترول أسيوط بنتيجة 1-0']] },
  // نفط ميسان (19) والشرطة (5) ليست «قمة»
  'diraq-2026-12-03': { title: 'الدوري العراقي: الزوراء يهزم الكرخ ودهوك يكتسح ديالي 4-1', rep: [['في حين انتهت قمة نفط ميسان والشرطة', 'في حين انتهت مواجهة نفط ميسان والشرطة']] },
  n8977b847f3f734: { title: 'النصر يتحرك لتجديد عقود ثلاثة من نجومه المحليين (شبكة تواصل)', rep: [['وخسر أمام الأهلي 3-1', 'وخسر أمام الأهلي 1-3']] },
  // النتائج بصيغة الفائز أولاً كما في المراجعات السابقة (فاز خارج أرضه على أسيوط 1-0 والجونة 2-1)
  n8c97e25ede305b: { title: 'الزمالك يتحرك لتجديد عقود رباعي منتخب الناشئين بعد كأس العالم', rep: [['فاز على بترول أسيوط 0-1', 'فاز على بترول أسيوط 1-0'], ['وأخيراً على الجونة 1-2', 'وأخيراً على الجونة 2-1 خارج أرضه']] },
  's536-101918-2026-12-02': { title: 'النصر يسجل في 99 مباراة متتالية ويقترب من رقم قياسي تاريخي' },
  's53-9746-2026-12-02': { title: 'لو هافر بلا فوز في 12 مباراة و8 هزائم متتالية: الأسوأ منذ 1933-1934' },
  's55-7943-2026-12-02': { title: 'ساسولو بلا فوز في 9 مباريات: أطول سلسلة سلبية منذ موسم 1929-1930', rep: [['أطول سلسلة تمر بها ساسولو', 'أطول سلسلة يمر بها ساسولو']] },
  // ── مراجعة 3 ديسمبر 2026 (الجولة الرابعة) ──
  // «رسمياً» غير وارد: المصدر نبأ من شبكة تواصل ولا إعلان من النادي؛ النتائج مقلوبة (الفائز أولاً، الأحدث أولاً)
  ne296a9f8fa4ba3: { title: 'الزمالك وتعاقدات مع رباعي من منتخب مصر: نبأ دون إعلان رسمي (شبكة تواصل)', rep: [['أعلن نادي الزمالك رسمياً عن إبرام صفقات قوية لتدعيم تشكيلته بضم أربعة لاعبين من منتخب مصر.', 'نقلت شبكة تواصل الإخبارية نبأً عن تعاقد الزمالك مع أربعة لاعبين من منتخب مصر، دون إعلان رسمي من النادي حتى الآن.'], ['## صفقات من العيار الثقيل', '## تفاصيل الخبر'], ['أن نادي الزمالك قد أتم تعاقده رسمياً مع رباعي من لاعبي منتخب مصر، في خطوة تهدف لتعزيز صفوف الفريق خلال الفترة المقبلة.', 'أن نادي الزمالك تعاقد مع رباعي من لاعبي منتخب مصر، ولم يصدر عن النادي إعلان رسمي بذلك حتى الآن.'], ['حيث تغلب على بترول أسيوط بنتيجة 0-1، وفاز على المقاولون العرب 2-1، كما انتصر على الجونة بنتيجة 1-2.', 'إذ فاز في آخر مبارياته على الجونة 2-1 خارج أرضه، وقبلها على المقاولون العرب 2-1، وعلى بترول أسيوط 1-0.'], ['تأتي هذه التدعيمات في توقيت', 'يأتي هذا النبأ في توقيت']] },
  n97f3964f2a9480: { title: 'الجزيرة ضد العين: موعد القمة الخميس 3 ديسمبر في دوري أدنوك للمحترفين' },
  // ── مراجعة 3 ديسمبر 2026 (الجولة الخامسة) ──
  n8b248e50f92722: { title: 'أنيس حاج موسى بين نيوكاسل وباريس سان جيرمان في الميركاتو الشتوي (شبكة تواصل وإرم نيوز)', rep: [['بحسب شبكة التواصل الإخبارية', 'بحسب شبكة تواصل الإخبارية']] },
  ne45b7c361a249c: { title: 'فرينكي دي يونغ يغيب عن برشلونة بسبب الإصابة قبل مواجهة أتلتيكو مدريد' },
  // «سوسييداد» ← ريال سوسيداد (توحيد الاسم)
  nba15975c599058: { title: 'إبراهيما كوناتي يغيب عن ريال مدريد أمام ريال سوسيداد بسبب الإصابة (beIN SPORTS)', rep: [['مباراة سوسييداد', 'مباراة ريال سوسيداد']] },
  // اسم لاتيني داخل النص، و«نوسا ولايبزج» توحي بأن لايبزج لاعب
  'r54-2026-12-01': { title: 'فولكروغ يتصدر هدافي الدوري الألماني بـ11 هدفاً وكين الأكثر صناعة', rep: [['متقدماً على أنطونيو نوسا ولايبزج وMarco Grüll من فيردر بريمن', 'متقدماً على أنطونيو نوسا (لايبزج) وماركو غرول (فيردر بريمن)'], ['يتصدر نيكلاس فولكروغ قائمة هدافي الدوري الألماني بأسلوب مذهل', 'يتصدر نيكلاس فولكروغ قائمة هدافي الدوري الألماني']] },
  n6d746f440db967: { title: 'باريس سان جيرمان يتحرك في الميركاتو لتعويض المصابين (شبكة تواصل)' },
  // «رقم قياسي» مخترع، وإيفانيلسون ليس في صدارة الهدافين، وإيزاك ثانٍ لا «متصدر المجموعة الثانية»
  'r47-2026-12-01': { title: 'هالاند يتصدر هدافي الدوري الإنجليزي بـ10 أهداف وإيزاك ثانياً', rep: [['يتصدر الدوري الإنجليزي الممتاز مسيرة الهدافين ببراعة، حيث يتفوق', 'في سباق هدافي الدوري الإنجليزي الممتاز، يتفوق'], ['، محققاً رقماً قياسياً في بداية الموسم', ''], ['بينما يتصدر ألكسندر إيزاك من ليفربول صدارة المجموعة الثانية بـ 7 أهداف في 11 مباراة', 'بينما يحل ألكسندر إيزاك (ليفربول) ثانياً بـ 7 أهداف في 11 مباراة'], ['يشارك نجم بورنموث إيفانيلسون في صدارة التهديفية والصناعة التهديفية مع 6 أهداف و5 تمريرات حاسمة', 'يجمع نجم بورنموث إيفانيلسون بين التسجيل والصناعة برصيد 6 أهداف و5 تمريرات حاسمة']] },
  // «في القرن العشرين» غير وارد في الوقائع
  's54-9823-2026-12-01': { title: 'بايرن ميونخ بلا خسارة في 32 مباراة خارج أرضه ويطارد رقماً قياسياً', rep: [['خارج أرضه دون هزيمة في القرن العشرين', 'خارج أرضه دون هزيمة'], ['26 مباريات دون خسارة', '26 مباراة دون خسارة']] },
  n21f518288c148f: { title: 'ياسين بونو: تفاصيل مفاوضات ريفر بليت لضمه وعائق يعطل الصفقة (الشرق رياضة)', rep: [['نشر ريفر بليت تفاصيل حقيقية حول', 'كشف ريفر بليت تفاصيل حول'], ['حيث لم يسجل أو يقدم صناعة هجومية في 990 دقيقة لعب هذا الموسم، رافعاً تقييمه إلى 7.24', 'حيث خاض 990 دقيقة هذا الموسم بتقييم 7.24']] },
  // «يتصدر» مكررة لغير المتصدر، و«قارياً» خطأ لغوي
  'r53-2026-12-01': { title: 'أمين غويري وثلاثة لاعبين يتقاسمون صدارة هدافي الدوري الفرنسي بـ9 أهداف', rep: [['موسماً مثيراً للجدل في ترتيب قائمة الهدافين، حيث يتصدر الصدارة عدداً من اللاعبين برصيد متقارب جداً من الأهداف', 'سباقاً متقارباً على صدارة الهدافين، حيث يتساوى أربعة لاعبين في الصدارة برصيد 9 أهداف'], ['وفي المركز الثاني والثالث يتصدر', 'وفي المركزين الثاني والثالث يأتي'], ['أما في المركز الرابع فيتصدر', 'أما في المركز الرابع فيأتي'], ['وفي المركز الخامس والسادس يتصدر', 'وفي المركزين الخامس والسادس يأتي'], ['يبقى الموسم قارياً للغاية، حيث', 'يبقى السباق مفتوحاً، حيث']] },
  n03c565f7576685: { title: 'ريال مدريد: الإصابات تحسم صراع الجبهة اليسرى قبل مواجهة ريال سوسيداد' },
  // ── جولة 2026-12-03 ──
  // «خسارات متتالية» خطأ: السلسلة 9 مباريات بلا فوز؛ عنوان مبالغ
  's55-7943-2026-12-01': { title: 'ساسولو بلا فوز في 9 مباريات متتالية ويقترب من رقم سلبي منذ 1929-1930', rep: [['يعاني من أطول سلسلة خسارات متتالية في تاريخه، حيث يبلغ عددها 9 مباريات دون أي فوز', 'يمر بسلسلة من 9 مباريات متتالية دون أي فوز'], ['حيث يهدد بهزيمة الرقم القياسي المسجل منذ موسم 1929/1930', 'إذ يقترب من رقم سلبي مسجل منذ موسم 1929/1930'], ['واقعاً دامساً', 'واقعاً صعباً']] },
  m5795539p: { title: 'كوفنتري سيتي ضد إبسويتش تاون: موعد المباراة ومعاينة الجولة 13 من الدوري الإنجليزي', rep: [['تستعد الفريقان', 'يستعد الفريقان'], ['حيث تستضيف مدينة كوفنتري سيتي فريق إبسويتش تاون', 'حيث يستضيف كوفنتري سيتي فريق إبسويتش تاون'], ['ضمن جدول المباريات الجدول', 'ضمن جدول مباريات الموسم'], ['في سعيه للتصدر أو الترقي في الترتيب العام للبطولة', 'في سعيه لتحسين موقعه في الترتيب العام للبطولة']] },
  // «أوين جيرمان» لاعب مُقحم خطأً (التباس مع «سان جيرمان»)، و«النادي الملكي» ليس باريس، ونافذة يناير شتوية
  nbbac91506b2a10: { title: 'باريس سان جيرمان يبحث عن بديل لكفاراتسخيليا بعد جراحة دويه', card: { player: null }, untag: [1562035], rep: [['، مستهدفاً بذلك اسم اللاعب أوين جيرمان.', '.'], ['يأتي اهتمام النادي الملكي باللاعب أوين جيرمان كخيار محتمل لملء الفراغ الهجومي الناتج عن غياب اللاعبين الأساسيين.', 'ويبحث النادي الباريسي عن خيار لملء الفراغ الهجومي الناتج عن غياب اللاعبين الأساسيين.'], ['للاعب دوويه', 'للاعب دويه'], ['فترات الانتقالات الصيفية', 'فترة الانتقالات الشتوية']] },
  n1ede6f7ab6dcad: { title: 'باريس سان جيرمان يعلن نجاح جراحة دويه في الرباط الصليبي', rep: [['لـ دوي', 'لدويه'], ['خضع لها اللاعب دوي في', 'خضع لها اللاعب دويه في'], ['اللاعب \"دوي\"', 'اللاعب \"دويه\"'], ['9 انتصارات و2 تعادلات و1 خسارة', '9 انتصارات وتعادلين وخسارة واحدة']] },
  // نتيجة نيس مقلوبة (فاز باريس 3-2 خارج أرضه) والملعب غير مؤكد
  n2381fc75fc2fa1: { title: 'باريس سان جيرمان: دويه يخضع لعملية جراحية ناجحة في الدوحة', rep: [['وفوزاً بنتيجة 2-3 على نيس', 'وفوزاً بنتيجة 3-2 على نيس خارج أرضه'], ['9 انتصارات و2 تعادلات و1 خسارة', '9 انتصارات وتعادلين وخسارة واحدة'], ['لمباراة تولوز ضد باريس سان جيرمان المقررة', 'لمواجهة تولوز المقررة']] },
  nb80d51ec5c5ebe: { title: 'محمد حمد يغيب عن الزمالك أمام الإفريقي التونسي بسبب الإصابة', rep: [['بحسب ما نشرته صحيفة FilGoal،', 'بحسب ما نشره موقع في الجول،'], ['كما تعليقاً على هذا الموقف، نشر موقع الزمالك اليوم مقالاً للمحلل محمد خليفة حول غياب محمد حمد وتعليقه على هذه الثنائية.', 'كما نشر موقع الزمالك اليوم تعليقاً للمحلل محمد خليفة حول غياب محمد حمد.'], ['ويرى الزمالك حالياً', 'ويحتل الزمالك حالياً'], ['7 انتصارات و1 تعادل و1 خسارة', '7 انتصارات وتعادلاً وخسارة'], ['204 دقيقة', '204 دقائق']] },
  // «إجراءات عاجلة» معلومة غير موجودة في المصدرين
  ne86823bec61820: { title: 'الهلال يفقد نجماً بالإصابة قبل مواجهة الدرعية في دوري روشن', rep: [['تتسابق الأخبار لتسليط الضوء على الأعباء الصحية التي تواجه الهلال قبل المواجهة المهمة، مما يثير تساؤلات حول التشكيلة الأساسية.', 'تحاصر الغيابات الهلال قبل مواجهة الدرعية في دوري روشن السعودي، بحسب إرم نيوز وأخبار 24.'], ['كما أكدت صحيفة \"أخبار 24\" في تقرير بعنوان \"الغيابات تحاصر الهلال قبل مواجهة الدرعية\"، أن الوضع يتطلب اتخاذ إجراءات عاجلة لسد الثغرات.', 'كما نشرت صحيفة \"أخبار 24\" تقريراً بعنوان \"الغيابات تحاصر الهلال قبل مواجهة الدرعية\".'], ['حقق فيها 11 فوزاً و0 تعادلات و1 خسارة', 'حقق فيها 11 فوزاً وخسارة واحدة دون أي تعادل']] },
  n2c431075ceb8dd: { title: 'عدي الدباغ: الزمالك يسعى لاستكمال تأهيله في الجزائر', rep: [['هدفان و3 تمريرات', 'هدفين و3 تمريرات'], ['المركز 2 برصيد 22 نقطة بعد 9 مباراة (7 فوز، 1 تعادل، 1 خسارة)', 'المركز الثاني برصيد 22 نقطة بعد 9 مباريات (7 انتصارات وتعادل وخسارة)'], ['بعد نتائج الزمالك الأخيرة أمام بترول أسيوط 0-1، والمقاولون العرب 2-1، والجونة 1-2،', 'بعد فوز الزمالك في آخر مبارياته على بترول أسيوط 1-0 والمقاولون العرب 2-1 والجونة 2-1،']] },
  // «اليوم» خطأ (المباراة الخميس 3 ديسمبر) وصياغات مبتورة
  n0592042fe80c62: { rep: [['في مباريات قادمة حاسمة في الدوري والخارجية', 'في مباريات قادمة حاسمة في الدوري ودوري أبطال آسيا للنخبة'], ['ستُحرمه', 'ستحرمه'], ['(11 فوز، 0 تعادل، 1 خسارة)', '(11 فوزاً وخسارة واحدة)'], ['، لكنه سيواجه الدرعية يوم الخميس غياباً لصالحه.', '، ويواجه الدرعية يوم الخميس 3 ديسمبر.'], ['بينما يواجه الهلال تحدياً كبيراً اليوم دون جهود سامرفيل.', 'بينما يواجه الهلال الدرعية دون سامرفيل.']] },
  // أرقام هالاند (5 أهداف في 360 دقيقة) تناقض صدارته لهدافي الدوري بـ10 أهداف، ونص مبتور، وحروف لاتينية
  nfdb74fe720b27a: { title: 'إيرلينغ هالاند: تساؤلات حول مستقبله مع مانشستر سيتي (الجريدة ووين وين)', rep: [['في حين ذكرت شبكتي \"winwin\" و\"شبكة تواصل الإخبارية\"', 'في حين ذكرت شبكتا \"وين وين\" و\"شبكة تواصل الإخبارية\"'], ['كما تطرحت موقع \"Vietnam.vn\" تساؤلات حول نوايا هالاند في الرحيل عن المدينة الصناعية.', 'كما طرح موقع فيتنامي تساؤلات حول نوايا هالاند في الرحيل عن مانشستر.'], ['الوضع يبدو أكثر تعقيداً مع تراجع الأداء، حيث يعاني هالاند من فترة ركود هجومي، حيث سجل 5 أهداف فقط دون أي صناعة في 360 دقيقة فقط من المباريات، بفضل معدل تقييم بلغ 8.09. ', ''], ['(7 فوز، 2 تعادل، 3 خسارة)', '(7 انتصارات وتعادلان و3 هزائم)'], ['أمام ليدز يونايتد يوم الأربعاء،\n', 'أمام ليدز يونايتد يوم الأربعاء 2 ديسمبر.\n']] },
  // ── جولة 2026-12-03 (12:00 بتوقيت مكة) ──
  n2f821599340bf7: { title: 'شباب الأهلي: أنباء عن رحيل جارديم وتعيين ميشيل غونزاليس (شبكة تواصل)' },
  // «مفاوضات أولية» غير موجودة في النص؛ المصدر يتحدث عن استهداف
  n8534a24e6b2cdc: { title: 'غونزالو بلاتا: الهلال يستهدف ضم نجم فلامينجو (إرم نيوز)', rep: [['دخل نادي الهلال في مفاوضات أولية غير مؤكدة للتعاقد مع نجم فلامينجو غونزالو بلاتا.', 'تشير تقارير غير مؤكدة إلى أن نادي الهلال يستهدف ضم نجم فلامينجو غونزالو بلاتا.']] },
  // أخطاء لغوية، والمباراة القادمة للزمالك أمام مولودية الجزائر (دوري أبطال أفريقيا، الجمعة 4 ديسمبر) لا المصري
  nd33d089011d424: { title: 'الزمالك: إبراهيم عبد الجواد يكشف سر انتصارات الفريق مع معتمد جمال', rep: [['المركز 2 في', 'المركز الثاني في'], ['جمعها من 9 مباراة، حيث حقق الفريق 7 فوز وتعادل في مباراة واحدة', 'جمعها من 9 مباريات، حيث حقق الفريق 7 انتصارات وتعادلاً واحداً'], ['حيث يستعد الزمالك لمواجهة نظيره المصري يوم الأربعاء، 9 ديسمبر، في اختبار جديد', 'حيث يواجه الزمالك مولودية الجزائر في دوري أبطال أفريقيا يوم الجمعة 4 ديسمبر، ثم يلتقي المصري في الدوري يوم الأربعاء 9 ديسمبر، في اختبار جديد']] },
  nf0b119991a3051: { title: 'دونجا: الزمالك قادر على تحدي المنطق أمام مولودية الجزائر', rep: [['حيث يستعد الزمالك لمواجهة المصري يوم الأربعاء 9 ديسمبر، بينما يترقب مولودية الجزائر لقاءه أمام شباب بلوزداد يوم السبت 26 ديسمبر.', 'حيث يلتقي الفريقان في دوري أبطال أفريقيا يوم الجمعة 4 ديسمبر، ثم يواجه الزمالك المصري في الدوري يوم الأربعاء 9 ديسمبر، بينما يلتقي مولودية الجزائر شباب بلوزداد يوم السبت 26 ديسمبر.']] },
  // «ملعب الاتحاد» فُهم خطأً نادي الاتحاد السعودي فأُقحم ترتيبه ومباراته؛ أرقام 5 أهداف في 360 دقيقة تناقض صدارته لهدافي الدوري؛ الترتيب قبل الفوز على ليدز
  n59066e2511f978: { title: 'إيرلينغ هالاند يبلغ 100 هدف في ملعب الاتحاد مع مانشستر سيتي', untag: [8577, 550433, 536], rep: [['يخوض هالاند، البالغ من العمر 26 عاماً، موسماً مميزاً بمعدل تقييم يصل إلى 8.09، حيث سجل 5 أهداف خلال 360 دقيقة لعب. ويحتل مانشستر سيتي المركز الثاني برصيد 23 نقطة بعد 12 مباراة، بينما يأتي الاتحاد في المركز الخامس برصيد 27 نقطة.', 'يخوض هالاند، البالغ من العمر 26 عاماً، موسماً مميزاً مع مانشستر سيتي، الذي كان يحتل المركز الثاني في الدوري الإنجليزي برصيد 23 نقطة من 12 مباراة قبل فوزه على ليدز يونايتد 2-0 يوم 2 ديسمبر.'], ['تأتي هذه الأرقام في ظل تذبذب نتائج مانشستر سيتي مؤخراً، حيث تعادل مع أرسنال 2-2 وفولهام 1-1، وخسر أمام نوتينغهام فورست 1-3. ويستعد مانشستر سيتي لمواجهة برينتفورد يوم 6 ديسمبر، بينما يلتقي الاتحاد مع الخليج في 4 ديسمبر.', 'وجاء الفوز على ليدز بعد فترة متذبذبة تعادل خلالها مانشستر سيتي مع أرسنال 2-2 وفولهام 1-1، وخسر أمام نوتينغهام فورست 1-3. ويستعد الفريق لمواجهة برينتفورد يوم 6 ديسمبر.']] },
  // «القناة» نادٍ أُقحم من «القناة الناقلة»؛ موعد المباراة معروف (الجمعة 4 ديسمبر)
  neffbef24727bf5: { title: 'مولودية الجزائر ضد الزمالك: موعد المواجهة الأفريقية والقناة الناقلة', untag: [316488], rep: [['ويستعد لمواجهة المصري يوم الأربعاء 9 ديسمبر.', 'ويلتقي المصري في الدوري يوم الأربعاء 9 ديسمبر.'], ['ويستعد لمواجهة شباب بلوزداد يوم السبت 26 ديسمبر.', 'ويلتقي شباب بلوزداد يوم السبت 26 ديسمبر.'], ['تترقب الجماهير الإعلان الرسمي عن الموعد النهائي للمباراة والقناة الناقلة،', 'تقام المباراة في دوري أبطال أفريقيا يوم الجمعة 4 ديسمبر على أرض مولودية الجزائر،']] },
  // مباراة نيوكاسل لُعبت (2 ديسمبر) لا «مجدداً الخميس»، والترتيب كان قبلها؛ توحيد اسم بوتشيتينو
  n31922510c0f06f: { title: 'مانشستر يونايتد يخسر أمام نيوكاسل وتتزايد الضغوط على بوتشيتينو', untag: [1552577, 538], rep: [['بوكيتينو', 'بوتشيتينو'], ['يحتل مانشستر يونايتد حالياً المركز 19 في جدول الترتيب برصيد 8 نقاط فقط بعد مرور 12 جولة، حيث حقق الفريق فوزاً وحيداً مقابل 5 تعادلات و6 هزائم.', 'كان مانشستر يونايتد يحتل المركز 19 في جدول الترتيب برصيد 8 نقاط فقط من 12 مباراة قبل هذه الخسارة، بفوز وحيد مقابل 5 تعادلات و6 هزائم.'], ['حيث يواجه نيوكاسل مجدداً يوم الخميس 3 ديسمبر، في لقاء حاسم يسعى من خلاله مانشستر يونايتد لاستعادة توازنه.', 'سعياً لاستعادة توازنه بعد الخسارة أمام نيوكاسل.']] },
  n4d4cbc2d009b2b: { title: 'النصر يسعى لتجديد عقود ثلاثة من نجومه المحليين (وين وين)', card: { source: 'وين وين' }, rep: [['ذكر موقع winwin', 'ذكر موقع وين وين']] },
  // «الشرطة السوري» يناقض أرقام الشرطة العراقي في الخبر نفسه؛ لا مباراة مقررة بينهما
  n13a0abe02b2788: { title: 'الهلال والشرطة: أرقام الفريقين وآخر نتائجهما (العربي الجديد)', rep: [['والشرطة السوري', 'والشرطة'], ['مباراة الشرطة السوري ضد', 'مباراة الشرطة ضد'], ['المركز 1 برصيد', 'المركز الأول برصيد'], ['في المركز 5 برصيد', 'في المركز الخامس برصيد']] },
  // الفريقان ليسا في صراع على الصدارة (الثاني والرابع)
  neac447a04b08d4: { title: 'الجزيرة ضد العين: قمة الدوري الإماراتي يوم الخميس 3 ديسمبر', rep: [['في ظل صراع محتدم على صدارة الترتيب', 'في ظل منافسة قوية على المراكز الأولى']] },
  // ── جولة 2026-12-03 13:30 (مكة) ──
  // «المباراة اليومية» صياغة خاطئة؛ غياب اللاعبين مذكور كمخاوف في المصادر لا كواقعة مؤكدة
  n0ba7b2f695945f: { title: 'الاتحاد قلق من الإصابات قبل مواجهة الخليج في الدوري السعودي', rep: [['تبدو المباراة اليومية في 4 ديسمبر محفوفة بالمخاطر للاتحاد، خاصة مع غياب عناصره الأساسية التي قد تؤثر سلباً على أدائه في الملعب.', 'تبدو مباراة 4 ديسمبر صعبة على الاتحاد في ظل المخاوف من غياب بعض عناصره بسبب الإصابات.'], ['وسيحاول استغلال ضعف الاتحاد الذي يعاني من غياب لاعبين', 'وسيحاول استغلال المخاوف المحيطة بإصابات لاعبي الاتحاد']], card: { source: 'youlyou.com · أخبار 24' } },
  // نص مبتور «لم يسبق له مث»، و«يغلق عقداً من المباريات» خطأ (السلسلة 5 مباريات)
  's87-10268-2026-12-03': { title: 'إلتشي بلا خسارة في 5 مباريات خارج أرضه ويهدد رقماً من 1929', rep: [['في مشهد رياضي لافت داخل بطولة الدوري الإسباني، يواصل فريق "إلتشي" صناعة الأحداث والتحديات التاريخية، حيث يغلق عقداً من المباريات خارج أرضه بنتائج إيجابية لم يسبق له مث', 'يواصل فريق "إلتشي" في الدوري الإسباني سلسلة من 5 مباريات متتالية خارج أرضه دون خسارة، وتهدد هذه السلسلة رقماً قياسياً يعود إلى عام 1929.'], ["يواصل فريق 'إلتشي' في الدوري الإسباني صناعة الأحداث الرياضية، حيث أنهى خمس مباريات خارج أرضه دون أي خسارة، وهو رقم يهدد الرقم القياسي التاريخي للنادي منذ عام 1929.", 'يواصل إلتشي في الدوري الإسباني سلسلة من 5 مباريات خارج أرضه دون خسارة، وهي سلسلة تهدد رقماً قياسياً يعود إلى عام 1929.']] },
  // «سلسلة من الانتصارات» خطأ (السلسلة بلا خسارة)، ومبالغات، و«33 مباريات/26 مباريات»
  's54-9823-2026-11-30': { title: 'بايرن ميونخ بلا خسارة في 32 مباراة خارج أرضه ويقترب من رقم 33', rep: [['بايرن ميونخ يستعد لمواجهة تاريخية بفضل سلسلة من الانتصارات التي تجاوزت المعقول في الدوري الألماني، حيث يواصل الفريق فرض هيمنته بأسلوب يثير الحسد.', 'بايرن ميونخ بلا خسارة في 32 مباراة خارج أرضه في الدوري الألماني، ويقترب من الرقم القياسي البالغ 33 مباراة.'], ['## سلسلة من الغياب', '## سلسلة خارج الأرض'], ['، حيث تتجاوز الأرقام الإحصائية حدود التخيل', ''], ['33 مباريات', '33 مباراة'], ['26 مباريات', '26 مباراة'], ['وهو رقم يضع الفريق في مصاف الأرقام القياسية التاريخية التي بلغت ذروتها بـ 53 مباراة في نفس الفترة الزمنية', 'بينما يبلغ الرقم القياسي في هذا الجانب 53 مباراة']] },
  // «اتفاق مبدئي» غير وارد في المصادر، وصياغة مضطربة، ووسم نادي المصري مأخوذ من اسم صحيفة «المصري اليوم»
  nbcd3025e0ec0c4: { title: 'صلاح يراسل فان دايك لضمه إلى طرابزون سبور (تقارير)', rep: [['وصل عرض رسمي لنجم من ليفربول يقترب من الانضمام إلى صفوف نادي طرابزون سبور، فيما تشير تقارير أخرى إلى أن محمد صلاح يبذل جهوداً لحسم انتقال هذا اللاعب لينضم إلى زميله في القميص.', 'يقترب نجم من ليفربول من الانضمام إلى طرابزون سبور، فيما تشير تقارير أخرى إلى أن محمد صلاح يبذل جهوداً لحسم انتقال هذا اللاعب.'], ['في ظل وجود اتفاق مبدئي، تتجه الأنظار لمرحلة التأكيد النهائي لهذه الصفقة', 'تتجه الأنظار إلى ما ستسفر عنه هذه التحركات'], ['تتواصل الأنباء عن اقتراب نجم من ليفربول من الانضمام إلى صفوف طرابزون سبور، وهو ما قد يجمعه بزميله محمد صلاح في الموسم القادم.', 'تقارير: محمد صلاح وجّه رسالة إلى فان دايك لإقناعه بالانضمام إليه في طرابزون سبور.']], untag: [101762] },
  // عنوان عام؛ «أرقام من الماضي … الأطول للفريق منذ 1929» صياغة غير دقيقة (الرقم المهدد يعود إلى 1929)
  's87-10268-2026-11-30': { title: 'إلتشي بلا خسارة في 5 مباريات خارج أرضه ويطارد رقماً من 1929', rep: [['فإن هذه السلسلة المكونة من 5 مباريات دون خسارة هي الأطول للفريق منذ عام 1929، مما يضع الرقم القياسي التاريخي للنادي على المحك', 'فإن هذه السلسلة المكونة من 5 مباريات دون خسارة تهدد رقماً قياسياً يعود إلى عام 1929'], ['يواجه الفريق تحدياً كبيراً للحفاظ على رقم قياسي لم يتحقق منذ عقود.', 'وتهدد سلسلته الحالية (5 مباريات دون خسارة) رقماً قياسياً يعود إلى عام 1929.'], ['سلسلة إنجازاته المذهلة خارج الديار', 'سلسلته خارج الديار']] },
  // ── جولة 2026-12-03 14:00 مكة: أخبار غرفة الكرة العربية ──
  // أسماء مصادر بحروف لاتينية داخل النص والبطاقة
  nc76cf74450f628: { title: 'توفيق محمد يغيب مؤقتاً عن تدريبات الأهلي بسبب الإصابة', rep: [['كشفت Masrawy عن', 'كشف موقع مصراوي عن'], ['وائل جمعة لـ winwin', 'وائل جمعة لموقع وين وين'], ['(6 فوز، 2 تعادل، 1 خسارة)', '(6 انتصارات وتعادلان وخسارة)']], card: { source: 'مصراوي · شبكة تواصل الإخبارية' } },
  // «استثمارية مرتقبة» غير وارد في المصدر؛ اسم المصدر بحروف لاتينية
  n23f52898e313c1: { title: 'الأهلي السعودي: أنباء عن صفقة خاصة بقيمة 7.5 مليون ريال (أرقام)', rep: [['منصة "Argaam"', 'منصة «أرقام»']], card: { source: 'أرقام' } },
  n24ec87db9fdf3f: { title: 'الزمالك يختتم تدريباته قبل مواجهة مولودية الجزائر' },
  nedf75947fe9484: { title: 'ميدو يصدم إدارة الزمالك بشأن صفقة مرتقبة بعد جدل بيسيرو (شبكة تواصل)' },
  // نتائج مقلوبة (الزمالك فاز 1-0 و2-1) وصياغة «7 فوز»
  n4f1bbfa424e71e: { title: 'الزمالك يناقش تجديد عقود رباعي منتخب الناشئين (شبكة تواصل)', rep: [['المركز 2 في جدول الترتيب برصيد 22 نقطة، جمعها من 9 مباراة، حيث حقق 7 فوز وتعادل في مباراة واحدة وخسر مثلها', 'المركز الثاني في جدول الترتيب برصيد 22 نقطة، جمعها من 9 مباريات، حيث حقق 7 انتصارات وتعادل في مباراة واحدة وخسر مثلها'], ['فاز على بترول أسيوط 0-1', 'فاز على بترول أسيوط 1-0'], ['تغلب على الجونة 1-2', 'تغلب على الجونة 2-1']] },
  // مصادر بحروف لاتينية
  n97b028c571c161: { title: 'ياسين بونو يغيب عن الهلال أمام الدرعية بسبب حفل جوائز كاف', rep: [['شملت «Howl.Link» و«أخبار 24» و«lematinsports» بالإضافة إلى «جريدة المنتخب»', 'شملت «أخبار 24» و«لوماتان سبورت» و«جريدة المنتخب»']], card: { source: 'أخبار 24 · جريدة المنتخب' } },
  // «غداً» خطأ: المباراة يوم الجمعة 4 ديسمبر (دوري أبطال أفريقيا)
  nb0467596628fa5: { title: 'الزمالك يواجه عجزاً مالياً قبل مواجهة مولودية الجزائر (الأهرام)', rep: [['المرتقبة غداً في ظل', 'يوم الجمعة 4 ديسمبر في ظل'], ['أمام مولودية الجزائر غداً.', 'أمام مولودية الجزائر يوم الجمعة 4 ديسمبر.'], ['نحو مواجهة الغد،', 'نحو مواجهة الجمعة،']] },
  ndef66879e4209c: { title: 'الزمالك ينفي رحيل شيكو بانزا ويعلن جاهزيته أمام مولودية الجزائر' },
  n775511db7f26f0: { title: 'الوحدة ضد الوصل: موعد المباراة في دوري أدنوك للمحترفين' },
  n6140e1d5927144: { title: 'الخليج يفقد الرشيدي بإصابة جديدة قبل مواجهة الاتحاد', rep: [['المركز 10 في جدول الترتيب', 'المركز العاشر في جدول الترتيب']] },
  // «قائده» معلومة غير موجودة في المصدر (365Scores: مدافع الوصل)، والتصريح عن روح اللاعب لا روح الفريق
  n48dd6848093ed0: { title: 'مدافع الوصل سفيان بوفتيني: نغامر بصحتنا في المباريات', rep: [['يخوض نادي الوصل مبارياته ضمن صدارة الدوري رغم المخاوف الصحية التي أثارها قائده اللاعب سفيان بوفتيني.', 'أكد المغربي سفيان بوفتيني، مدافع نادي الوصل متصدر دوري أدنوك للمحترفين، أن اللاعبين يغامرون بصحتهم في المباريات.'], ['وهو تصريح يعبّر عن قلق اللاعب من تأثير الإصابات على روح الفريق القتالية.', 'وجاء تصريحه عقب مواجهة فريقه ضد الوحدة في دوري أدنوك للمحترفين.']] },
  // جولة 04:20 مكة: غرفة الكرة العربية — تصنيف واتكينز «انتقالات» خطأ (خبر إصابة)، وعبارات غير موجودة في المصادر، وترتيب الدوري المحلي نُسب للمباراة القارية
  n58f9aaa0ef7706: { title: 'أولي واتكينز: أنباء غير مؤكدة عن إصابته مع الهلال أمام الدرعية (جول)', card: { label: 'إصابات' }, rep: [['ويتربع الهلال على صدارة الترتيب', 'ويتربع الهلال على صدارة الدوري السعودي']] },
  n9b9e8809ccc044: { title: 'كيليان مبابي: صحفي إسباني يكشف كواليس معاناته التهديفية مع ريال مدريد' },
  nb8ece4dc61c8d1: { title: 'الأهلي يقدّم عرضاً بـ100 ألف يورو لمدرب صربي (365 سكورز)', rep: [['لتعزيز طاقمه الفني وتصحيح المسار.', 'لتعزيز طاقمه الفني.'], ['لتدعيم الجهاز الفني خلال فترة الانتقالات الحالية.', 'لتدعيم الجهاز الفني.'], ['نحو الاستحقاق القادم، حيث يستعد الأهلي لمواجهة غزل المحلة', 'نحو الاستحقاق المحلي القادم، حيث يستعد الأهلي لمواجهة غزل المحلة في الدوري']] },
  nab6e1cc8a31e8e: { title: 'أولي واتكينز يحذّر العين قبل مواجهته مع الهلال (وين وين)', rep: [['أبدى النجم أولي واتكينز جاهزيته التامة للمواجهة المرتقبة، مؤكداً معرفته العميقة بمكامن قوة وضعف المنافس.', 'وجّه مهاجم الهلال أولي واتكينز تحذيراً قبل المواجهة المرتقبة أمام العين، مؤكداً معرفته الجيدة بطريقة لعب المنافس.'], ['موسماً استثنائياً مع الهلال', 'موسماً لافتاً مع الهلال'], ['ويتربع الهلال على صدارة الترتيب', 'ويتربع الهلال على صدارة الدوري السعودي'], ['بينما يأتي العين في المركز الرابع', 'بينما يأتي العين في المركز الرابع بالدوري الإماراتي'], ['يوم السبت 12 ديسمبر، في إطار الاستعدادات للقمة المرتقبة.', 'يوم السبت 12 ديسمبر في الدوري.']] },
  n4a7f0589a9d26a: { rep: [['يدخل الزمالك المباراة وهو في المركز 2 برصيد', 'يحتل الزمالك المركز الثاني في الدوري المصري برصيد'], ['يحتل مولودية الجزائر المركز 5 برصيد', 'يحتل مولودية الجزائر المركز الخامس في الدوري الجزائري برصيد'], ['قبل خوض مباراته القادمة ضد المصري', 'قبل خوض مباراته المحلية القادمة ضد المصري']] },
  // جولة 08:20 مكة: خبر تيفيز ناقض نفسه (رونالدو «حضر» ثم «غاب»؛ العنوان والمصدر: ميسي وروني حاضران) وصُنّف «إصابات»
  nf7a859d496f165: { title: 'مباراة اعتزال تيفيز: 36 نجماً بحضور ميسي وروني وغياب رونالدو', card: { label: 'أخبار الأندية' }, rep: [['حيث حضرت قمة النجوم ليونيل ميسي وكريستيانو رونالدو،', 'بحضور ليونيل ميسي وروني وغياب كريستيانو رونالدو،'], ['حيث حضر ليونيل ميسي وكريستيانو رونالدو، في حين غاب كريستيانو رونالدو.', 'حيث حضر ليونيل ميسي وروني، في حين غاب كريستيانو رونالدو.'], ['أداءاً متميزاً', 'أداءً متميزاً']] },
  // جولة 16:40 مكة: قصة بورنموث نسبت الرقم إلى موسم 1888/1889 (بداية البيانات) بينما 6 انتصارات هي أطول سلسلة له وتحققت هذا الموسم، وأضافت «رقماً عالمياً» ومقارنة مختلقة
  's47-8678-2026-12-04': { title: 'بورنموث يحقق 6 انتصارات متتالية: أطول سلسلة فوز له في الدوري', rep: [['حيث تسير عجلة الفريق باتجاه تحقيق رقم قياسي تاريخي يعد من أطول سلاسل الفوز في تاريخه.', 'حيث حقق الفريق 6 انتصارات متتالية، وهي أطول سلسلة فوز له في الدوري.'], ['الفريق يعيش حالياً حالة من الانتصارات المتواصلة التي تجعل من المباراة القادمة نقطة تحول حاسمة في الموسم الحالي.', 'كما لم يخسر الفريق في آخر 6 مباريات، علماً بأن أطول سلسلة له دون خسارة بلغت 18 مباراة في موسم 2025/2026.'], ['وهو رقم يهدد الرقم القياسي الذي سجله الفريق في موسم 1888/1889', 'وهي أطول سلسلة انتصارات له في الدوري، وتحققت هذا الموسم'], ['وهو رقم يضع الفريق في موقف قوي مقارنة بأطول سلسلة سجلتها الفرق في نفس الموسم التاريخي البعيد', 'علماً بأن أطول سلسلة تهديفية له بلغت 14 مباراة في موسم 2017/2018'], ['التي قد تفتح الباب أمام تحقيق رقم قياسي عالمي للفريق', 'وتمديد رقمه القياسي الجديد']] },
  nbf95e3d16799ad: { title: 'النصر والقادسية: موعد المباراة ومعاينة الجولة 14 من الدوري السعودي', rep: [['في المركز 3 برصيد 31 نقطة', 'في المركز الثالث برصيد 31 نقطة'], ['يحتل القادسية المركز 2 برصيد', 'يحتل القادسية المركز الثاني برصيد']] },
  n2718760a2c6024: { title: 'الزمالك يعلن غياب ثنائي الفريق أمام مولودية الجزائر (المصري اليوم)', rep: [['يحتل الزمالك المركز 2 برصيد', 'يحتل الزمالك المركز الثاني في الدوري المصري برصيد'], ['يأتي مولودية الجزائر في المركز 5 برصيد', 'يأتي مولودية الجزائر في المركز الخامس في الدوري الجزائري برصيد'], ['لخوض مباراته القادمة ضد المصري', 'لخوض مباراته المحلية القادمة ضد المصري']] },
  n15fe59d1454e0c: { title: 'ماريسكا: هالاند قادر على تعليم زملائه في مانشستر سيتي «عقلية الفوز»', rep: [['في خضم المنافسة المحتدمة في بطولة إنكلترا، تبرز آراء حول دور اللاعب النجم في تعزيز روح الفوز لفريقه بعد تحديات فنية مؤخراً.', 'أكد المدرب إنزو ماريسكا أن إرلينغ هالاند يؤدي دوراً حيوياً في تعليم زملائه الأصغر سناً في مانشستر سيتي عقلية الفوز، قبل مواجهة برينتفورد في الدوري الإنجليزي.'], ['بحسب ما نشرته وسائل الإعلام المختلفة، أكدت "ماريسكا" أن اللاعب قادر على تعليم زملائه "عقلية الفوز"، في تصريح لفت الانتباه لقدراته القيادية خارج حدود التسجيل.', 'بحسب ما نقلته فرانس 24 وإيلاف عن وكالة الصحافة الفرنسية، أكد مدرب مانشستر سيتي إنزو ماريسكا أن هالاند قادر على تعليم زملائه الأصغر سناً «عقلية الفوز»، وقال إنه «ليس عليه تسجيل الأهداف فقط، بل مساعدة زملائه أيضاً لأنه الآن أحد أكبر اللاعبين سناً وأصحاب الخبرة».'], ['في سياق الأداء، يظهر اللاعب 26 عاماً لنادي مانشستر سيتي هذا الموسم رصيد 5 أهداف دون صناعة في 360 دقيقة لعب، بمعدل تقييم 8.09. ويحتل فريق مانشستر سيتي المركز الثاني في الدوري الإنجليزي الممتاز برصيد 23 نقطة بعد 12 مباراة جمعت بين 7 انتصارات و2 تعادلات و3 خسائر.', 'يحتل هالاند (26 عاماً) المركز الثاني في قائمة هدافي مانشستر سيتي عبر التاريخ برصيد 178 هدفاً، بفارق 82 هدفاً خلف سيرخيو أغويرو. ويأتي مانشستر سيتي بفارق أربع نقاط عن أرسنال متصدر الدوري الإنجليزي الممتاز.'], ['ولم تشهد آخر نتائج الفريق سوى الانتصارات، حيث تعادل مع أرسنال خارج أرضه 2-2، ثم تعادل مع فولهام على أرضه 1-1، وخسر أمام نوتينغهام فورست خارج أرضه 1-3.', 'وفاز الفريق في منتصف الأسبوع على ليدز 2-0 وسجل هالاند الهدف الثاني حاملاً شارة القيادة، منهياً سلسلة من خمس مباريات دون فوز في الدوري، وكان قبلها قد تعادل مع أرسنال 2-2، ومع فولهام على أرضه 1-1، وخسر أمام نوتينغهام فورست خارج أرضه 1-3.'], ['يواجه مانشستر سيتي تحدياً جدياً أمام برينتفورد يوم الأحد 6 ديسمبر، بانتظار أن يقدم اللاعب المزيد من العطاء لخدمة الفريق والعودة إلى الصدارة.', 'يحل مانشستر سيتي ضيفاً على برينتفورد يوم السبت 5 ديسمبر في الجولة 14 من الدوري الإنجليزي الممتاز.']] },
  // جولة 20:40 مكة (10 أخبار): الخليج هو المضيف وترتيب الفريقين قبل المباراة لا بعدها
  n84cad422f8fcbc: { title: 'الخليج 2-2 الاتحاد: تعادل في الجولة 14 من دوري روشن السعودي', rep: [['يحتل الاتحاد المركز 5 في دوري روشن السعودي برصيد 27 نقطة من 12 مباراة', 'قبل هذه المباراة كان الاتحاد يحتل المركز 5 في دوري روشن السعودي برصيد 27 نقطة من 12 مباراة'], ['في المقابل، يأتي الخليج في المركز 10', 'في المقابل، كان الخليج يأتي في المركز 10']] },
  // «غداً» خطأ: مولودية الجزائر ضد الزمالك يوم الجمعة 4 ديسمبر (دوري أبطال أفريقيا) وهو يوم نشر الخبر
  n149ae3766dd975: { title: 'مدرب مولودية الجزائر يتحدث قبل مواجهة الزمالك في دوري أبطال أفريقيا', rep: [['ضد الزمالك غداً،', 'ضد الزمالك يوم الجمعة 4 ديسمبر في دوري أبطال أفريقيا،']] },
  n07ab0d4d7a39c4: { title: 'الأهلي يتقدم بعرض لستانكوفيتش لتولي تدريب الفريق (365 سكورز)' },
  // حروف لاتينية داخل النص
  n06bbd748aa12c8: { title: 'النصر ضد شباب الأهلي: موعد المباراة والقناة الناقلة في دوري أدنوك', rep: [['وكالة Mea News', 'وكالة ميا نيوز']] },
  n7568ac541f8e82: { title: 'الهلال يترقب صفقة دفاعية مجانية من ليفربول (كووورة)' },
  // «مباراته القادمة ضد المصري» أغفلت مباراة اليوم نفسها أمام مولودية الجزائر التي يتحدث عنها الخبر
  nf34578787c2d22: { title: 'غيابات الزمالك ترتفع إلى 11 لاعباً قبل مواجهة مولودية الجزائر', rep: [['الجفالى', 'الجفالي'], ['قبل خوض مباراته القادمة ضد المصري يوم الأربعاء، 9 ديسمبر.', 'قبل مواجهة مولودية الجزائر يوم الجمعة 4 ديسمبر في دوري أبطال أفريقيا، ثم مباراته المقبلة في الدوري ضد المصري يوم الأربعاء 9 ديسمبر.']] },
  nadf69c5e7bf564: { title: 'مولودية الجزائر ضد الزمالك: غيابات بالجملة قبل لقاء دوري الأبطال', rep: [['تتجه الأنظار نحو الاستحقاقات القادمة، حيث يلتقي', 'بعد مواجهة الجمعة 4 ديسمبر في دوري أبطال أفريقيا، يلتقي']] },
  n5ac48b6b744a1c: { title: 'الاتحاد يكشف تفاصيل إصابة سعد الموسى قبل مواجهة الخليج' },
  // «الجمعة المقبل» خطأ: المباراة يوم نشر الخبر نفسه (الجمعة 4 ديسمبر)
  n09031ee8a23c01: { title: 'الاتحاد والخليج: الوصل وراء إقامة المباراة عصراً (أخبار 24)', rep: [['يوم الجمعة المقبل، حيث', 'يوم الجمعة 4 ديسمبر، حيث']] },
  n11c7257b5fe44b: { title: 'أحمد الجفالي: 70 دقيقة فقط مع الزمالك مقابل 500 ألف دولار (شبكة تواصل)' },
  // صياغة الأعداد: «2 تعادلات و1 خسارة» ← «تعادلان وخسارة واحدة»
  n6b6d5b388b4db0: { title: 'حمزة علاء يغيب عن الأهلي أمام أسكو دي كارا بسبب نزلة برد حادة', rep: [['6 انتصارات و2 تعادلات و1 خسارة', '6 انتصارات وتعادلين وخسارة واحدة']] },
  // فحص 5 ديسمبر 06:30: حروف لاتينية (اسم نطاق المصدر) داخل النص؛ عبد الرؤوف نجم الزمالك السابق والأولوية لدوري أبطال أفريقيا (يوليو)
  ndbf4aa4abd4882: { title: 'أحمد عبد الرؤوف يطالب بضم عمر جابر إلى منتخب مصر', card: { source: 'يوليو' }, rep: [['طالب أحمد عبد الرؤوف بضم', 'طالب أحمد عبد الرؤوف، نجم الزمالك السابق، بضم'], ['وذلك وفقاً لما ذكره موقع www.youlyou.com.', 'وذلك وفقاً لما ذكره موقع «يوليو».'], ['كما شدد عبد الرؤوف على أهمية تحديد أولويات نادي الزمالك في المرحلة المقبلة.', 'كما شدد عبد الرؤوف على ضرورة أن يضع الزمالك دوري أبطال أفريقيا على رأس أولوياته في المرحلة المقبلة.']] },
  // «ajnet.me» حروف لاتينية (هو موقع الجزيرة نت نفسه)
  nc5e27a6de109f5: { title: 'النصر ضد القادسية: فرصة لإنهاء سلسلة 5 هزائم متتالية بالدوري السعودي', rep: [['أشارت «الجزيرة نت» و«ajnet.me» إلى', 'أشارت «الجزيرة نت» إلى']] },
  // المباراتان أقيمتا الخميس 3 ديسمبر (الجولة العاشرة، والوحدة هو المضيف)، والخبر نُشر الجمعة 4 ديسمبر فلا يصح «اليوم الخميس»
  n0084e063bbcbe3: { title: 'الجزيرة ضد العين والوحدة ضد الوصل: قمتا الجولة العاشرة من دوري أدنوك', rep: [['تتجه الأنظار اليوم الخميس نحو ملاعب دوري أدنوك للمحترفين، حيث تقام مواجهات مرتقبة تجمع الجزيرة بالعين والوصل بالوحدة.', 'اتجهت الأنظار يوم الخميس 3 ديسمبر نحو ملاعب دوري أدنوك للمحترفين، حيث أقيمت ضمن الجولة العاشرة مواجهتان مرتقبتان جمعتا الجزيرة بالعين والوحدة بالوصل.'], ['أن جدول مباريات اليوم الخميس يشهد صدامات قوية، حيث يلتقي الجزيرة مع العين، بينما يواجه الوصل فريق الوحدة.', 'أن جدول مباريات الخميس 3 ديسمبر ضمن الجولة العاشرة شهد صدامين قويين، حيث التقى الجزيرة مع العين، بينما استضاف الوحدة فريق الوصل.'], ['تترقب الجماهير نتائج هذه المواجهات التي قد تساهم في تغيير ملامح جدول الترتيب', 'تبقى نتائج هذه المواجهات مؤثرة في ملامح جدول الترتيب']] },
  // «نفى إمكانية الانتقال» و«نفي قاطع» مبالغة: بركات (نجم الأهلي السابق) قال إنه شخصياً لا يريد لاعبين من الزمالك تجنباً للحساسيات (المصري اليوم)
  n2de3c5eed3e4ce: { title: 'محمد بركات يرفض انتقال حسام عبدالمجيد إلى الأهلي تجنباً للحساسيات', rep: [['وسط نفي قاطع من محمد بركات.', 'ومحمد بركات يرفض الفكرة.'], ['محمد بركات نفى إمكانية انتقال حسام عبدالمجيد إلى صفوف الأهلي، مؤكداً رفضه لفكرة ضم لاعبين من الزمالك في الفترة المقبلة', 'محمد بركات، نجم الأهلي السابق، أبدى رفضه انتقال حسام عبدالمجيد إلى صفوف الأهلي، مؤكداً أنه لا يريد لاعبين من الزمالك تجنباً للحساسيات']] },
  // ── فحص ساعي 2026-12-05 07:30 مكة ──
  // عنوان عام بلا اسم اللاعب؛ صياغة «قراراً مرشحاً ليكون محوراً في صفقات الصيف» ركيكة ولا تضيف معلومة
  // فحص ساعي 5 ديسمبر (09:30 مكة): الخبر نُشر بعد المباراة بصيغة «يواجه اختباراً صعباً»، والمباراة لُعبت الجمعة 4 ديسمبر وفاز بايرن 1-0 (بياناتنا + t-online وسكاي)؛ عنوان عام
  // عنوان لا يذكر البطولة ولا الموعد (المباراة السبت 5 ديسمبر 15:00 UTC في الدوري الإنجليزي)
  nc1c86af05a73a6: { title: 'مانشستر يونايتد ضد كوفنتري سيتي: موعد المباراة في الدوري الإنجليزي' },
  // المباراة أقيمت الجمعة 4 ديسمبر وفاز الزمالك 1-0 (af1647683)، فالمؤتمر الصحفي سبقها ولا يصح «سيعقد اليوم السبت 5 ديسمبر»
  n14bd1379048218: { title: 'معتمد جمال وعمر جابر في المؤتمر الصحفي قبل مواجهة الزمالك ومولودية الجزائر', rep: [['أن معتمد جمال سيعقد مؤتمراً صحفياً اليوم السبت 5 ديسمبر 2026، للحديث عن مباراة الزمالك ومولودية الجزائر.', 'أن معتمد جمال عقد مؤتمراً صحفياً قبل مباراة الزمالك ومولودية الجزائر.'], ['يعقد الجهاز الفني للزمالك مؤتمراً صحفياً للحديث عن تفاصيل المواجهة المرتقبة.', 'عقد الجهاز الفني للزمالك مؤتمراً صحفياً قبل مواجهة مولودية الجزائر.'], ['وتأتي هذه المواجهة بعد سلسلة', 'وجاءت هذه المواجهة بعد سلسلة']] },
  // «تتواصل معاناة بايرن على أرض الملعب» و«العودة إلى طريق الصواب» مخترعة: بايرن فاز على بادربورن 1-0 يوم 4 ديسمبر (af1575239) والمصدر يتحدث عن الإصابات فقط
  n0ee98a72a47fb2: { title: 'بايرن ميونخ: لعنة الإصابات تواصل مطاردة الفريق البافاري (شبكة تواصل)', rep: [['تواصل نادي بايرن ميونخ الألماني معاناة كبيرة من مشاكل صحية تؤثر على جاهزيته للمنافسات، حيث يواجه فريقاً صعباً في المباراة القادمة.', 'يواصل بايرن ميونخ الألماني معاناته من الإصابات التي تؤثر على جاهزية صفوفه، بحسب شبكة تواصل الإخبارية.'], ['موجة من الإصابات المستمرة التي تعصف بالفريق وتضعف من فرصه في تحقيق النتائج المرجوة في الموسم الحالي.', 'موجة من الإصابات المستمرة التي تعصف بالفريق.'], ['في سياق ذلك، تتواصل معاناة بايرن ميونخ على أرض الملعب، حيث تنطلق مواجهته القادمة أمام هوفنهايم يوم الأحد، 13 ديسمبر، الساعة 08:30 م بتوقيت الإمارات. وستكون هذه المباراة بمثابة فرصة للفريق للتعافي والعودة إلى طريق الصواب بعد التحديات الصحية التي واجهها.', 'وفي الدوري الألماني، يلاقي بايرن ميونخ فريق هوفنهايم يوم الأحد، 13 ديسمبر، الساعة 08:30 م بتوقيت الإمارات.']] },
  // فحص ساعي 5 ديسمبر (10:30 مكة): «نيوم يفرض التعادل على الخلود» خطأ — فاز الخلود 3-1 في تبوك يوم 4 ديسمبر (af1603097: دومينغيز 37 و68، إيسومبا 65، العثمان 62)؛ «Elsport» بحروف لاتينية
  n32d46ede1dec3a: { title: 'نيوم 1-3 الخلود: دومينغيز يقود الخلود للفوز في تبوك بدوري روشن', rep: [['انتهت المباراة بفرض نيوم التعادل على الخلود في لقاء اتسم بالندية.', 'وانتهت المباراة بفوز الخلود 3-1.'], ['وأفاد موقع Elsport بأن نيوم نجح في فرض التعادل على الخلود خلال المواجهة التي أقيمت يوم الجمعة 4 ديسمبر.', 'وانتهت المواجهة التي أقيمت في تبوك يوم الجمعة 4 ديسمبر بفوز الخلود 3-1، بعدما سجل جوليان دومينغيز هدفين وأضاف إيسومبا هدفاً، فيما سجل عبد العزيز العثمان هدف نيوم الوحيد، وفق بيانات AZ SPORT.']] },
  // نُشر بعد المباراة بصيغة ما قبلها: فاز الزمالك على مولودية الجزائر 1-0 في الجولة 2 من دوري أبطال أفريقيا مساء 4 ديسمبر (af1647683، أحمد شريف من ركلة جزاء 51)؛ «تصريحات قوية» مبالغة و«جدول الترتيب» لا يجمع الفريقين
  nd517439fdf179e: { title: 'معتمد جمال قبل مواجهة مولودية الجزائر التي فاز بها الزمالك 1-0', rep: [['أدلى معتمد جمال بتصريحات قوية تسبق المواجهة المرتقبة بين الزمالك ومولودية الجزائر. وتأتي هذه التصريحات في وقت يسعى فيه الفريقان لتحسين مواقعهما في جدول الترتيب.', 'أدلى معتمد جمال، مدرب الزمالك، بتصريحات قبل مواجهة فريقه ومولودية الجزائر في دوري أبطال أفريقيا، التي انتهت بفوز الزمالك 1-0 مساء الجمعة 4 ديسمبر.'], ['ذكرت شبكة تواصل الإخبارية أن معتمد جمال أطلق تصريحات قوية قبل المواجهة التي ستجمع بين الزمالك ومولودية الجزائر، وسط ترقب كبير من جماهير الفريقين لأداء اللاعبين في هذه القمة.', 'ذكرت شبكة تواصل الإخبارية أن معتمد جمال، مدرب الزمالك، أدلى بتصريحات قبل مواجهة فريقه ومولودية الجزائر في الجولة الثانية من دور المجموعات بدوري أبطال أفريقيا.'], ['## ماذا بعد؟\nتتجه الأنظار نحو الاستعدادات الفنية للفريقين، حيث يطمح كل طرف إلى استغلال هذه المواجهة لتعزيز مسيرته في المنافسات المحلية والقارية، وسط تطلعات الجماهير لرؤية أداء قوي يليق بحجم الفريقين.', '## النتيجة\nأُقيمت المباراة مساء الجمعة 4 ديسمبر، وانتهت بفوز الزمالك على مولودية الجزائر 1-0 بهدف أحمد شريف من ركلة جزاء في الدقيقة 51، وفق بيانات AZ SPORT.']] },
  // عنوان عام بلا موضوع الخبر
  n84cfe587c9957d: { title: 'الزمالك: المندوه يكشف انفراجة في أزمة مستحقات اللاعبين (المصري اليوم)', rep: [] },
  // اسم المصدر بحروف صينية داخل النص العربي وفي البطاقة
  n77156b8b289c9a: { title: 'النصر الإماراتي يحدد قائمة لاعبيه لموسم 2026/27', card: { source: 'دونغ تشيو دي' }, rep: [['ذكرت منصة "懂球帝" أن', 'ذكرت منصة «دونغ تشيو دي» الصينية أن']] },
  // «تجاوز حاجز الـ 6» و«يتصدر القائمة بفارق كبير» غير واردين في البيانات، وجملة مشوّهة «دون أي بلا فوز»؛ «يحطم الرقم القياسي التاريخي» مبالغة
  's47-8678-2026-12-05': { title: 'بورنموث يحقق 6 انتصارات متتالية: أطول سلسلة فوز في تاريخه بالدوري', rep: [['حيث تجاوز حاجز الـ 6 انتصارات متتالية', 'حيث حقق 6 انتصارات متتالية'], ['يتصدر بورنموث القائمة بفارق كبير مع منافسيه، حيث يحصد 6 انتصارات متتالية دون أي بلا فوز.', 'يواصل بورنموث سلسلة من 6 انتصارات متتالية.']] },
  // خبر ليفاندوفسكي: «فوز ريال مدريد 4-0 على مضيفه ريال سوسيداد» غير موجود في البيانات (آخر مباراة للريال في الدوري خسارته 1-2 أمام ألافيس)، نص مبتور «\نتظر»، و«الصيفي» غير وارد في المصدر
  'n6da11d9af4a57d': { title: 'ليفاندوفسكي: حقيقة عودته إلى بايرن وريال مدريد يستهدف دوناروما (جول)', rep: [['ذكرت شبكة تواصل الإخبارية ونشرت جول خبراً بعنوان', 'نقلت شبكة تواصل الإخبارية عن جول خبراً بعنوان'], ['يلعب اللاعب حالياً', 'يلعب ليفاندوفسكي حالياً'], ['أما في الجانب الآخر، فقد حقق الفريق فوزاً ساحقاً بنتيجة 4-0 على مضيفه ريال سوسيداد، وتواجه المباراة القادمة أمام أتلتيك بلباو', 'أما ريال مدريد فيواجه مضيفه أتلتيك بلباو'], ['\\نتظر', '\nتنتظر'], ['لسوق الانتقالات الصيفي.', 'لسوق الانتقالات.']], untag: [8560] },
  // إلتشي عادل رقمه (5 مباريات خارج أرضه بلا خسارة، والأطول 5 في 1968/1969) ولم يكسره، والعنوان «بفوزه» و«حاجز الصداع» غير صحيحين
  's87-10268-2026-12-05': { title: 'إلتشي بلا خسارة في 5 مباريات خارج أرضه ويعادل رقم 1968/1969', rep: [['حقق فريق إلتشي إنجازاً تاريخياً في الدوري الإسباني بتجاوز رقم قياسي قديم للفريق يرجع لستينيات القرن الماضي، وذلك بتحقيق سلسلة من المباريات خارج أرضه دون خسارة.', 'عادل فريق إلتشي أطول سلسلة له خارج أرضه دون خسارة في الدوري الإسباني، وهي 5 مباريات مسجلة منذ موسم 1968/1969.'], ['حقق فريق إلتشي إنجازاً تاريخياً ملفتاً للنظر في الدوري الإسباني، حيث نجح في تجاوز حاجز الصداع الذي عانى منه لسنوات طويلة، وذلك بتحقيق سلسلة من المباريات خارج أرضه دون أن تتوقف عن الحصول على نتيجة إيجابية.', 'يواصل فريق إلتشي نتائجه الإيجابية خارج أرضه في الدوري الإسباني دون خسارة.'], ['وهو رقم قياسي جديد للفريق تحقق هذا الموسم، متجاوزاً بذلك الرقم القياسي السابق الذي كان مسجلاً بـ 5 مباريات في موسم 1968/1969. وتشير الإحصائيات إلى أن هذه السلسلة هي الأطول في تاريخ النادي منذ بداية البيانات المتاحة.', 'معادلاً بذلك أطول سلسلة للفريق، وهي 5 مباريات في موسم 1968/1969.'], ['## إنجاز تاريخي', '## سلسلة خارج الأرض'], ['يأتي هذا الإنجاز', 'تأتي هذه السلسلة'], ['والحفاظ على هذا الرقم القياسي.', 'ولمحاولة الانفراد بالرقم القياسي.']] },
  'n5f9e49677a7414': { title: 'محمد صلاح: رئيس طرابزون سبور يكشف سر استيائه رغم تألقه' },
  'n454282a9591a0f': { title: 'رونالدو يسجل في مرمى القادسية لأول مرة ويقود النصر للفوز 1-0', rep: [['وتأتي هذه الأنباء وسط تقارير إعلامية تتناول مستقبله في ظل شائعات غير مؤكدة حول انتقالاته.', 'وانتهت المباراة بفوز النصر 1-0 يوم الجمعة 4 ديسمبر 2026.']] },
  'ndc1a13eeb8818a': { title: 'حارس الزمالك السابق: رحيل حسام حسن عن منتخب مصر مفاجأة وعلي ماهر الأنسب' },
  'nfd395a16288989': { title: 'جمال الشريف: ركلة جزاء الزمالك أمام مولودية الجزائر صحيحة' },
  // فحص ساعي 5 ديسمبر (18:40 مكة): الفيحاء فاز 3-1 على الفتح بعد تأخره (البيانات af1603090 والمصادر) لا «بثلاثية نظيفة»
  'n2a6575328de532': { title: 'الفيحاء يقلب تأخره أمام الفتح ويفوز 3-1 في دوري روشن', rep: [['بفوز الفيحاء بثلاثية نظيفة، مما أدى', 'بفوز الفيحاء 3-1، مما أدى']] },
  // مباراة مولودية الجزائر والزمالك أقيمت الجمعة 4 ديسمبر وفاز الزمالك 1-0 (af1647683)، فالعنوان «تسبق مواجهة» خاطئ، و«تحدي المرتقب» خطأ لغوي
  'n5352e8c58aed4f': { title: 'نجم الزمالك يتحدث عن هدفه الحاسم في شباك مولودية الجزائر (إرم نيوز)', rep: [
    ['مدرب مولودية الجزائر يؤكد جاهزيته لمواجهة الزمالك، بينما يعلق نجم الفريق المصري على هدفه الحاسم.', 'نجم الزمالك يعلق على هدفه الحاسم في فوز فريقه 1-0 على مولودية الجزائر، بعد تصريحات مدرب المولودية قبل اللقاء.'],
    ['## تحدي المرتقب\nأكد مدرب مولودية الجزائر', '## قبل اللقاء وبعده\nقبل المواجهة التي أقيمت يوم الجمعة 4 ديسمبر وانتهت بفوز الزمالك 1-0 خارج أرضه، أكد مدرب مولودية الجزائر']] },
  'n8eda875cbe5fed': { title: 'الزمالك يوجه خطاباً رسمياً للسفارة المصرية في الجزائر (شبكة تواصل)' },
  // عنوان المصدر «إصابة رحيمي قد تمنح الدوسري فرصة تاريخية»: لا «غياب» مؤكد ولا «فرصة للظهور»
  'n30bed47d7b6c08': { title: 'إصابة رحيمي قد تمنح الدوسري فرصة تاريخية في قمة الهلال والعين', rep: [['مما يمنح الدوسري فرصة ذهبية للظهور في المواجهة', 'مما قد يمنح الدوسري فرصة تاريخية في المواجهة']] },
  // فحص ساعي 5 ديسمبر (19:50 مكة): تولوز 0-2 باريس سان جيرمان (الجمعة 4 ديسمبر، الجولة 13)؛ المصدر لا يذكر «تفاوضاً»، ومباراة باريس القادمة أمام أستون فيلا أوروبياً
  'need5f657f82dd7': { title: 'باريس سان جيرمان وصفقة الـ100 مليون يورو: أنباء غير مؤكدة (الأهرام)', rep: [['حيث أشارت مصادر إعلامية إلى أن النادي الفرنسي يتفاوض لضم لاعب مقابل مبلغ يصل إلى 100 مليون يورو.', 'حيث تحدثت بوابة الأهرام عن صفقة بقيمة 100 مليون يورو دون تأكيد رسمي حتى الآن.'], ['حقق باريس سان جيرمان فوزاً ساحقاً في مباراة جمعته مع تولوز، وانتهت بنتيجة 2-0 لصالح الفريق الفرنسي.', 'فاز باريس سان جيرمان على مضيفه تولوز 2-0 مساء الجمعة 4 ديسمبر في الجولة 13 من الدوري الفرنسي.'], ['يستعد النادي لمواجهة باريس إف سي في المباراة التي ستقام في الأيام المقبلة', 'يستعد النادي لمواجهة أستون فيلا خارج أرضه في دوري أبطال أوروبا مساء الثلاثاء 8 ديسمبر، ثم يستقبل باريس إف سي في الدوري']] },
  // المصدران: وكيل ربيعة ومصدر بالأهلي «يكشفان الحقيقة» لا «تضارب»؛ مباراة العين القادمة آسيوية أمام الهلال قبل حتا
  'n2e14af8945f33b': { title: 'رامي ربيعة: وكيله ومصدر بالأهلي يكشفان حقيقة مفاوضات يناير', rep: [['تتضارب الأنباء حول إمكانية عودة رامي ربيعة إلى صفوف الأهلي خلال فترة الانتقالات الشتوية المقبلة.', 'كشف وكيل رامي ربيعة ومصدر في الأهلي حقيقة المفاوضات بشأن عودة اللاعب إلى الأهلي في يناير.'], ['وكانت آخر نتائج الفريق خسارة', 'وكانت آخر نتائجه في الدوري خسارة'], ['يستعد العين لخوض مباراته القادمة ضد حتا', 'يستعد العين لمواجهة الهلال في البطولة الآسيوية يوم الاثنين 7 ديسمبر، ثم يلاقي حتا في الدوري']] },
  // عنوان المصدر «رقم مميز يعزز شراكة فيليكس مع رونالدو في النصر»؛ مباراة النصر القادمة آسيوية أمام الغرافة قبل الشباب
  'n16ff096f846130': { title: 'جواو فيليكس ورونالدو: رقم مميز يعزز شراكتهما في النصر (شبكة تواصل)', rep: [['تتجه أنظار جماهير النصر نحو المواجهة القادمة للفريق ضد الشباب، والتي ستقام', 'يحل النصر ضيفاً على الغرافة في البطولة الآسيوية يوم الثلاثاء 8 ديسمبر، ثم يستقبل الشباب في الدوري في مباراة تقام']] },
  // «يوليو» اسم موقع (youlyou.com) لا الشهر؛ «سعي الفريق لتعزيز صفوفه» غير موجود في المصدر؛ مباراة الأهلي القادمة أفريقية أمام أسكو دي كارا
  'n7bc44b69bed369': { title: 'سفيان بنجديدة: عرض لتسويقه في يناير وترقب لموقف الأهلي', rep: [['في ظل تقارير عن تلقي عروض تسويقية للاعب. يأتي ذلك في وقت يسعى فيه الفريق لتعزيز صفوفه خلال فترة الانتقالات الشتوية.', 'بعد تقرير خاص عن عرض لتسويق اللاعب خلال فترة الانتقالات الشتوية في يناير.'], ['ذكرت تقارير صحفية صادرة في يوليو أن سفيان بنجديدة تلقى عرضاً للتسويق خلال فترة الانتقالات في يناير، مما يفتح الباب', 'ذكر موقع يوليو في تقرير خاص أن هناك عرضاً لتسويق سفيان بنجديدة خلال فترة الانتقالات في يناير، مما يفتح الباب'], ['شهدت نتائج الأهلي الأخيرة تذبذباً، حيث خسر', 'في آخر ثلاث مباريات له بالدوري، خسر الأهلي'], ['يستعد الأهلي لخوض مباراته القادمة أمام غزل المحلة', 'يحل الأهلي ضيفاً على أسكو دي كارا في البطولة الأفريقية يوم الأحد 6 ديسمبر، ثم يواجه غزل المحلة في الدوري']] },
  // النصر 1-0 القادسية (الجمعة 4 ديسمبر، الجولة 14): عنوان بالنتيجة، والنصر يلعب آسيوياً قبل الشباب
  'n33de98c8f7218b': { title: 'النصر 1-0 القادسية: فوز يعزز وصافة النصر وترقب لهدف رونالدو الألف', rep: [['يستعد النصر لمواجهة الشباب يوم السبت', 'يحل النصر ضيفاً على الغرافة في البطولة الآسيوية يوم الثلاثاء 8 ديسمبر، ثم يستقبل الشباب في الدوري يوم السبت'], ['بينما يلتقي القادسية مع الفتح', 'بينما يستقبل القادسية الفتح في الدوري']] },
  // فحص ساعي 5 ديسمبر (20:40 مكة): ريال مدريد فاز 4-0 خارج أرضه على ريال سوسيداد (الأربعاء 2 ديسمبر، tf5868239) لا «على ضيفه»، و«سوسيداس» خطأ إملائي
  'n7774a1dca42b13': { title: 'إندريك: ريال مدريد يرفض رحيله في الانتقالات الشتوية (شبكة تواصل)', rep: [['فوزاً كبيراً بنتيجة 4-0 على ضيفه ريال سوسيداس', 'فوزاً كبيراً بنتيجة 4-0 خارج أرضه على ريال سوسيداد'], ['وستواصل ريال مدريد مسيرتها في البطولات مستقبلاً بمواجهة', 'ويحل ريال مدريد ضيفاً على']] },
  // المصدر لا يذكر «عرضاً» من برشلونة ولا «سعياً لتعزيز الصفوف»
  'n3ff44d38f6400f': { rep: [['تفاصيل حول الموقف من عرض نادي برشلونة، في ظل سعي النادي الكتالوني لتعزيز صفوفه.', 'موقف أليساندرو باستوني من الانتقال إلى برشلونة.']] },
  // مباراة النصر القادمة آسيوية أمام الغرافة (الثلاثاء 8 ديسمبر) قبل استقبال الشباب في الدوري
  'n50020e14ecc7a8': { title: 'رونالدو يتحدث عن حلم الألف هدف وموقفه من اللعب مع نجله', rep: [['مواجهة النصر القادمة ستكون أمام الشباب يوم السبت، 12 ديسمبر', 'يحل النصر ضيفاً على الغرافة في البطولة الآسيوية يوم الثلاثاء 8 ديسمبر، ثم يستقبل الشباب في الدوري يوم السبت، 12 ديسمبر'], ['أوضح صاحب القرار فيما يتعلق بظرفية اللعب مع نجله', 'أوضح صاحب القرار في مسألة اللعب مع نجله']] },
  // نُشر بعد المباراة: بايرن ميونخ 1-0 بادربورن (الجمعة 4 ديسمبر، الجولة 12، af1575239) — العنوان «قبل مواجهة» قديم
  'n88c5f11af9a20c': { title: 'بايرن ميونخ 1-0 بادربورن: فوز في ميونخ رغم الغيابات (شبكة تواصل)' },
  // توحيد كتابة اسم فيديريكو فالفيردي
  'nd4fe1f5cd1b4d3': { rep: [['فيدريكو فالفيردي', 'فيديريكو فالفيردي']] },
  // فحص ساعي 6 ديسمبر 07:20 مكة: «منذ 1945/1946» بداية البيانات لا موسم الرقم، والرقمان القياسيان 33 و53 أكبر من السلسلتين الحاليتين
  's54-9823-2026-12-06': { title: 'بايرن ميونخ: 32 مباراة خارج أرضه بلا خسارة ويقترب من رقم 33', rep: [['وتشير البيانات المتاحة منذ 1945/1946 إلى أن هذه الأرقام هي الأطول في تاريخ النادي منذ ذلك الموسم.', 'وتغطي البيانات المتاحة المواسم منذ 1945/1946.']] },
  // رأي «محللين» غير موجود في المصدر
  'n768de759eb2119': { rep: [[' ويرى محللون أن هذه الأرقام قد تلعب دوراً في قرار اللاعب المستقبلي.', '']] },
  // فحص ساعي 6 ديسمبر 08:20 مكة: المصدر (المصري اليوم) عن صفقة سابقة لا شائعة جديدة، والقيعي الرئيس السابق لشركة الكرة بالأهلي لا لاعب، و«تسعى الأهلي لتحسين موقعه» مخترعة
  'n3e6e401b1e0115': { title: 'عدلي القيعي يكشف كواليس انتقال صلاح محسن إلى الأهلي بـ40 مليون جنيه', rep: [
    ['كشف اللاعب عدلي القيعي عن تفاصيل الانتقالات المتعلقة بصلاح محسن، وهو خبر لا يزال في حيز الشائعات غير المؤكدة، في حين تسعى الأهلي لتحسين موقعه في ترتيب الدوري.', 'كشف عدلي القيعي، الرئيس السابق لشركة الكرة بالنادي الأهلي، كواليس تعاقد الأهلي مع صلاح محسن مقابل 40 مليون جنيه، مؤكداً أن تدخل تركي آل الشيخ كان حاسماً في إتمام الصفقة (المصري اليوم).'],
    ['أثار خبر الانتقالات ضجة كبيرة في الأوساط الرياضية، حيث كشف اللاعب عدلي القيعي عن كواليس الانتقالات المتعلقة باللاعب صلاح محسن، مشيراً إلى نية انتقاله إلى صفوف نادي الأهلي. يُذكر أن هذه المعلومة لا تزال في مرحلة الشائعات ولم يتم تأكيدها رسمياً حتى الآن.', 'كشف عدلي القيعي، الرئيس السابق لشركة الكرة بالنادي الأهلي، في برنامج «في السنتر» عبر قناة صدى البلد، كواليس تعاقد الأهلي مع صلاح محسن مقابل 40 مليون جنيه، موضحاً أن نادي اللاعب حينها تمسك بهذا المبلغ رغم وجود عروض أخرى، وأن تركي آل الشيخ تحمّل الفارق المالي الذي لولاه لما أتم الأهلي الصفقة في ذلك التوقيت، بحسب صحيفة المصري اليوم.'],
    ['يتزامن هذا الخبر مع أداء صلاح محسن الموسمي الحالي، حيث يبلغ من العمر', 'وعلى صعيد موسمه الحالي، يبلغ صلاح محسن من العمر'],
    ['703 دقيقة', '703 دقائق']] },
  // فحص ساعي 6 ديسمبر 09:20 مكة: قصة بورنموث كررت «منذ 1888/1889» (بداية البيانات) كأنها بداية المسابقة، وقالت «تجاوزت حاجز الستة» و«يعادل» بينما السلسلة 6 انتصارات وهي نفسها رقمه القياسي المحقق هذا الموسم
  's47-8678-2026-12-06': { title: 'بورنموث: 6 انتصارات متتالية رقم قياسي له في الدوري ويسجل في 7 مباريات', rep: [
    ['حيث تجاوزت سلسلة انتصاراته المتتالية حاجز الستة مباريات، محققاً رقماً قياسياً يعادل أعلى رقم سجله في تاريخه منذ بداية المسابقات.', 'حيث حقق 6 انتصارات متتالية، وهي أطول سلسلة فوز له في الدوري وتحققت هذا الموسم.'],
    ['وهو رقم يُعد الأطول في تاريخ النادي منذ بداية المسابقات في موسم 1888/1889، حيث وصل الفريق إلى نفس الرقم القياسي المسجل في موسم 2026/2027.', 'وهي أطول سلسلة انتصارات له في الدوري، وتحققت هذا الموسم 2026/2027.'],
    ['يسعى الفريق للاستمرار في هذا الطوفان الفني في المباراة القادمة، حيث يترقب الجمهور هل سيتمكن من مواصلة السلسلة أم سيتوقف عند حاجز الرقم القياسي التاريخي.', 'يسعى الفريق في مباراته القادمة إلى تمديد سلسلة انتصاراته ورقمه القياسي.']] },
  // فحص ساعي 6 ديسمبر 10:20 مكة: خبر رونالدو نسب لإرم نيوز «ترقباً» و«تساؤلات» بينما المصدر يكشف موقفه عبر خالد المالك نائب رئيس النصر السابق من تجميد صلاحيات سيميدو وسيماو؛ عنوان أقوى
  'nd739b27e359335': { title: 'رونالدو وتجميد صلاحيات سيميدو وسيماو في النصر: المالك يكشف موقفه', rep: [
    ['كشفت تقارير صحفية عن موقف كريستيانو رونالدو تجاه القرارات الأخيرة داخل نادي النصر.', 'كشف خالد المالك، نائب رئيس نادي النصر السابق، موقف كريستيانو رونالدو من تجميد صلاحيات مواطنيه البرتغاليين سيميدو وسيماو في النادي.'],
    ['ذكرت إرم نيوز أن هناك حالة من الترقب حول رد فعل كريستيانو رونالدو بعد تجميد صلاحيات البرتغاليين في نادي النصر. يأتي هذا الكشف وسط تساؤلات حول تأثير هذه القرارات على استقرار الفريق في المرحلة الحالية.', 'ذكرت إرم نيوز أن خالد المالك، نائب رئيس نادي النصر السابق، كشف كواليس موقف كريستيانو رونالدو من أزمة تجميد صلاحيات مواطنيه البرتغاليين سيميدو وسيماو في النادي.'],
    [' وتترقب الجماهير مدى تأثير التطورات الإدارية الأخيرة على أداء الفريق في هذا اللقاء المرتقب.', '']] },
  // فحص ساعي 6 ديسمبر 10:20 مكة: خبر أحمد شريف وصفه بـ«التألق» ونسب للمصدرين «توجيهات في إطار سعي اللاعب» غير الواردة؛ المصدر عن حديث والده مع معتمد جمال حول مركزه وتأثير الانتقادات
  'n7c3206e76a44c3': { title: 'أحمد شريف: والده يكشف حديثه مع معتمد جمال بشأن مركزه في الزمالك', rep: [
    ['اللاعب يحظى باهتمام خاص في ظل مستوياته الأخيرة مع الفريق.', 'وتحدث عن تأثير الانتقادات عبر مواقع التواصل الاجتماعي على اللاعب.'],
    ['وبحسب ما ذكرته صحيفتا مصراوي والمصري اليوم، فإن هذه التوجيهات تأتي في إطار سعي اللاعب لتقديم أفضل مستوياته مع الزمالك.', 'وبحسب ما ذكرته صحيفتا مصراوي والمصري اليوم، تحدث الوالد أيضاً عن كواليس تغيير مركز نجله داخل الزمالك وتأثير الانتقادات عبر مواقع التواصل الاجتماعي عليه.']] },
  // فحص ساعي 6 ديسمبر 11:20 مكة: عنوان أقوى لخبر والد أحمد شريف (اسم النادي والمعسكر كما في صدى البلد)
  'n36f77bda02b901': { title: 'والد أحمد شريف نجم الزمالك يتوقع انضمامه لمعسكر منتخب مصر المقبل', rep: [] },
  // فحص ساعي 6 ديسمبر 11:20 مكة: خبر سيماكان وصف حضوره بـ«اللافت» وهو غير وارد في المصدر (الحضور قبل سفر النصر إلى الدوحة)؛ عنوان كما في المصدر
  'n2b3aae71829004': { title: 'محمد سيماكان يحضر ختام «قفز السعودية» قبل سفر النصر إلى الدوحة', rep: [
    ['سجل محمد سيماكان حضوراً لافتاً في ختام منافسات «قفز السعودية»، وذلك قبيل مغادرة بعثة نادي النصر إلى الدوحة.', 'حضر محمد سيماكان لاعب النصر ختام منافسات «قفز السعودية»، قبل سفر الفريق إلى الدوحة.'],
    ['## حضور لافت', '## حضور الختام'],
    ['وذلك في خطوة سبقت توجه الفريق إلى الدوحة لاستكمال استحقاقاته القادمة.', 'وذلك قبل سفر الفريق إلى الدوحة.']] },
  // فحص ساعي 6 ديسمبر (20:25 مكة): تشيلسي فاز 3-0 على أرضه على ليفربول (السبت 5 ديسمبر، af1557500) لا «على مضيفه»، و«تاريخياً» غير واردة في البيانات، والخبر شائعة تُنسب للمصدر
  'n3465af08bc86c7': { title: 'تشيلسي يستهدف كوندي وأرنولد لتدعيم الظهير الأيمن (شبكة تواصل)', rep: [['حقق تشيلسي فوزاً تاريخياً على مضيفه ليفربول بنتيجة 3-0', 'حقق تشيلسي فوزاً على ضيفه ليفربول بنتيجة 3-0'], ['وتستعد تشيلسي لمواجهة مانشستر سيتي في مباراة قادمة يوم', 'ويستعد تشيلسي لمواجهة مضيفه مانشستر سيتي يوم']] },
  // فحص ساعي 6 ديسمبر (22:20 مكة): تقوية عنوانين — ذكر الفريقين في خبر الهلال والعين، والنتيجة (أتلتيك بلباو 1-1 ريال مدريد، af1570474) في خبر التعادل
  'nda48e489829d84': { title: 'الهلال ضد العين: إنزاجي يوضح موقف واتكينز ومدرب العين يتحدى', rep: [] },
  'n47cb92a62829cf': { title: 'أتلتيك بلباو 1-1 ريال مدريد: تعادل يزيد معاناة الملكي في الليغا', rep: [] },
  // فحص ساعي 7 ديسمبر (01:20 مكة): عنوان أقوى للبحث يذكر التصريح الفعلي الوارد في الخبر (أفضل من بونو، لا يحلم بالعمل في الأهلي)
  'n901455cf6bc7de': { title: 'عصام الحضري يرى نفسه أفضل من بونو ولا يحلم بالعمل في الأهلي', rep: [] },
  // فحص ساعي 7 ديسمبر (02:30 مكة): عنوان شائعة كريستيانو جونيور منسوب للمصدر مع ذكر ريال مدريد والنصر، وتصحيح «أفادت شبكتي» إلى «شبكتا»؛ وعنوان مولودية الجزائر يذكر سبب الاحتجاج (الخسارة أمام الزمالك)
  'n89c8f8c3f1ae3a': { title: 'كريستيانو جونيور: ريال مدريد وأندية أوروبية تنافس النصر على ضمه (إرم نيوز)', rep: [['أفادت شبكتي وين وين وتواصل الإخبارية', 'أفادت شبكتا وين وين وتواصل الإخبارية']] },
  'n3a0f512a0df0d3': { title: 'جماهير مولودية الجزائر تطالب برحيل الإدارة بعد الخسارة أمام الزمالك', rep: [] },  // فحص ساعي 7 ديسمبر (09:20 مكة): خبر الزمالك والإسماعيلي قلب نتائج الزمالك الأخيرة (فاز على الجونة 2-1 خارج أرضه وعلى المقاولون العرب 2-1 وعلى بترول أسيوط 1-0 حسب تيفو) ووصفه بـ«يتصدر» وهو ثانٍ، مع نسبة الشائعة لمصدرها
  'naaf63c5541dce6': { title: 'شائعة: جون إدوارد ينقض على نجم الزمالك للإسماعيلي (إرم نيوز)', rep: [['فيما يتصدر القلعة البيضاء ترتيب الدوري المصري الممتاز.', 'فيما يحتل الزمالك المركز الثاني في الدوري المصري الممتاز.'], ['يتصدر نادي الزمالك ترتيب الدوري المصري الممتاز حالياً بالمركز الثاني', 'يحتل نادي الزمالك المركز الثاني في الدوري المصري الممتاز حالياً'], ['7 انتصارات و1 تعادل و1 خسارة', '7 انتصارات وتعادل وخسارة'], ['وتشهد الأجواء في القلعة البيضاء تراجعاً ملحوظاً في آخر المباريات، حيث خسر أمام الجونة 1-2، ثم تعادل مع المقاولون العرب 1-2، وفاز على بترول أسيوط بنتيجة 0-1.', 'وفاز الزمالك في آخر ثلاث مباريات له في الدوري: على الجونة 2-1 خارج أرضه، وعلى المقاولون العرب 2-1 على أرضه، وعلى بترول أسيوط 1-0 خارج أرضه.'], ['وتتواصل الأجواء مع استعداد الزمالك', 'ويستعد الزمالك'], ['في خبر يُعد حالياً شائعاً غير مؤكد', 'في خبر يبقى شائعة غير مؤكدة']] },
  // فحص ساعي 7 ديسمبر (19:30 مكة): حروف لاتينية داخل النص العربي في خبر حصة ليفربول (أسماء الشركات واختصار فينواي) — تعريبها
  'k-1ad577556d2ee9a5': { title: 'ليفربول يعلن الموافقة على بيع حصة أقلية لتحالف يضم جيف بيزوس', rep: [['صندوق K5 Sports الاستثماري', 'صندوق «كيه 5 سبورتس» الاستثماري'], ['شركة EE Capital،', 'شركة «إي إي كابيتال»،'], ['مجموعة فينواي الرياضية (FSG) المالك', 'مجموعة فينواي الرياضية المالك']] },
  // فحص ساعي 7 ديسمبر (23:20 مكة): سنة خاطئة (2025) لمباريات نوفمبر وأكتوبر 2026 في خبر الأهلي السعودي؛ «تستعد الفريق» وكلمة «الصيفي» غير الواردة في عنوان المصدر بخبر تشيلسي؛ «RMC» بحروف لاتينية في خبر إنريكي؛ عناوين منسوبة للمصدر
  'n6d11542245d094': { title: 'إيبانيز يغيب عن مواجهة الأهلي الآسيوية وعودة سعيد باعطية (365 سكورز)', rep: [['يوم السبت 28 نوفمبر 2025', 'يوم السبت 28 نوفمبر 2026'], ['يوم الجمعة 20 نوفمبر 2025', 'يوم الجمعة 20 نوفمبر 2026'], ['يوم الجمعة 30 أكتوبر 2025', 'يوم الجمعة 30 أكتوبر 2026'], ['يستعد الفريق لمواجهة الاتحاد ضد الأهلي يوم', 'يستعد الأهلي لمواجهة مضيفه الاتحاد يوم']] },
  'n34a2951fd2a3ca': { title: 'ألونسو يطالب تشيلسي بضم لاعب سابق في ريال مدريد (365 سكورز)', rep: [['لسوق الانتقالات الصيفي القادم', 'قبل سوق الانتقالات'], ['وتستعد الفريق لمواجهة', 'ويستعد الفريق لمواجهة']] },
  'k-c86f0c97e9320dcd': { title: 'لويس إنريكي: باريس سان جيرمان لن يعوض المصابين بالميركاتو الشتوي', rep: [['إذاعة RMC سبورت الفرنسية', 'إذاعة «آر إم سي سبورت» الفرنسية']] },
  'n48eed59bf7ca4b': { title: 'إبراهيم المصري: الأهلي يدرس تجديد عقد قائد فريق اليد حتى 2030 (الشروق)', rep: [] },
  // فحص ساعي 8 ديسمبر (03:30 مكة): ضمير ملتبس في خبر غيهي يوحي بأن المدافع هو من انضم، والمقصود انضمام أنتوني جوردون (حسب نص كووورة)
  'k-b344ba8ea14fac28': { title: 'مارك غيهي قبل برشلونة ومانشستر سيتي: كنت أتمنى مواجهة لامين يامال', rep: [['معبراً عن سعادته بانضمامه إلى نادٍ بهذا الحجم', 'معبراً عن سعادته بانضمام جوردون إلى نادٍ بهذا الحجم']] },
  // فحص ساعي 12 ديسمبر (01:45 مكة): عنوان عام بلا الرقم في خبر ساسولو
  's55-7943-2026-12-12': { title: 'ساسولو يعادل أطول سلسلة بلا فوز في تاريخه: 9 مباريات', rep: [] },
  // «أعلن ريال مدريد رسمياً عودة فالفيردي بعد غياب أشهر» غير وارد: الشرق الأوسط عن مخاوف إصابته، وتواصل عن عودة «نجم» غير مسمّى؛ وعنوانان فرعيان بلا تنسيق
  'n7475813fb3f4a3': { title: 'فيديريكو فالفيردي: إصابته تثير مخاوف ريال مدريد (الشرق الأوسط)', rep: [['أعلن نادي ريال مدريد رسمياً عن عودة نجمه فالفيردي للتدريبات الجماعية، في خطوة تعتبر استئنافاً لمسيرته الكروية بعد غياب دام لأشهر. وتأتي هذه العودة في وقت تشغل فيه إصابة اللاعب المخاوف لدى الجماهير والجهاز الطبي للنادي الملكي.', 'ذكرت صحيفة الشرق الأوسط أن إصابة فيديريكو فالفيردي تثير المخاوف في ريال مدريد، بينما نقلت شبكة تواصل الإخبارية عودة أحد نجوم الفريق إلى التدريبات بعد غياب دام لأشهر.'], ['التفاصيل\n\nذكرت', '## التفاصيل\nذكرت'], ['الأرقام والنتائج\n\nويحتل', '## الأرقام والنتائج\nويحتل']] },
  // حروف لاتينية (Elsport وakhbaralyawm.com) داخل النص، وملخص مبهم «مرحلة الخبر»
  'nd56aa08e0026d3': { title: 'أتلتيكو وإشبيلية ينضمان إلى بلباو في مواجهة ريال مدريد (تقارير)', rep: [['بحسب موقعي Elsport وakhbaralyawm.com', 'بحسب موقعي السبورت وأخبار اليوم'], ['شهدت الأخبار الرياضية مؤخراً تفاصيل حول مشاركة فريقين إسبانيين في مواجهة ضخمة أمام ريال مدريد، إلا أن مرحلة الخبر لا تزال غير مؤكدة.', 'ذكر موقعا السبورت وأخبار اليوم أن أتلتيكو مدريد وإشبيلية ينضمان إلى أتلتيك بلباو في مواجهة أمام ريال مدريد، والخبر لم يتأكد رسمياً بعد.']] },
  // «أليانز رودس» ليس ملعب أرسنال (ملعبه الإمارات) — عبارة مخترعة؛ وعنوان مبالغ «صدمة»
  'n3324dce17c7f8c': { title: 'أرسنال: فيردي يغادر المباراة مصاباً قبل مواجهة بورنموث (تواصل)', rep: [['وتشهد الأجواء في أليانز رودس تذبذباً مؤخراً', 'وتشهد نتائج الفريق تذبذباً مؤخراً'], ['أرسنال يتعرض لخبر عاجل يقلب موازين الأمور قبل مواجهة قادمة، حيث غادر', 'ذكرت شبكة تواصل الإخبارية أن أرسنال تلقى خبراً سيئاً قبل مواجهة بورنموث، بعدما غادر']] },
  // ملخص مضطرب («ينهي مشواره في سوق الانتقالات الصيفية»)، و«ينتقل النادي خطوة واحدة قبل حسم الصفقة»، و«تسديدة حاسمة» صوابها تمريرة حاسمة
  'nfee5e019626351': { title: 'أليكس سكوت: تشيلسي يقترب من ضمه من بورنموث بـ119 مليون يورو (تقارير)', rep: [['تشيلسي ينهي مشواره في سوق الانتقالات الصيفية القادم بصفقة ضخمة لصالح لاعب بورنموث', 'ذكر موقع 365 سكورز وشبكة تواصل الإخبارية أن تشيلسي يقترب من ضم أليكس سكوت لاعب بورنموث مقابل 119 مليون يورو في إطار اتفاق مبدئي.'], ['ينتقل النادي الأزرق خطوة واحدة قبل حسم الصفقة', 'بات النادي الأزرق على بعد خطوة واحدة من حسم الصفقة'], ['وتسديدة حاسمة واحدة', 'وتمريرة حاسمة واحدة']] },
  // «صفوف نادي فنربخشة تتصدر الموقف» عبارة بلا معنى
  'n524336f7e689db': { title: 'ميلان سكرينيار: فرص للانتقال إلى دوري روشن وموقف فنربخشة (تواصل)', rep: [['كما أن صفوف نادي فنربخشة تتصدر الموقف فيما يتعلق باللاعب', 'مع الإشارة إلى موقف ناديه فنربخشة من رحيله'], ['في وقت تتصدر فيه صفوف فنربخشة الموقف', 'مع الإشارة إلى موقف ناديه فنربخشة']] },
  // تسلسل زمني خاطئ لمباريات برشلونة («قبل أن يفوز... 9 نوفمبر» وهي الأقدم)، و«فوزاً صعباً» لنتيجة 5-1، و«ورغم ذلك» بلا مقابل، و«واحدة خسارة»
  'naa9c935f14af50': { title: 'برشلونة يعدّل خططه في الميركاتو الشتوي بسبب جيرارد مارتن (تواصل)', rep: [['جمع خلالها 15 فوزاً وواحدة خسارة. ورغم ذلك، حقق الفريق', 'جمع خلالها 15 فوزاً وخسارة واحدة. وحقق الفريق'], ['حيث فاز على ضيفه فياريال 3-2 في الأحد 22 نوفمبر، ثم خاض فوزاً صعباً على مضيفه ديبورتيفو لاكورونيا 5-1 في الأحد 29 نوفمبر، قبل أن يفوز خارج أرضه على أتلتيكو مدريد 2-1 في الاثنين 9 نوفمبر.', 'إذ فاز خارج أرضه على أتلتيكو مدريد 2-1 يوم الاثنين 9 نوفمبر، ثم على ضيفه فياريال 3-2 يوم الأحد 22 نوفمبر، وعلى مضيفه ديبورتيفو لاكورونيا 5-1 يوم الأحد 29 نوفمبر.']] },
  // «حادث سير» والمصدران عن احتراق السيارة، و«كان يركز على تحضير نفسه» و«يعمل على تقديم أداء متميز» إضافات مخترعة، و«نجاحه» صوابها نجاته
  'n22a7a4568bf505': { title: 'مهند لاشين لاعب بيراميدز ومنتخب مصر ينجو من احتراق سيارته', rep: [['نجح اللاعب في البقاء على قيد الحياة بعد حادث احتراق سيارته، في وقت يعمل فيه على تقديم أداء متميز في مسيرته الاحترافية.', 'نجا مهند لاشين لاعب بيراميدز ومنتخب مصر من حادث احتراق سيارته، بحسب التلفزيون العربي وجريدة القدس.'], ['من حادث سير مروع شمل احتراق سيارته', 'من حادث احتراق سيارته'], ['على نجاحه من حادث', 'نجاته من حادث'], [' قبل مواجهة فريقه بتروجيت التي أجريت في وقت سابق من الأسبوع، كان اللاعب يركز على تحضير نفسه للمباريات القادمة.', '']] },
  // سجل مانشستر يونايتد «فوزان وتعادلان وخسائر سبع» = 11 مباراة لا 14 ولا 11 نقطة؛ ومقال موندو عن محاكمة نابولي بتهمة تزوير محاسبي في صفقة أوسيمين لا «الجانب القانوني للاعب»
  'ncfd68a2c5bd011': { title: 'فكتور أوسيمين يريد الدوري الإنجليزي ومانشستر يونايتد ضمن خياراته', rep: [[' (فوزان وتعادلان وخسائر سبع)', ''], ['في حين تناولت صحيفة "موندو ديبورتيفو" الجانب القانوني للاعب في نابولي', 'في حين ذكرت صحيفة "موندو ديبورتيفو" أن نابولي سيُحاكم بتهمة تزوير محاسبي في صفقة ضم اللاعب'], ['وقد شهدت الفريق', 'وقد شهد الفريق'], ['قبل أن تعادل مع', 'قبل أن يتعادل مع']] },
  // فحص ساعي 12 ديسمبر 02:30 مكة: «تصريحات حصرية» غير واردة في المصادر، وأخطاء نحوية («15 فوز»، «وتجري أحدث نتائج»)
  'n03f48d26faf7d3': {title: "لامين يامال يكشف سر العلم المغربي على حذائه وارتباطه بجذوره", rep: [["في تصريحات حصرية نشرتها وسائل الإعلام", "في تصريحات نقلتها وسائل الإعلام"], ["يتصدر فريقه الدوري الإسباني الترتيب", "يتصدر فريقه ترتيب الدوري الإسباني"], ["15 فوز وخسارة واحدة", "15 فوزاً وخسارة واحدة"], ["وتجري أحدث نتائج برشلونة فوزاً", "وجاءت أحدث نتائج برشلونة فوزاً"]]},
  // فحص ساعي 12 ديسمبر 02:30 مكة: العنوان «رئيس النادي» ملتبس (رئيس غزل المحلة لا الأهلي)، و«يتربع» على المركز 13، و«ثم» لنتيجة أقدم
  'n30f8feda513cd9': {title: "الأهلي وغزل المحلة: غياب لاعب عن المران ورئيس الغزل يثق رغم 4 إصابات", rep: [["يتربع الفريق على المركز الثالث عشر", "يحتل الفريق المركز الثالث عشر"], ["3 انتصارات و1 تعادل و5 خسائر", "3 انتصارات وتعادل واحد و5 خسائر"], ["ثم على مضيفه أبو قير للأسمدة", "وقبلها على مضيفه أبو قير للأسمدة"]]},
  // فحص ساعي 12 ديسمبر 02:30 مكة: الملخص يقول «نظافة الشباك» والسلسلة عدم خسارة، و«الملاعب الأجنبية» صوابها ملاعب المنافسين
  's87-10268-2026-12-10': {title: "إلتشي يعادل رقمه التاريخي: 5 مباريات متتالية خارج أرضه دون هزيمة", rep: [["نجح في الحفاظ على نظافة الشباك لخمس مباريات متتالية خارج أرضه", "نجح في تفادي الهزيمة في خمس مباريات متتالية خارج أرضه"], ["حقق اللاعبون السلسلة الثانية لخمس مباريات متتالية دون خسارة، وهو إنجاز يُعدّ الأطول في تاريخ النادي منذ بداية البيانات المتاحة، حيث تم تسجيل الرقم القياسي في موسم 1968/1969.", "وبلغ الفريق خمس مباريات متتالية خارج أرضه دون خسارة، ليعادل أطول سلسلة من هذا النوع للنادي في البيانات المتاحة، والمسجلة في موسم 1968/1969."], ["تجاوز عقبات الملاعب الأجنبية", "تجاوز عقبات ملاعب المنافسين"]]},
  // فحص ساعي 12 ديسمبر 02:30 مكة: «تضعه في موقف صعب أمام الرقم» عكس المعنى (32 مباراة والرقم 33)، وعنوان عام بلا الرقم
  's54-9823-2026-12-10': {title: "بايرن ميونخ يقترب من رقمه القياسي: 32 مباراة خارج أرضه دون خسارة", rep: [["تضع الفريق في موقف صعب أمام الرقم القياسي التاريخي في سلسلة عدم الخسارة", "تقرّب الفريق من رقمه القياسي التاريخي في سلسلة عدم الخسارة خارج أرضه"], ["تضع الفريق في موقف صعب أمام الرقم القياسي التاريخي.", "تقرّب الفريق من رقمه القياسي التاريخي."]]},
  // فحص ساعي 12 ديسمبر 02:30 مكة: العنوان «99 مباراة متتالية في موسم 2026/2027» مستحيل (السلسلة تمتد عبر مواسم)
  's536-101918-2026-12-10': {title: "النصر يسجل في 99 مباراة متتالية بدوري روشن في سلسلة قياسية", rep: [["يحقق رقماً تاريخياً في الموسم الحالي 2026/2027، حيث يسجل في 99 مباراة متتالية", "يواصل سلسلة تاريخية بالتسجيل في 99 مباراة متتالية"], ["## رقم تاريخي في موسم 2026/2027", "## سلسلة تهديفية تاريخية"], ["في الموسم الحالي 2026/2027، حيث نجح في تسجيل الأهداف في 99 مباراة متتالية", "بعدما وصل إلى التسجيل في 99 مباراة متتالية"], ["حيث يُحتفظ الفريق بهذا الرقم القياسي دون أن يُعاد تدوينه أو تجاوزه في أي موسم سابق", "ولم يبلغها الفريق في أي موسم سابق"]]},
  // فحص ساعي 12 ديسمبر 02:30 مكة: عنوان يبدأ بأسماء المصادر لا الناديين
  'ne4cd71a138704e': {title: "الاتحاد ضد الأهلي: تقارير عن إصابة لاعب الاتحاد وغياب التيفو"},
  // فحص ساعي 12 ديسمبر 02:30 مكة: «التزام النادي» والمقصود الاتحاد السعودي، واسم موقع بحروف لاتينية
  'nebc5f4aef885a7': {rep: [["التزام النادي بالتطور الرياضي", "التزام الاتحاد بالتطور الرياضي"], ["كما ذكرت \"alsaudi.news\"", "كما ذكر موقع «السعودي نيوز»"]]},
  // فحص ساعي 12 ديسمبر 02:30 مكة: العنوان يجزم برحيل فينيسيوس والمصدر يقول «قد»، و«يتصدر المركز الثاني»
  'n96e10fce005794': {title: "فينيسيوس جونيور قد يرحل إلى أرسنال بحسب شبكة تواصل الإخبارية", rep: [["يتصدر النصر المركز الثاني", "يحتل النصر المركز الثاني"]]},
  // فحص ساعي 12 ديسمبر 03:30 مكة: ملخص مضطرب، وتوحيد «أرسنال»، و«تستعد أرسنال»
  'n828bd7771557b5': {title: "مارتن زوبيميندي يعود إلى أرسنال قبل مواجهة ريال مدريد", rep: [["ما يواجه تحديات فريقه أمام ريال مدريد بعد غياب ساكا، في ظل ترتيب الفريق صاحب الصدارة في الدوري الإنجليزي.", "قبل مواجهة ريال مدريد في ظل غياب ساكا، فيما يتصدر أرسنال الدوري الإنجليزي."], ["آرسنال", "أرسنال"], ["تستعد أرسنال", "يستعد أرسنال"]]},
  // فحص ساعي 12 ديسمبر 03:30 مكة: عنوان وملخص عامّان لا يذكران موضوع تقرير يلاكورة، و«0 تعادل»
  'n077e89a6959d71': {title: "حمزة عبد الكريم: كيف حرمته الإصابة من فرصة مع برشلونة؟ (يلاكورة)", rep: [["الإصابات تظل العامل المحوري في تحديد مسار الموسم الرياضي، وتحديداً في الأندية الكبرى، حيث أثار مقال نشرته وسائل الإعلام اهتماماً واسعاً حول تأثير الإصابة على فرص اللاعب الشاب في الفريق الكتالوني.", "يرى تقرير تحليلي لموقع يلاكورة أن الإصابة حرمت حمزة عبد الكريم من فرصة ذهبية مع برشلونة، في وقت يؤدي فيه رافينيا دور المهاجم الوهمي، والفريق يتصدر الدوري الإسباني."], ["13 فوزاً و0 تعادل وخسارة واحدة", "13 فوزاً وخسارة واحدة دون أي تعادل"], ["تتواصل سلسلة المباريات الجدية، حيث يواجه", "وفي المباراة المقبلة يواجه"]]},
  // فحص ساعي 12 ديسمبر 03:30 مكة: عنوان مكرر لخبر 10 ديسمبر، و«يجمع على 5 مباريات»
  's87-10268-2026-12-09': {title: "إلتشي يعادل رقم موسم 1968/1969: 5 مباريات خارج أرضه بلا خسارة", rep: [["الفريق يجمع حالياً على 5 مباريات بلا خسارة", "خاض الفريق حتى الآن 5 مباريات متتالية خارج أرضه بلا خسارة"], ["سجل 5 مباريات خارج أرضه دون خسارة", "خاض 5 مباريات متتالية خارج أرضه دون خسارة"]]},
  // فحص ساعي 12 ديسمبر 03:30 مكة: خطأ نحوي
  'n0c1eb717c2997e': {rep: [["وتستعد الفريق", "ويستعد الفريق"]]},
  // فحص ساعي 12 ديسمبر 03:30 مكة: عنوان طويل، «نجى»، و«مواجهة مقررة للتصدر» غير واردة في البيانات
  'n5c808c191e9cc8': {title: "باريس سان جيرمان ينجو من الهزيمة وبايرن ميونخ يخسر على أرضه (تقارير)", rep: [["نجى بصعوبة", "نجا بصعوبة"], ["في مواجهة مقررة للتصدر.", "في الدوري الفرنسي."]]},
  // فحص ساعي 12 ديسمبر 03:30 مكة: السلسلة «عدم خسارة» خارج الأرض لا «انتصارات»، و«رقمين» مع ذكر رقم واحد، و«يتصدر قائمة الفرق» غير وارد
  's54-9823-2026-12-09': {title: "بايرن ميونخ: 32 مباراة متتالية خارج أرضه دون خسارة في الدوري الألماني", rep: [["معادلاً أرقاماً قياسية تاريخية في السلسلات المتعلقة بالنتائج.", "مقترباً من رقمه القياسي في سلسلة عدم الخسارة خارج أرضه."], ["فريق بايرن ميونخ يسجل حالياً رقمين مميزين قبل مواجهته القادمة، حيث يتصدر قائمة الفرق التي لم تخسر مباريات خارج أرضها في الدوري الألماني، بفضل سلسلة امتدت لـ 32 مباراة دون خسارة.", "ويخوض بايرن ميونخ مواجهته القادمة بسلسلة امتدت إلى 32 مباراة متتالية خارج أرضه دون خسارة في الدوري الألماني."]]},
  // فحص ساعي 12 ديسمبر 03:30 مكة: العنوان «التفاصيل» (عنوان قسم)، ملخص مبتور، «سجلت البطاقة الحمراء خسارة»، تعادل بلباو يوم الأحد 6 ديسمبر (af1570474) لا الاثنين وبعد الفوز على سوسيداد (2 ديسمبر) لا قبله
  'nbe9f51de8de11f': {title: "جوزيه مورينيو يهاجم الحكام بعد تعثر ريال مدريد (الخليج)", rep: [["، فيما ذكرت شبكة تواصل الإخبارية أن المدرب يقع في مأزق مع لجنة الحكام. وفي سياق آخر، ذكرت كووورة", "، فيما ذكرت شبكة تواصل الإخبارية أن المدرب يقع في مأزق مع لجنة الحكام."], ["12 فوزاً وتعادلاً واحداً وخسارة ثلاث. سجلت البطاقة الحمراء خسارة فريقه أمام ضيفه ألافيس (1-2) على أرضه يوم الأحد 29 نوفمبر، قبل أن يتعادل مع مضيفه أتلتيك بلباو (1-1) خارج أرضه يوم الاثنين 6 ديسمبر، ثم يفوز على مضيفه ريال سوسيداد (4-0) خارج أرضه يوم الأربعاء 2 ديسمبر.", "12 فوزاً وتعادلاً واحداً وثلاث خسارات. خسر الفريق أمام ضيفه ألافيس (1-2) على أرضه يوم الأحد 29 نوفمبر، ثم فاز على مضيفه ريال سوسيداد (4-0) خارج أرضه يوم الأربعاء 2 ديسمبر، قبل أن يتعادل مع مضيفه أتلتيك بلباو (1-1) خارج أرضه يوم الأحد 6 ديسمبر."], ["\n\nماذا بعد؟\n\n", "\n\n"]]},
  // فحص ساعي 12 ديسمبر 04:30 مكة: «Bulinews» بحروف لاتينية
  'k-bc6870cd6ef711e9': { rep: [['ونقله موقع Bulinews', 'ونقله موقع بولينيوز']] },
  // فحص ساعي 12 ديسمبر 04:30 مكة: برشلونة 15 فوزاً وخسارة واحدة (45 نقطة من 16) بلا تعادل، و«Barca Academy» بحروف لاتينية
  'nb530b8886c3f90': { rep: [['فاز فيها في 15 مباراة وتعادل في واحدة وخسر واحدة', 'فاز فيها في 15 مباراة وخسر واحدة'], ['باسم "Barca Academy"', 'باسم «أكاديمية برشلونة»']] },
  // فحص ساعي 12 ديسمبر 04:30 مكة: الخبر عن منتخب الروبوت لا منتخب كرة القدم — توضيح العنوان وإزالة وسم منتخب السعودية
  'n4d42a11f104b71': { title: 'المنتخب السعودي للروبوت يحصد 5 ميداليات في الأولمبياد العالمي 2026', rep: [['حقق المنتخب السعودي إنجازاً', 'حقق المنتخب السعودي للروبوت إنجازاً'], ['أن المنتخب السعودي نجح', 'أن المنتخب السعودي للروبوت نجح']], untag: [7795] },
  // فحص ساعي 12 ديسمبر 04:30 مكة: «VAR» بحروف لاتينية، وعصام عبد الفتاح (رئيس لجنة الحكام) نُسب خطأً إلى لاعب باسم «عبد الفتاح»
  'nc0812187ca3b24': { rep: [['تقنية الـVAR', 'تقنية الفار'], ['تقنية VAR', 'تقنية الفار']], card: { player: null }, untag: [1997213] },
  // فحص ساعي 12 ديسمبر 04:30 مكة: عنوان معاينة لا يذكر الموعد
  'n3d02f7afdab7c3': { title: 'بني ياس ضد شباب الأهلي: موعد المباراة ومعاينة دوري أدنوك للمحترفين' },
  // فحص ساعي 12 ديسمبر 04:30 مكة: عنوان مبهم، والخبر عن الزمالك المصري نُشر في قسم الدوري الأردني (مطابقة «سحاب» داخل «انسحاب»)
  'n3a00b0db8e60b9': { title: 'الزمالك: قرار مفاجئ وانسحاب يربكان حسابات النادي (تواصل)', region: 'egypt' },
  // فحص ساعي 12 ديسمبر 06:35 مكة: عنوان يبدأ باسم اللاعب
  'k-7865875eb8b4cbf2': { title: 'كيليان مبابي يطمح للكرة الذهبية بعد وصافة هاري كين بفارق 28 نقطة' },
  // فحص ساعي 12 ديسمبر 06:35 مكة: مايكل أوليسي مولود 12 ديسمبر 2001 فعمره 25 عاماً يوم نشر الخبر
  'k-8246e0538e5ab34f': { rep: [['يرتبط أوليسي (24 عاماً)', 'يرتبط أوليسي (25 عاماً)']] },
  // فحص ساعي 12 ديسمبر 07:20 مكة: عنوان يبدأ باسم المدرب، و«النقانق» ليس لقباً لبرشلونة
  // فحص ساعي 12 ديسمبر 09:20 مكة: «Hansi Flick» بحروف لاتينية في العنوان والنص، وترتيب قديم (39 نقطة من 14) والصحيح 45 نقطة من 16 (15 فوزاً وخسارة) — جدول API-Football وكاتاداتا عن الجدول الرسمي، وبرشلونة هو الضيف في ملقا (af1570489)
  'n8b7d27d505a4e5': { title: 'هانز فليك يتريث في ملف تجديد عقده مع برشلونة (دونغ تشيو دي)', rep: [['Hansi Flick', 'هانز فليك'], ['يحتل برشلونة المركز الأول في الدوري الإسباني برصيد 39 نقطة بعد 14 مباراة، حقق خلالها 13 فوزاً وخسر مباراة واحدة دون تحقيق أي تعادل.', 'يتصدر برشلونة الدوري الإسباني برصيد 45 نقطة بعد 16 مباراة، حقق خلالها 15 فوزاً وخسر مباراة واحدة دون أي تعادل.'], ['يلتقي ملقا ضد برشلونة يوم', 'يحل برشلونة ضيفاً على ملقا في الدوري الإسباني يوم']] },
  'n6bebf7ff62482c': { title: 'هانز فليك: تسريبات تحذر برشلونة من التسرع في تجديد عقده (تواصل)', rep: [['سجلت "النقانق" نتائج', 'سجل برشلونة نتائج'], ['سجلت «النقانق» نتائج', 'سجل برشلونة نتائج']] },
  // فحص ساعي 12 ديسمبر 07:20 مكة: أرقام النصيري من تيفو متأخرة (توقف المزوّد)؛ كووورة: 10 أهداف في الدوري ويتقاسم المركز الثاني
  'n3e8e8fb464cf70': { title: 'يوسف النصيري: مدرب الاتحاد ينس فيسينغ يوضح سبب غيابه (كووورة)', rep: [['كشف فيسينج', 'كشف المدرب ينس فيسينغ'], ['ذكر موقع كووورة أن فيسينج', 'ذكر موقع كووورة أن مدرب الاتحاد ينس فيسينغ'], ['حيث سجل 8 أهداف خلال 710 دقيقة لعب، دون تقديم أي تمريرة حاسمة، محققاً معدل تقييم بلغ 7.19.', 'وقد وصل إلى 10 أهداف في دوري روشن ليتقاسم المركز الثاني في ترتيب الهدافين بحسب كووورة.']] },
  // فحص ساعي 12 ديسمبر 11:20 مكة: «خسر أمام غزل المحلة 1-2» خطأ — الأهلي فاز 2-1 في المحلة الخميس 10 ديسمبر (مصراوي والنهار)، و«تراجع الأهلي» غير وارد، و«الصيفية» تناقض «يناير» في النص
  'n878ab0d4887ebb': { title: 'أشرف داري: الأهلي يرفض رحيله في الانتقالات (اليوم السابع)', rep: [['خلال فترة الانتقالات الصيفية القادمة', 'خلال فترة الانتقالات المقبلة'], ['وتأتي هذه الأخبار في خضم تراجع الأهلي في الآونة الأخيرة، حيث خسر أمام غزل المحلة بنتيجة 1-2 في المباراة التي أقيمت يوم الخميس الماضي.', 'وتأتي هذه الأخبار بعد فوز الأهلي على مضيفه غزل المحلة 2-1 يوم الخميس الماضي في الدوري المصري.'], ['يظهر أداء داري هذا الموسم بطءاً ملحوظاً حيث سجل', 'سجل داري هذا الموسم']] },
  // فحص ساعي 13 ديسمبر 05:20 مكة: ملخص مارسيليا عنوان فرعي «## …»، وأقواس الموسم، و«الأطول منذ بداية البيانات» يناقض الرقم القياسي، و«تقليص الفارق مع المناطق الأوروبية» غير صحيح (مارسيليا ثانٍ)
  's53-8592-2026-12-13': { title: 'مارسيليا يسجل في 8 مباريات متتالية بالدوري الفرنسي', rep: [['## استمرار في الإبداع الهجومي', 'مارسيليا سجّل في كل مبارياته الثماني الأخيرة بالدوري الفرنسي، والرقم القياسي للنادي هو التسجيل في 35 مباراة متتالية في موسم 1948/1949.'], ['حيث تسعى الفريق لتجاوز رقم قياسي تاريخي بلغ 35 مباراة متتالية في موسم [1948/1949]. سلسلة التسجيلات الحالية تعتبر الأطول منذ بداية البيانات المتاحة، مما يمنح الفريق ثقة كبيرة في مواصلة هذا المسار الإيجابي.', 'علماً أن الرقم القياسي للنادي هو التسجيل في 35 مباراة متتالية في موسم 1948/1949.'], ['مع استمرار هذا الوتيرة', 'مع استمرار هذه الوتيرة'], ['لتعزيز سلسلة التسجيلات وتقليص الفارق مع المناطق المؤهلة للبطولات الأوروبية، مستفيداً', 'لتعزيز سلسلة التسجيلات، مستفيداً']] },
  // فحص ساعي 13 ديسمبر 05:20 مكة: نُشر من ملف تيفو مجمّد بعد فوز ساسولو 1-0 على ليتشي (السبت 12 ديسمبر، af1550233)؛ السلسلة انتهت وكانت 10 مباريات منذ الفوز على يوفنتوس 3-2 في 13 سبتمبر (Football Web Pages)
  's55-7943-2026-12-13': { title: 'ساسولو يفوز على ليتشي 1-0 وينهي سلسلة 10 مباريات بلا فوز', rep: [['فريق ساسولو يواجه تحدياً كبيراً في الدوري الإيطالي، حيث يُحاصر حالياً بسلسلة استمرت لـ 9 مباريات دون تحقيق أي فوز.', 'ساسولو فاز على مضيفه ليتشي 1-0 السبت 12 ديسمبر في الدوري الإيطالي، لينهي سلسلة من 10 مباريات متتالية دون فوز.'], ['فريق ساسولو يواجه فترة حرجة في الدوري الإيطالي، حيث عانى الفريق من صعوبة كبيرة في تحقيق النتائج الإيجابية، مما جعل سلسلة المباريات دون فوز تتجاوز التسع جولات. هذا الوضع يضع الفريق تحت ضغط كبير لكسر هذه السلسلة في المباراة القادمة.', 'عاد ساسولو إلى طريق الانتصارات في الدوري الإيطالي بفوزه على ليتشي 1-0 خارج أرضه يوم السبت 12 ديسمبر، بعد سلسلة من 10 مباريات متتالية دون فوز.'], ['تشير الإحصائيات إلى أن هذه السلسلة هي الأطول في تاريخ النادي، حيث تساوي الرقم القياسي المسجل في موسم 2017/2018. الفريق يلعب مباراته القادمة وهو في وضع يقتضي العثور على نقطة أو ثلاثة لتفادي الغرق في متاهة المباريات بدون انتصارات.', 'كان آخر فوز لساسولو في الدوري قبل هذه المباراة على يوفنتوس 3-2 في 13 سبتمبر، ثم خسر 8 مباريات وتعادل في اثنتين.'], ['يبدو أن المدير الفني لفريق ساسولو بحاجة إلى إعادة النظر في تكتيكاته واستراتيجياته لكسر حاجز الخسارة أو التعادل والعودة للفوز في الدوري الإيطالي.', 'ويستضيف ساسولو بارما في مباراته التالية بالدوري الإيطالي يوم السبت 19 ديسمبر.']] },
  // فحص ساعي 14 ديسمبر 05:20 مكة: النصر ثانٍ لا متصدر (37 نقطة خلف الهلال بفارق الأهداف)، و12 فوزاً وتعادل وخسارتان في 15 مباراة (tstandings 536)
  'n590bdce35260a3': { title: 'النصر يتحدى الإصابات ويلاحق الهلال برصيد 37 نقطة في دوري روشن', rep: [['يواصل نادي النصر تصدره للترتيب برصيد 37 نقطة', 'يحتل نادي النصر المركز الثاني برصيد 37 نقطة خلف الهلال'], ['وتعادلاً واحداً وخسر مباراة واحدة', 'وتعادلاً واحداً وخسر مباراتين'], ['سجلت النصر أحدث نتائجها فوزاً', 'سجّل النصر أحدث نتائجه فوزاً'], ['تسبقت هذه المباراة فوزاً آخر على ضيفه نادي القادسية بنتيجة 1-0، وفوزاً على مضيفه', 'وسبق ذلك فوزٌ على ضيفه نادي القادسية بنتيجة 1-0، وفوزٌ على مضيفه']] },
  // خبر انتقالات منسوب إلى شبكة تواصل: العنوان ينسب الخبر لمصدره
  'n14dfbbeda806c5': { title: 'الهلال يقلص عرض تجديد عقدي تمبكتي والدوسري إلى سنتين بحسب تواصل', rep: [] },
  // فحص ساعي 14 ديسمبر 14:20 مكة: «الصيفية» تناقض «يناير» في العنوان؛ آخر مباراة ليونايتد خسارة 1-2 أمام كريستال بالاس الأحد 13 ديسمبر (af1557510) لا الفوز على كوفنتري
  'nf1294245a57f38': { title: 'فيكتور أوسيمين: غلطة سراي ترفض بيعه لمانشستر يونايتد في يناير', rep: [['خلال فترة الانتقالات الصيفية القادمة', 'خلال فترة الانتقالات الشتوية في يناير'], ['تعاني فيه مانشستر يونايتد من تراجع في مستواه، حيث يصدر ترتيب الدوري الإنجليزي الممتاز في المركز التاسع عشر', 'يعاني فيه مانشستر يونايتد من تراجع في مستواه، إذ يحتل المركز التاسع عشر في ترتيب الدوري الإنجليزي الممتاز'], ['ورغم فوزه بنتيجة 3-1 على كوفنتري سيتي في المباراة الأخيرة، إلا أن الفريق خسر أمام نيوكاسل بنتيجة 1-2، وفقد أمام كريستال بالاس بنتيجة 1-2 في آخر مبارياته في الدوري.', 'وخسر الفريق أمام مضيفه كريستال بالاس 1-2 في آخر مبارياته يوم الأحد 13 ديسمبر، بعدما فاز 3-1 على كوفنتري سيتي وخسر 1-2 أمام نيوكاسل في جولات سابقة.'], ['تجد مانشستر يونايتد نفسها', 'يجد مانشستر يونايتد نفسه']] },
  // فحص ساعي 14 ديسمبر 14:20 مكة: عنوان أقوى للبحث، وجملة «لنشرت بطولات» مشوهة
  'nc85c8c1eb11053': { title: 'محمد صلاح يتصدر أفضل لاعبي الدوري التركي بعد 14 جولة مع طرابزون سبور', rep: [['في تصريح لنشرت بطولات', 'في تصريح نشره موقع بطولات']] },  // فحص ساعي 14 ديسمبر 17:30 مكة: حروف لاتينية «CPC» داخل النص العربي (اختصار ديوان ولي العهد كما ورد في الخبر)
  'k-a7e5a606375563db': { rep: [['باسم «تفسير CPC»', 'باسم «تفسير ديوان ولي العهد»']] },
  // فحص ساعي 15 ديسمبر 14:20 مكة: شائعة تُنسب لمصدرها في العنوان، و«ذكرت شبكتي» خطأ نحوي
  'n953e3ee64a9b1e': { title: 'كاي هافيرتز: بايرن ميونخ يراقب لاعب أرسنال بحسب إي إس بي إن', rep: [['ذكرت شبكتي أخبار العالم اليوم وشبكة تواصل الإخبارية', 'ذكرت شبكة أخبار العالم اليوم وشبكة تواصل الإخبارية']] },
  // فحص ساعي 15 ديسمبر 14:20 مكة: حروف لاتينية «VAR» في العنوان
  'k-ca7186f2acbb14a0': { title: 'أليخاندرو كينتيرو حكماً لمباراة سرقسطة وبرشلونة في كأس الملك دون فار', rep: [] },
  // فحص ساعي 15 ديسمبر 14:20 مكة: حروف لاتينية داخل النص العربي (EA / Electronic Arts)
  'k-c6fcb8f879204b0e': { title: 'فريق العام في لعبة إي إيه إف سي 27: محمد صلاح وبونو ضمن 5 عرب مرشحين', rep: [['لعبة EA SPORTS FC 27', 'لعبة إي إيه سبورتس إف سي 27'], ['شركة EA تفتح', 'شركة إي إيه تفتح'], ['شركة Electronic Arts', 'شركة إلكترونيك آرتس']] },
  // فحص ساعي 15 ديسمبر 14:20 مكة: حروف لاتينية «DAZN» و«TEAMtalk» داخل النص العربي
  'k-97e29272b7c832b0': { rep: [['عبر منصة DAZN', 'عبر منصة دازن'], ['من موقع TEAMtalk', 'من موقع تيم توك']] },
  'n8aa0bfaec666a9': { title: 'هاوارد ويب: مانشستر سيتي حُرم من ركلة جزاء أمام أرسنال', rep: [['هاوارد ويب، حكم الدوري الإنجليزي الممتاز،', 'هاوارد ويب، رئيس حكام الدوري الإنجليزي الممتاز،'], ['سجلت مانشستر سيتي تعادلاً مثيراً للاهتمام أمام ضيفه تشيلسي بنتيجة 3-3 في السبت الماضي، قبل أن يخسر أمام مضيفه برينتفورد بنتيجة 1-1.', 'وتعادل مانشستر سيتي مع ضيفه تشيلسي 3-3 السبت الماضي، بعد تعادله مع مضيفه برينتفورد 1-1.']] },  // فحص ساعي 16 ديسمبر 19:20 مكة: ويب رئيس الحكام لا حكم، والتعادل مع برينتفورد (5 ديسمبر) سبق مباراة تشيلسي (12 ديسمبر) ولم يكن خسارة
  // فحص ساعي 16 ديسمبر 23:20 مكة: اسم المصدر مبتور، وتوحيد اسم هويسن، ويوم مباراة أوساسونا الاثنين 14 بتوقيت الإمارات (لا الثلاثاء)
  'n630ac0ab0ab05d': { title: 'دين هويسن يغيب عن ريال مدريد حتى يناير بسبب الإصابة', rep: [['شبكة الإخبارية', 'شبكة تواصل الإخبارية'], ['هاوسن', 'هويسن'], ['بنتيجة 5-0 في الثلاثاء، 14 ديسمبر', 'بنتيجة 5-0 يوم الاثنين 14 ديسمبر'], ['بنتيجة 1-1 في الأحد، 6 ديسمبر', 'بنتيجة 1-1 يوم الأحد 6 ديسمبر'], ['بنتيجة 4-0 في الأربعاء، 2 ديسمبر', 'بنتيجة 4-0 يوم الأربعاء 2 ديسمبر']] },
  // فحص ساعي 16 ديسمبر 23:20 مكة: «البطاقة الخضراء» عبارة مختلقة، ومباراة سوسيداد كانت الأربعاء 2 ديسمبر، والإصابة ذكرتها الشرق الأوسط لا إعلان من النادي
  'n7a37c0580e17f2': { title: 'رودريغو يقترب من العودة بعد غياب 9 أشهر ودين هويسن مصاب في الركبة', rep: [['سجلت البطاقة الخضراء أحدث نتيجة لها فوزاً على أوساسونا', 'وفاز الفريق في آخر مبارياته على أوساسونا'], ['وتعادلت مع أتلتيك بلباو خارج أرضه', 'وتعادل مع أتلتيك بلباو خارج أرضه'], ['وفازت على ريال سوسيداد خارج أرضها بنتيجة 4-0 يوم الثلاثاء 2 ديسمبر', 'وفاز على ريال سوسيداد خارج أرضه بنتيجة 4-0 يوم الأربعاء 2 ديسمبر']] },
  // فحص ساعي 16 ديسمبر 23:20 مكة: عنوان ضعيف، و«الكاتالونيا» وجملة إنشائية غير واردة في المصادر
  'n887c374738b7d8': { title: 'جيرارد مارتين: أنباء غير مؤكدة عن تجديد عقده مع برشلونة', rep: [[' وتشهد الأجواء في الكاتالونيا اهتماماً كبيراً بالأخبار المتعلقة باللاعبين والاستمرارية في الفريق.', '']] },
  // فحص ساعي 17 ديسمبر 05:30 مكة: عنوان ضعيف (الاسم بين علامتين ولا يذكر أنها أنباء غير مؤكدة)
  'nf1ea5659ec4784': { title: 'يورين تيمبر: أنباء غير مؤكدة عن تجديد عقده مع أرسنال' },
  // فحص ساعي 17 ديسمبر 05:30 مكة: أرسنال مضيف مانشستر يونايتد (لا العكس) ومانشستر سيتي مضيف هال سيتي، و«المجموعة نفسها» لا تنطبق على الدوري
  'n2b3c669054681a': { rep: [[' في المجموعة نفسها', ''], ['مواجهة هال سيتي أمام مانشستر سيتي يوم السبت، ومواجهة مانشستر يونايتد أمام أرسنال يوم الأحد', 'مواجهة مانشستر سيتي أمام ضيفه هال سيتي يوم السبت، ومواجهة أرسنال أمام ضيفه مانشستر يونايتد يوم الأحد']] },
  // فحص ساعي 17 ديسمبر 05:30 مكة: العنوان والملخص ينسبان القرار للاعب بينما المصدران يذكران أن علي ماهر حسم موقفه
  'n7549ace01e2955': { title: 'علي ماهر يحسم موقف إمام عاشور من المنتخب بعد لقطة مباراة المحلة', rep: [['قرر اللاعب إمام عاشور نهاية المطاف موقفه بخصوص استدعاءات المنتخب الوطني، وذلك بعد خوضه مباراة محلية', 'حسم علي ماهر موقف إمام عاشور من الانضمام للمنتخب المصري بعد لقطة مباراة المحلة']] },
  // فحص ساعي 17 ديسمبر 05:30 مكة: عنوان لا يذكر اسم اللاعبة، وأرقام الدوري المنشورة لفريق الرجال لا لفريق اللاعبة
  'n97700c81e5539b': { title: 'أولجا كارمونا: إصابة خطيرة في الكاحل للاعبة باريس سان جيرمان', rep: [['يتصدر باريس سان جيرمان الدوري الفرنسي برصيد 35 نقطة', 'يتصدر فريق الرجال في باريس سان جيرمان الدوري الفرنسي برصيد 35 نقطة']] },
  // فحص ساعي 17 ديسمبر 05:30 مكة: ريال مدريد ثانٍ في الدوري الإسباني (40 نقطة) خلف برشلونة (48) لا متصدر، وعبارة مختلقة في الملخص، وخطأ لغوي
  'n79341736559e75': { rep: [['ريال مدريد يتصدر حالياً ترتيب الدوري الإسباني برصيد 40 نقطة', 'ريال مدريد يحتل حالياً المركز الثاني في ترتيب الدوري الإسباني برصيد 40 نقطة خلف برشلونة'], ['مدة غيابه اللاعب', 'مدة غياب اللاعب'], ['، ما يطرح تساؤلات حول مستقبله في التشكيلة قبل مواجهة', '، قبل مواجهة']] },
  // فحص ساعي 17 ديسمبر 08:20 مكة: برشلونة فاز 16 وخسر 1 دون تعادل (48 نقطة)، وملخص لا يذكر اسم اللاعب، وعنوان ينسب الخبر لـ«شبكة» مجهولة
  'n8fd6c3aace099b': { title: 'فيرجيل فان دايك وبرشلونة: شائعات غير مؤكدة عن انتقاله في يناير', rep: [['حيث حقق الفوز في 16 منها وتعادل في واحدة وخسر واحدة', 'حيث حقق الفوز في 16 منها وخسر واحدة دون أي تعادل'], ['شائعات غير مؤكدة حول انتقال لاعب كبير إلى نادي برشلونة', 'شائعات غير مؤكدة حول انتقال المدافع فيرجيل فان دايك إلى نادي برشلونة']] },
  // فحص ساعي 17 ديسمبر 08:20 مكة: الملخص يوحي بهدفين لكل من مكونيل ونيوني (هدف لكل منهما)، ودقيقة هدف نيوني ناقصة (58 حسب بيانات المباراة)
  'k-ccecd2b5419be77c': { rep: [['وهدفين من جيمس مكونيل وتري نيوني', 'وهدف لكل من جيمس مكونيل وتري نيوني'], ['- تري نيوني يرفع الرصيد إلى أربعة', '- الدقيقة 58: تري نيوني يرفع الرصيد إلى أربعة']] },
  // فحص ساعي 20 ديسمبر 21:30 مكة: فقرة الأهداف مكررة مرتين في تقرير برينتفورد ونيوكاسل
  'm5795567': { rep: [["وردّ نيوكاسل بأربعة أهداف: عادل هارفي بارنز في الدقيقة 34 من ضربة حرة مباشرة بعد تمريرة لويس هول، ثم صنع لجولينتون هدف التقدم برأسية في الدقيقة 47، وأضاف بارنز الهدف الثالث في الدقيقة 51 بتسديدة باليسار من هجمة مرتدة بعد تمريرة جاكوب رامزي، قبل أن يختم ماتياس فرنانديز باردو الرباعية في الدقيقة 57 بعد تمريرة جاكوب ميرفي.\n\nوردّ نيوكاسل بأربعة أهداف: عادل هارفي بارنز في الدقيقة 34 من ضربة حرة مباشرة بعد تمريرة لويس هول، ثم صنع لجولينتون هدف التقدم برأسية في الدقيقة 47، وأضاف بارنز الهدف الثالث في الدقيقة 51 بتسديدة باليسار من هجمة مرتدة بعد تمريرة جاكوب رامزي، قبل أن يختم ماتياس فرنانديز باردو الرباعية في الدقيقة 57 بعد تمريرة جاكوب ميرفي.", "وردّ نيوكاسل بأربعة أهداف: عادل هارفي بارنز في الدقيقة 34 من ضربة حرة مباشرة بعد تمريرة لويس هول، ثم صنع لجولينتون هدف التقدم برأسية في الدقيقة 47، وأضاف بارنز الهدف الثالث في الدقيقة 51 بتسديدة باليسار من هجمة مرتدة بعد تمريرة جاكوب رامزي، قبل أن يختم ماتياس فرنانديز باردو الرباعية في الدقيقة 57 بعد تمريرة جاكوب ميرفي."]] },
  // عنوان عام بلا التصريح، و365 سكورز تطبيق لا صحيفة، وجملة مبهمة عن مباراة أرسنال ومانشستر يونايتد (بدأت 19:30 مكة وكانت جارية عند النشر)
  'nbfa97f9f993a3f': { title: 'أرتيتا عن 7 سنوات مع أرسنال: لن أستنزف نفسي', rep: [["صحيفة 365 سكورز والبيان والعين الإخبارية", 'مواقع 365 سكورز والبيان والعين الإخبارية'], ["التي أقيمت أو بدأت قبل نشر هذا الخبر لم تصلنا نتيجتها بعد", 'التي انطلقت مساء الأحد 20 ديسمبر كانت جارية عند نشر هذا الخبر']] },
  // عنوان لا يذكر المصدر
  'n81e3d4bcf1e214': { title: 'ميندي: الأهلي يعلن حجم إصابة لاعبه بحسب أخبار 24' },
  // عنوان بصيغة سؤال لا ينسب الشائعة لمصدرها
  'n67d13bc61b71b3': { title: 'خوسيه لانا ومنتخب سوريا: أنباء عن نهاية عقده بحسب الخليج' },
  // فحص ساعي 22 ديسمبر 23:30 مكة: عبارة «ودون تعاليق» خاطئة (برشلونة 17 فوزاً وخسارة دون تعادل)، وعنوان لا يبدأ بالاسم ولا ينسب للمصدر
  'n91e82a9c8d806b': { title: 'بيكه وسوق انتقالات برشلونة: حركة محتملة للدوري الإنجليزي بحسب بطولات', rep: [['حيث حقق الفريق 17 فوزاً ودون تعاليق وخسر مباراة واحدة فقط', 'حيث حقق الفريق 17 فوزاً وخسر مباراة واحدة فقط دون أي تعادل']] },
  // فحص ساعي 23 ديسمبر 14:20 مكة: خبر صلاح: الجدل في المصدر حول عرش الهدافين لا المشاركات (حسام حسن خاض أكثر من 124 مباراة دولية)، وعنوان هال لا يذكر اسم النادي كاملاً وفعل «أحرز مباريات»
  'nffef8e37a08b17': { title: 'محمد صلاح وحسام حسن: وثيقة فيفا تعيد الجدل حول عرش هدافي منتخب مصر', rep: [['مما يجعله يتقدم على حسام حسن في سجل المشاركات.', 'وسط جدل متجدد حول تجاوزه حسام حسن في سجل هدافي المنتخب.'], ['مما يجعله يتقدم بخطوة على حسام حسن في هذا الإحصاء التاريخي.', 'وأعادت الوثيقة الجدل حول المقارنة بينه وبين حسام حسن.']] },
  's47-8667-2026-12-23': { title: 'هال سيتي يعادل رقمه القياسي: 8 مباريات دون خسارة على أرضه', rep: [['حيث أحرز 8 مباريات على أرضه دون خسارة', 'حيث خاض 8 مباريات على أرضه دون خسارة']] },
  // فحص ساعي 23 ديسمبر 21:20 مكة: عنوان لا يذكر هال سيتي كاملاً ولا البطولة، وخطأ نحوي «تحدي كبير»
  'n4c8f584fac54d5': { title: 'ليفربول وغياب فان دايك: أزمة دفاعية قبل مواجهة هال سيتي', rep: [['أمام تحدي كبير', 'أمام تحدٍّ كبير']] },
  // فحص ساعي 24 ديسمبر 05:20 مكة: خبر النصر (facts.json تيفو: 102 مباراة متتالية يسجل فيها، رقم النادي منذ بداية البيانات، و4 انتصارات متتالية ليست رقماً قياسياً — رقمه 16) فيه «t» لاتيني مكان «ت»، و«موسمين» مختلقة (102 مباراة لا تكون في موسمين)، و«رقماً قياسياً تاريخياً في الدوري» وهو رقم للنادي
  's536-101918-2026-12-24': { title: 'النصر يسجل في 102 مباراة متتالية: رقم قياسي للنادي في الدوري السعودي', rep: [['حقق فريق النصر رقماً قياسياً تاريخياً في الدوري السعودي، مسجلاً هدفاً في كل المباريات التي خاضها على مدار موسمين متتاليين.', 'حقق فريق النصر رقماً قياسياً للنادي في الدوري السعودي، بعدما سجّل في 102 مباراة متتالية، وهي أطول سلسلة تهديفية له.'], ['tجاوز', 'تجاوز'], ['tشير', 'تشير'], ['مسجلاً 102 مباراة متتالية تسجل فيها الأهداف', 'مسجلاً الأهداف في 102 مباراة متتالية'], ['سلسلة من 4 انتصارات متتالية، وهو رقم قياسي يليق بالفريق في الموسم الحالي.', 'سلسلة من 4 انتصارات متتالية في الموسم الحالي.']] },
  // خبر رضا سليم شائعة من وين وين: النص جزم بأنه «غادر» الأهلي، وجملة «الأطراف المعنية المتخمة بالأحداث» بلا معنى؛ عنوان منسوب للمصدر
  'ncf4caeafccc279': { title: 'رضا سليم: 3 أندية تدرس ضمه وأنباء عن رحيله عن الأهلي بحسب وين وين', rep: [['كشفت وسائل إعلامية عن مغادرة اللاعب رضا سليم لنادي الأهلي،', 'أفادت وسائل إعلامية بأن اللاعب رضا سليم بات «خارج الأهلي»،'], ['أن اللاعب رضا سليم قد غادر نادي الأهلي.', 'أن اللاعب رضا سليم بات «خارج الأهلي».'], ['الوضع الحالي يبقى تحت المراقبة من قبل الأطراف المعنية المتخمة بالأحداث.', 'ولم يصدر أي موقف رسمي من النادي أو اللاعب حتى الآن.']] },
  // خبر هالاند: «ونشرها الموقع الرسمي للنادي» غير وارد في مصدر كووورة
  'k-adf50fdc29947c18': { rep: [['، ونشرها الموقع الرسمي للنادي.', '.']] },  // فحص 24 ديسمبر 17:20 مكة: صلاح لاعب طرابزون سبور منذ صيف 2026 (بطولات 21 ديسمبر: «رفاق محمد صلاح» في طرابزون) لا «نجم ليفربول»؛ «أعلنت نادي» وكلمات لاتينية في النص
  'n8dec8836d23c0b': { title: 'طرابزون سبور يضم ريتشارلسون رسمياً ليزامل محمد صلاح', rep: [['وتزامله مع نجم ليفربول محمد صلاح', 'وتزامله مع النجم المصري محمد صلاح'], ['أعلنت نادي طرابزون سبور', 'أعلن نادي طرابزون سبور'], ['كما أكدت "El-Ahly.com الأهلي.كوم" على', 'كما أكد موقع "الأهلي.كوم"']] },
  // فحص 25 ديسمبر 09:20 مكة: خبر أوسيمين — الميركاتو الشتوي لم يُفتح بعد (يبدأ في يناير) فلا «فترة متبقية» منه؛ عنوان يبدأ باسم اللاعب
  // فحص ساعي 26 ديسمبر 08:20 مكة: خبر علي ماهر — الملخص وصفه بـ«اللاعب» وهو وصف غير وارد في المصدر؛ والعنوان يُنسب للمصدر لأنه شائعة
  'na1e455bfa2b8c9': { title: 'علي ماهر ومنتخب مصر: رحلة أمريكا تؤخر توقيع العقد بحسب وين وين', rep: [['عقد اللاعب علي ماهر', 'عقد علي ماهر']] },
  'nbd1b3b52707be6': { title: 'فكتور أوسيمين ومانشستر يونايتد: تقارير متضاربة قبل الميركاتو الشتوي', rep: [['خلال الفترة المتبقية من الميركاتو', 'خلال الميركاتو الشتوي']] },
  // فحص ساعي 25 ديسمبر 12:20 مكة: خبر الهلال أساء فهم «فض الشراكة بنقاط الرياض» (فض الشراكة في الصدارة عبر مباراة الرياض المؤجلة، فاز بها الهلال 4-0 في 21 ديسمبر)، و«النصر الأكثر تتويجاً بالسوبر» غير وارد (النص يذكر الأهداف)
  'n06b38d40a6b4b3': {"title": "الهلال يفض الشراكة مع النصر في صدارة دوري روشن بالفوز على الرياض", "rep": [["الهلال يطالب بإنهاء شراكته مع النصر بخصوص \"نقاط الرياض\"، فيما يعد النصر هو الأكثر تتويجاً في تاريخ كأس السوبر السعودي.", "سعى الهلال إلى فض شراكته مع النصر في صدارة دوري روشن عبر مباراته المؤجلة أمام الرياض، وفاز بها 4-0 ليتصدر بفارق 3 نقاط."], ["ذكرت وسائل الإعلام أن الهلال يسعى لفض شراكته مع النصر بخصوص \"نقاط الرياض\". وقالت صحيفة العربية إن النادي الأزرق يبحث عن هذا الإجراء، بينما أشارت صحيفة عكاظ", "ذكرت العربية أن الهلال سعى إلى فض شراكته مع النصر في صدارة دوري روشن عبر نقاط مباراته المؤجلة أمام الرياض، وقد فاز بها الهلال 4-0 يوم 21 ديسمبر 2026 ليتصدر برصيد 43 نقطة مقابل 40 للنصر. وأشارت صحيفة عكاظ"]]},
  // خبر معسكر منتخب مصر للشباب: عنوان يبدأ باسم المنتخب
  'n8e1f33fa1f08ba': {"title": "منتخب مصر للشباب يبدأ معسكره استعداداً لأمم أفريقيا تحت 20 سنة"},
  // خبرا النصر (الميركاتو ورونالدو): النصر ثانٍ برصيد 40 خلف الهلال (43) لا متصدر — السياق كان «ليس المتصدر»؛ «الموسم القادم» والميركاتو شتوي في منتصف الموسم
  'n47431cd7592d98': {"title": "النصر بعد لقب السوبر: تغييرات منتظرة في الميركاتو وفق إرم نيوز", "rep": [["فيما يعد الفريق المركز الثاني في الدوري.", "فيما يحتل الفريق المركز الثاني في الدوري."], ["يتصدر النصر ترتيب دوري روشن السعودي برصيد 40 نقطة", "يحتل النصر المركز الثاني في دوري روشن السعودي برصيد 40 نقطة"], ["، ليحتل المركز الثاني خلف المتصدر.", "، خلف المتصدر الهلال (43 نقطة)."], ["يسعى لتعزيز قوته في الموسم القادم.", "يسعى لتعزيز صفوفه في بقية الموسم."]]},
  'ndda00350e0de0a': {"rep": [["حيث يتصدر النصر ترتيب الدوري برصيد 40 نقطة", "حيث يحتل النصر المركز الثاني في الدوري برصيد 40 نقطة"]]},
  // قضية نيجريرا: كلمات لاتينية داخل النص العربي
  'k-ccda4630a271e51d': {"rep": [["شركة Dasnil 95", "شركة داسنيل 95"], ["KPMG وPwC وDeloitte وKroll", "كي بي إم جي وبي دبليو سي وديلويت وكرول"]]},
  // معاينة أستون فيلا وليدز: تذكير الفعل مع «نادي» وفاعل مفقود في «تجمع الفريقين»
  'm5795575p': {"rep": [["تستضيف نادي أستون فيلا", "يستضيف نادي أستون فيلا"], ["تجمع الفريقين في مواجهة", "تجمع المباراة الفريقين في مواجهة"]]},
  // معاينة إيفرتون وسندرلاند: المباراة السبت 26 ديسمبر 15:00 غرينتش = 19:00 بتوقيت الإمارات (API-Football وتيفو)، لا «الجمعة 25 ديسمبر»
  'm5795578p': {"title": "إيفرتون ضد سندرلاند: موعد المباراة ومعاينة الجولة 17 من الدوري الإنجليزي", "rep": [["تستعد فرق الدوري الإنجليزي الممتاز لمواجهة مثيرة تقام في الجولة السابعة عشرة من البطولة، حيث يستضيف نادي إيفرتون نظيره سندرلاند في مواجهة تنتظرها الجماهير.", "يستضيف إيفرتون نظيره سندرلاند يوم السبت 26 ديسمبر 2026 في الجولة السابعة عشرة من الدوري الإنجليزي الممتاز."], ["يبدأ الموعد الرسمي للمباراة يوم الجمعة، 25 ديسمبر 2026، بتوقيت الإمارات الساعة 19:00.", "تنطلق المباراة يوم السبت، 26 ديسمبر 2026، في الساعة 19:00 بتوقيت الإمارات."]]},
  // فحص ساعي 25 ديسمبر 23:20 مكة: معاينة فولهام وبرايتون — المباراة السبت 26 ديسمبر 15:00 غرينتش = 19:00 بتوقيت الإمارات (تيفو)، لا «التاسعة مساءً»؛ وأخطاء لغوية
  'm5795579p': {"title": "فولهام ضد برايتون: موعد المباراة ومعاينة الجولة 17 من الدوري الإنجليزي", "rep": [["تستعد فرق فولهام وبرايتون لخوض مواجهة", "يستعد فولهام وبرايتون لخوض مواجهة"], ["تستضيف نادي فولهام نظيره نادي برايتون", "يستضيف فولهام نظيره برايتون"], ["يُنطلق موعد المباراة يوم السبت، 26 ديسمبر 2026، في تمام الساعة التاسعة مساءً بتوقيت الإمارات.", "تنطلق المباراة يوم السبت، 26 ديسمبر 2026، في الساعة 19:00 بتوقيت الإمارات."]]},
  // فحص ساعي 26 ديسمبر 05:30 مكة: معاينة توتنهام وبورنموث — الموعد صحيح (السبت 26 ديسمبر 15:00 غرينتش = 19:00 الإمارات، تيفو)؛ كلمة مشوّهة «يتويج» وأخطاء تذكير مع «الفريقان»
  'm5795584p': {"title": "توتنهام ضد بورنموث: موعد المباراة ومعاينة الجولة 17 من الدوري الإنجليزي", "rep": [["يتويج نادي توتنهام نظيره نادي بورنموث", "يلتقي نادي توتنهام نظيره نادي بورنموث"], ["وتجمع الفريقان على ملعب", "ويلتقي الفريقان على ملعب"], ["تستعد الفريقان للمواجهة", "يستعد الفريقان للمواجهة"]]},
  // خبر سيماكان: شائعة من بوابة الشروق وأخبارك نت — عنوان ينسبها للتقارير وأخطاء لغوية (الأرقام مطابقة: النصر ثانٍ 40 نقطة، ويستضيف الهلال الجمعة 1 يناير 16:30 غرينتش)
  'n9882fcd50ab9cf': {"title": "محمد سيماكان بين إنتر ميلان ومانشستر يونايتد: شائعة انتقال وفق تقارير", "rep": [["الأندية الأوروبية تنافسا لضمه", "الأندية الأوروبية تتنافس لضمه"], ["أثارت أسماء اللاعب محمد سيماكان ضجة", "أثار اسم اللاعب محمد سيماكان ضجة"], ["تستضيف النصر مباراة قادمة أمام الهلال", "يستضيف النصر الهلال في مباراته القادمة"]]},
  // فحص ساعي 26 ديسمبر 17:20 مكة: خبر عبد المنعم — مباراة مصر وإيران في كأس العالم 2026 كانت في الجولة الثالثة لا الثانية؛ يُحذف رقم الجولة
  'k-b745e9cbe60d6c48': { rep: [['أمام إيران في الجولة الثانية من دور المجموعات', 'أمام إيران في دور المجموعات']] },
  // فحص ساعي 27 ديسمبر 19:20 مكة: عنوانا الدوسري (تقارير لا قرار رسمي) وعبد المنعم/صلاح (عنوان عام)، وبيتيس عاد إلى دوري الأبطال بعد 20 عاماً (لعب الدوري الأوروبي ودوري المؤتمر في المواسم الأخيرة)
  'n6a425ebbf86386': { title: 'سالم الدوسري: تقارير عن اتجاه الهلال لعدم تجديد عقده بعد يونيو', rep: [['بحسب ما نشرته موقع', 'بحسب ما نشره موقع']] },
  'na00dbaafdea5bb': { title: 'محمد عبد المنعم يكشف حقيقة تدخل صلاح في رحيل التوأم عن منتخب مصر' },
  'k-adc6fff3cc7ac215': { rep: [['بعودته إلى المسابقات الأوروبية بعد غياب 20 عاماً', 'بعودته إلى دوري أبطال أوروبا بعد غياب 20 عاماً']] },
  // فحص ساعي 28 ديسمبر 05:55 مكة: «الطاقم الإيطالي» بمعنى النادي وخطأ نحوي في خبر يلدز؛ خبر يوفنتوس قال «لاعب مغربي» والمصدر (كووورة) «مغاربي»؛ خبر هالاند نسب له أرقام موسم من ملف مجمّد (آخر مباراة 29 نوفمبر) فحُذفت؛ عنوان مونزا بلا بطولة
  'nc1ae5410d2f3c1': { title: 'كينان يلدز: يوفنتوس يحدد مطالبه لبيعه إلى باريس سان جيرمان (تقارير)', rep: [['الطاقم الإيطالي', 'النادي الإيطالي'], ['صحيفة في الجول', 'موقع في الجول'], ['و2 تعادلاً', 'وتعادلين']] },
  'n8effb06ef0b23f': { title: 'يوفنتوس يقترب من التعاقد مع لاعب مغاربي من الدوري الإنجليزي (كووورة)', rep: [['بلاعب مغربي', 'بلاعب مغاربي']] },
  'n0fc87028034d29': { title: 'هالاند ومستقبله مع مانشستر سيتي: شائعات الرحيل في الصحف (الشرق الأوسط)', rep: [['في سياق الأرقام، حقق إيرلينغ هالاند هذا الموسم 6 أهداف في 450 دقيقة لعب، دون أي تمريرة حاسمة، وبمعدل تقييم 7.99. يأتي ذلك في خضم ترتيب مانشستر سيتي في المركز الثاني', 'في سياق الأرقام، يحتل مانشستر سيتي المركز الثاني']] },
  's55-6504-2026-12-28': { title: 'مونزا: 3 انتصارات متتالية في الدوري الإيطالي تعادل أفضل سلسلة له' },
  // فحص ساعي 29 ديسمبر 21:20 مكة: كلمات بحروف لاتينية داخل النص العربي، ونسبة خبر ريتشارليسون إلى الإعلامي التركي (تصريح لا بيان رسمي)
  'k-c3fc66523f416697': { rep: [['لشبكة BBC', 'لهيئة الإذاعة البريطانية (بي بي سي)']] },
  'k-391672a9d88c7334': { title: 'ريتشارليسون سليم طبياً وفق إعلامي تركي بعد فحوص طرابزون سبور', rep: [['برنامج Spor Saati على قناة 61SAAT TV', 'برنامج «سبور ساتي» على قناة «61 سات» التلفزيونية']] },
  // فحص ساعي 30 ديسمبر 23:20 مكة: عناوين ضعيفة للبحث، وجملة وصف غير واردة في المصدر (خبر تشكيلة الوداد والجيش)
  'n5517057699ea38': { title: 'الوداد ضد الجيش الملكي: التشكيل الرسمي للمواجهة في البطولة الاحترافية', rep: [['وقد دخل الفريقان اللقاء بتركيز عالٍ لحسم النقاط المتاحة في هذه المواجهة التي جرت يوم الأربعاء 30 ديسمبر 2026.', 'وجرت المواجهة يوم الأربعاء 30 ديسمبر 2026.']] },
  'n58b2324c78c4b0': { title: 'عبد الحليم علي نجم الزمالك السابق يتعرض لحادث سير بحسب اليوم السابع' },
  'nd32cdaa3c93645': { title: 'خوليان كينيونيس يغيب عن القادسية أمام الخليج بعد وفاة زوجته' },
  // فحص ساعي 31 ديسمبر 05:40 مكة: تصريح لاعب نُسب كشائعة مع صفة «المدرب» وفقرة غير واردة في المصدر (إرم نيوز)، وخبر حسام عبد المجيد قال إنه يسعى للانتقال إلى الزمالك بينما الخبر عن تصعيده ضده، وتاريخ معاينة إيفرتون
  'n3426ec72ad9996': { title: 'حسين المقهوي: التمياط طلب مني عدم الانتقال للنصر بعد مونديال 2018', rep: [
    ['تصدرت أخبار الانتقالات محطات التركيز اليوم، حيث تداولت وسائل الإعلام شائعة مفادها أن المدرب نواف التمياط طلب من اللاعب حسين المقهوي عدم الانضمام لنادي النصر.', 'كشف لاعب الوسط السعودي حسين المقهوي أن نواف التمياط، إداري المنتخب السعودي آنذاك، نصحه بعدم الانتقال إلى النصر والبقاء في الأهلي بعد كأس العالم 2018.'],
    ['بحسب ما نشرته مصادر إعلامية اليوم، أفصح اللاعب حسين المقهوي عن تفاصيل تتعلق بعرض انتقاله لنادي النصر، مشيراً إلى أن المدرب نواف التمياط طلب منه عدم القيام بهذا الانتقال.', 'بحسب ما نشره موقع إرم نيوز نقلاً عن بودكاست لصحيفة الوئام، أفصح اللاعب حسين المقهوي عن تفاصيل عرض تلقاه من نادي النصر بعد دخوله الفترة الحرة عقب كأس العالم 2018، مشيراً إلى أن نواف التمياط، بصفته إدارياً في المنتخب آنذاك، نصحه خلال معسكر المنتخب بالبقاء في الأهلي لأنه كان قائد الفريق.'],
    ['## ماذا بعد؟', '## ماذا حدث بعدها؟'],
    ['ذكرت وسائل الإعلام أن الخبر لا يزال في حيز الشائعة غير المؤكدة، ولم يتم تأكيده رسمياً من قبل أي طرف حتى الآن. في ظل غياب أي تصريح رسمي، تبقى الأمور معلقة في انتظار التأكيدات المستقبلية.', 'قال المقهوي إنه تحدث وقتها مع تركي آل الشيخ وأبلغه برغبته في البقاء مع الأهلي بعد نصيحة التمياط، مؤكداً أنه حصل على حقه كاملاً في الأهلي.']] },
  'n46c87937541b94': { title: 'حسام عبد المجيد يتجه للتصعيد ضد الزمالك بعد رفض شكواه المالية', rep: [
    ['يسعى للانتقال إلى نادي الزمالك، مع كشف مصادر عن التفاصيل المتعلقة بخطابه رفض الشكوى ضد النادي الأبيض', 'يتجه للتصعيد ضد نادي الزمالك بعد رفض شكواه المالية، مع كشف مصادر تفاصيل خطاب رفض الشكوى'],
    ['## تفاصيل الانتقال', '## تفاصيل التصعيد'],
    ['تتصدر فيه صفوف الزمالك المركز الثالث', 'يحتل فيه الزمالك المركز الثالث'],
    ['وتستعد الفريق', 'ويستعد الفريق']] },
  'm5795588p': { rep: [['اليوم الأربعاء 30 ديسمبر 2026', 'ليل الثلاثاء 29 ديسمبر 2026 (الأربعاء 30 ديسمبر بتوقيت الإمارات)']] },
  'n211a408d797151': { rep: [['بحسب تقرير نشرته موقع', 'بحسب تقرير نشره موقع']] },
  'n674ce6cc21fc87': { title: 'دوناروما: مقعد البدلاء يُشعل شائعة انتقاله إلى إنتر ميلان', rep: [['أن مقعد البدلاء في صفوف إنتر ميلان قد يُشعل سيناريو انتقال اللاعب دوناروما للنادي الإيطالي', 'أن مقعد البدلاء قد يُشعل سيناريو انتقال الحارس دوناروما إلى إنتر ميلان']] },
  'n5519adb53bf0f7': { title: 'ديس بيكنغهام مدرب الخلود يفوز بجائزة أفضل مدرب في ديسمبر', rep: [['استعد نادي الخلود لمواجهة الاتحاد يوم الخميس، 7 يناير', 'يستعد نادي الخلود لمواجهة الاتحاد يوم الخميس 7 يناير']] },
  // فحص ساعي 1 يناير 2027 08:30 مكة: عنوان طويل ضعيف وتناقض «يتصدر... المركز الرابع» وخطأ تذكير (خبر سوق يناير)، وسنة كأس الدوريات في خبر ميسي (2023 لا 2024)
  'nf295f564951fab': { title: 'مانشستر يونايتد محور سوق يناير وبايرن وباريس يبحثان عن مهاجمين (تقارير)', rep: [['تسعى نادي بايرن ميونخ ونادي باريس سان جيرمان', 'يسعى بايرن ميونخ وباريس سان جيرمان'], ['يتصدر بايرن ميونخ المركز الرابع', 'يحتل بايرن ميونخ المركز الرابع']] },
  'k-0ab78a58acb66f90': { rep: [['وأحرز معه كأس الدوريات ودرع المشجعين 2024', 'وأحرز معه كأس الدوريات 2023 ودرع المشجعين 2024']] },
  // فحص ساعي 2 يناير 2027 05:20 مكة: «فرقان من الدرجة الأولى» ركيك، و«صباح السبت» خطأ (الانطلاق 12:30 UTC = 16:30 بتوقيت الإمارات)
  'm5795598p': { title: 'برايتون ضد مان يونايتد: موعد المباراة ومعاينة الجولة 19 من الدوري الإنجليزي', rep: [['تستعد فرقان من الدرجة الأولى لمواجهة مثيرة', 'يستعد برايتون ومان يونايتد لمواجهة'], ['في موعد مبكر من صباح السبت، 2 يناير 2027', 'عصر السبت، 2 يناير 2027'], ['الذي سيشهد تفاعلاً بين الفريقين في ساحة الملعب.', 'في الجولة التاسعة عشرة من الدوري الإنجليزي الممتاز.']] },
  // فحص ساعي 2 يناير 2027 08:20 مكة: خبر يوفنتوس وصف برناسكوني بـ«المدرب» (لاعب تستهدفه يوفنتوس — غاتزيتا عبر goal.com) وتناقض «يتصدر... المركز السادس» (يوفنتوس سادس برصيد 27 — /api/standings?code=SA)؛ خبر يونيون برلين: عنوان ركيك و«يتراوح بين» و«يسعى لتعادل» رقم سلبي
  'n4ad45824f8fd2b': { title: 'يوفنتوس واثق من ضم آيت نوري معاراً وملف برناسكوني قد يؤجل للصيف (غاتزيتا)', rep: [['بإتمام إعارته للاعب آيت نوري، بينما قد يواصل المدرب برناسكوني انتظار الفرصة حتى فصل الصيف', 'بضم اللاعب آيت نوري على سبيل الإعارة، بينما قد يُؤجَّل ملف اللاعب برناسكوني حتى فصل الصيف'], ['من إتمام إعارته للاعب آيت نوري، وأن المدرب برناسكوني قد ينتظر حتى فصل الصيف لاستخدام الخيار.', 'من ضم اللاعب آيت نوري على سبيل الإعارة، وأن ملف اللاعب برناسكوني قد ينتظر حتى فصل الصيف.'], ['يتصدر يوفنتوس ترتيب الدوري الإيطالي حالياً بفارق كبير عنه، حيث يحتل المركز السادس برصيد', 'يحتل يوفنتوس المركز السادس في ترتيب الدوري الإيطالي حالياً برصيد']] },
  's54-8149-2027-01-02': { title: 'يونيون برلين: 9 مباريات دون فوز ويقترب من معادلة رقمه السلبي (10)', rep: [['حيث يتراوح حالياً بين 9 مباريات دون فوز، وتهديد لرقم قياسي تاريخي قد يصل إلى 10 مباريات في موسم 2023/2024.', 'إذ يمر حالياً بسلسلة من 9 مباريات دون فوز، ويقترب من معادلة رقمه السلبي الأطول (10 مباريات) المسجل في موسم 2023/2024.'], ['حيث تجمع الفريق حالياً على سلسلة من 9 مباريات دون فوز', 'إذ يمر الفريق حالياً بسلسلة من 9 مباريات دون فوز'], ['بمثابة فرصة حاسمة لكسر هذه السلسلة أو الوصول لرقم قياسي جديد', 'حاسمة لكسر هذه السلسلة أو تجنب معادلة رقمه السلبي'], ['يسعى لتعادل الرقم القياسي الأطول للفريق دون فوز', 'مهدد بمعادلة أطول سلسلة للفريق دون فوز'], ['المباراة القادمة تعتبر بمثابة فرصة لتحقيق هذا الرقم القياسي، حيث أن الفريق يملك حالياً 9 مباريات دون فوز.', 'وقد يعادل الفريق هذا الرقم في مباراته القادمة إن لم يفز، إذ يملك حالياً 9 مباريات متتالية دون فوز.']] },
};
async function generate(env, KV, facts, kindKey, G) {
  const day = 'ai:' + new Date().toISOString().slice(0, 10);
  const used = +((await KV.get(day)) || 0);
  if (!G && used >= AI_DAILY_CAP) return { error: 'وصلت الحد اليومي للمساعد (' + AI_DAILY_CAP + ' خبر). يتجدد بعد منتصف الليل بتوقيت غرينتش.', status: 429 };
  const ed = JSON.parse((await KV.get('ed:notes')) || 'null'), edNotes = ed && ed.notes ? ed.notes.map((n, i) => (i + 1) + ') ' + n).join(' ') : '';
  const kind = kindKey === 'report' ? 'تقرير مباراة' : kindKey === 'preview' ? 'معاينة مباراة' : kindKey === 'analysis' ? 'تحليل' : kindKey === 'digest' ? 'ملخصاً أسبوعياً لنتائج الدوري وترتيبه' : kindKey === 'bulletin' ? 'نشرة أسبوعية عن أداء اللاعبين العرب في الدوريات الأوروبية' : kindKey === 'press' ? 'خبراً صحفياً قصيراً منسوباً إلى مصدره' : kindKey === 'story' ? 'قصة صحفية تحليلية قصيرة' : 'خبر';
  const system = 'أنت محرر رياضي في موقع AZ SPORT العربي لكرة القدم. اكتب ' + kind + ' بالعربية الفصحى بأسلوب صحفي احترافي وجذاب. ' +
    'البنية: فقرة مقدمة قوية، ثم تفاصيل الخبر' + (kindKey === 'press' ? ' منسوبة إلى مصدرها' : '') + '، ثم فقرة خلفية وسياق تستخدم الأرقام الواردة في «سياق من بيانات AZ SPORT» إن وُجدت (أرقام اللاعب هذا الموسم، ترتيب فريقه، آخر نتائجه، مباراته القادمة)، ثم خاتمة قصيرة تتطلع لما هو قادم. ' +
    'قواعد صارمة: استخدم فقط الوقائع والأرقام المعطاة لك، ولا تخترع أي معلومة أو رقم أو تصريح أو اقتباس، ولا تضف جمل سياق أو تقييم غير واردة في الوقائع (مثل «في ظل تراجع أداء الفريق» أو «في ظل استقرار الفريق»). انقل موعد الانتقال كما ورد في الوقائع (يناير/الشتوية أو الصيف) ولا تبدّله بفترة أخرى، ولا تصف نتيجة بأنها «الأخيرة» أو «آخر مبارياته» إلا إن كانت أحدث نتيجة في «آخر النتائج» بالسياق. انسخ أسماء اللاعبين والأندية والملاعب حرفياً كما وردت في الوقائع دون أي تعديل في الإملاء. لا تذكر جنسية شخص أو اسمه الأول أو مركزه في الملعب (مهاجم، صانع ألعاب…) إلا إن وردت في الوقائع. في الترتيب لا تصف أحداً بالصدارة إلا صاحب المركز الأول، وانقل عدد الأهداف والمباريات لكل لاعب كما ورد له هو. لا تذكر أنك ذكاء اصطناعي. ' +
    'تاريخ النشر اليوم: ' + new Date().toLocaleDateString('ar', { timeZone: 'Asia/Dubai', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ' (بتوقيت الإمارات). لا تنقل كلمات «اليوم» و«غداً» و«أمس» و«المقبل» من عناوين المصادر كما هي لأنها كُتبت في يوم نشرها؛ اذكر اليوم والتاريخ صراحة بعد مقارنته بتاريخ النشر، ولا تصف مباراة تقام اليوم بأنها «المقبلة» أو «غداً». ' +
    (kindKey === 'story' ? 'في السلاسل: «بلا فوز» تعني مباريات دون فوز (تعادلات وخسارات) ولا تُكتب «خسارات متتالية»، واذكر الموسم أو السنة كما وردا في الوقائع دون تحويلهما إلى عدد سنوات، ولا تنسب موسماً أو رقماً قياسياً إلى سلسلة غير التي ورد معها، ولا تصف سلسلة جارية بأنها «رقم قياسي جديد» ما لم تتجاوز الرقم القياسي فعلاً. ' : '') +
    (kindKey === 'report' ? 'العنوان الرئيسي (لمحركات البحث): ابدأه بالصيغة «[اسم الفريق المضيف] X-Y [اسم الفريق الضيف]:» بالنتيجة النهائية كما في الوقائع (لا تكتب كلمتي «المضيف» و«الضيف» حرفياً)، ثم أبرز واقعة حقيقية (صاحب الهدف الحاسم أو حدث مؤثر؛ لا تقل «هاتريك» أو «ثنائية» إلا إذا كانت أهداف اللاعب في الوقائع ثلاثة أو اثنين فعلاً)، في أقل من 70 حرفاً ودون مبالغة أو كلمات لاتينية. ' : kindKey === 'preview' ? 'العنوان الرئيسي (لمحركات البحث) بالصيغة: [اسم الفريق المضيف] ضد [اسم الفريق الضيف]: موعد المباراة ومعاينة [الجولة أو البطولة]، باسمي الفريقين الحقيقيين من الوقائع (لا تكتب كلمتي «المضيف» و«الضيف» حرفياً ولا تنهِ العنوان بـ «…»)، في أقل من 75 حرفاً. لا تذكر اسم الملعب إلا إذا ورد في الوقائع حرفياً. اكتب ساعة الانطلاق بالأرقام كما في الوقائع ولا تصفها بـ«صباحاً» أو «مساءً» أو «موعد مبكر» من عندك. ' : '') +
    'أسماء الأندية والفرق والمنتخبات مذكّرة في الفعل والضمير («يستضيف برشلونة»، «يستعد الفريقان»، «يستضيف نادي أستون فيلا»)، ولكل جملة فاعل صريح («تجمع المباراة الفريقين» لا «تجمع الفريقين»). ' +
    'قسّم النص بعناوين فرعية قصيرة جذابة، كل عنوان في سطر مستقل يبدأ بـ «## » (مثل: ## التفاصيل، ## بالأرقام، ## ماذا بعد؟)، إلا في الأخبار العاجلة القصيرة. ' +
    (edNotes ? 'ملاحظات المشرف التحريري على الأخبار السابقة — طبّقها كلها في هذا الخبر: ' + edNotes + ' ' : '') +
    'أعد النتيجة بصيغة JSON فقط بهذا الشكل: {"title":"عنوان رئيسي قصير جذاب","summary":"عنوان فرعي/مقدمة من جملتين","body":"' + (kindKey === 'press' ? 'النص في 4 إلى 6 فقرات (8 إلى 12 سطراً)، وفقرتان أو ثلاث فقط إن كانت المعلومات قليلة' : 'النص في 4 إلى 6 فقرات (8 إلى 12 سطراً)') + ' تفصل بينها سطر فارغ"}' + (kindKey === 'press' ? ' انسب المعلومة إلى مصدرها بعبارة مثل «بحسب» أو «ذكرت»، ولا تضف أي تفصيل أو رقم أو اسم أو تصريح غير موجود في الوقائع، واذكر إن كانت المعلومة شائعة غير مؤكدة. لا تستنتج نتيجة من كلمة مثل «بثلاثية» أو «برباعية» (لا تضف «نظيفة» ولا رقماً للخاسر): اكتب النتيجة الرقمية فقط كما وردت في الوقائع أو في «سياق من بيانات AZ SPORT». واكتب كل نتيجة بالأرقام (مثل 1-1 أو 2-0) لا بالكلمات مثل «بهدفين» أو «بهدف لمثله». إن وردت في الوقائع نتيجة مباراة أو تصريح عن هدف فيها فقد أقيمت فعلاً، فلا تصفها بأنها «مرتقبة» أو «قادمة» ولا يكن العنوان «قبل المواجهة». لا تحشُ النص بكلام عام، ولا تنسب للمصدر «ترقباً» أو «تساؤلات» أو دافعاً أو تفسيراً لم يذكره. العنوان يذكر صاحب الخبر والحدث الحقيقي كما في الوقائع، لا وصفاً عاماً مثل «كواليس» أو «رد فعل» أو «تألق» وحده.' : '');
  let out = null, lastErr = '';
  if (G) { // غرفة تحرير بمفتاح Gemini خاص بها (حد يومي مستقل لكل غرفة)
    try { const r = await gemini(env, KV, 'الوقائع:\n' + facts, { sys: system, json: true, temp: 0.4, key: G.key, cap: G.cap, capKey: G.capKey, models: DESK_MODELS });
      out = parseAI({ response: r.text }); if (out && out.body) out.model = r.model; else { out = null; lastErr = 'رد غير مفهوم'; } } catch (e) { lastErr = String(e.message || e).slice(0, 160); }
  }
  // Gemini يرفض أحياناً بحسب موقع مركز Cloudflare الذي شغّل المهمة («User location is not supported»): نكتب بـ Workers AI ضمن السقف اليومي المجاني بدل ضياع الخبر
  const geoFb = !!(G && !out && /location is not supported/i.test(lastErr) && used < AI_DAILY_CAP);
  for (const model of (G && !geoFb ? [] : AI_MODELS)) {
    try {
      // مهلة 75 ثانية لكل نموذج حتى لا يعلق النشر
      const r = await Promise.race([env.AI.run(model, { messages: [{ role: 'system', content: system }, { role: 'user', content: 'الوقائع:\n' + facts }], max_tokens: 2600, temperature: 0.4 }),
        new Promise((_, rej) => setTimeout(() => rej(new Error('انتهت مهلة النموذج')), 75000))]);
      out = parseAI(r);
      if (out && out.body) { out.model = model; break; }
      out = null;
      lastErr = 'رد غير مفهوم: ' + rawAI(r).slice(0, 120);
    } catch (e) { lastErr = String(e.message || e).slice(0, 160); }
  }
  if (!out || !out.body) return { error: 'تعذّر على المساعد الكتابة الآن: ' + lastErr };
  out.title = String(out.title || '').replace(/^[#\s*]+/, '').trim();   // عناوين بدأت بـ «## » من تنسيق النموذج
  // فحص 21 ديسمبر: تقرير m5795568 نُشر بعنوان «المضيف برايتون 4-0 الضيف إبسويتش» — كلمتا الصيغة «المضيف/الضيف» تُحذفان إن كتبهما النموذج حرفياً
  out.title = out.title.replace(/^(?:الفريق\s+)?المضيف\s+/, '').replace(/(\d+\s*-\s*\d+)\s+(?:الفريق\s+)?الضيف\s+/, '$1 ').trim();
  // فحص 29 ديسمبر: معاينة m5795588p نُشرت بعنوان انتهى بـ«...» كتبه النموذج — النقاط أو علامة الحذف في آخر العنوان تُحذف
  out.title = out.title.replace(/\s*(?:\.{2,}|…)\s*$/, '').trim();
  if (!G || geoFb) await KV.put(day, String(used + 1), { expirationTtl: 172800 });
  // عنوان هو اسم قسم (مثل «التفاصيل» في الخبر nbe9f51de8de11f) أو قصير جداً: لا يُنشر، ويُعاد المحاولة في الدورة التالية (بعد احتساب الطلب في السقف)
  if (out.title.length < 12 || /^(تفاصيل الخبر|التفاصيل|بالأرقام|الأرقام والترتيب|ماذا بعد[؟?]?)$/.test(out.title)) return { error: 'عنوان غير صالح من النموذج' };
  // فحص 20 ديسمبر: خبر r536-2026-12-20 نُشر بعنوان هو اسم قسم («تفاصيل الصدارة»، كلمتان) ونص من فقرة واحدة بعد ضياع بقية الرد — العنوان الحقيقي يذكر اسماً وحدثاً، والنص الأقصر من 250 حرفاً لا يُنشر ويُعاد في الدورة التالية
  if (out.title.split(/\s+/).filter(Boolean).length <= 2) return { error: 'عنوان غير صالح من النموذج' };
  // فحص 21 ديسمبر: قصة s53-6379-2026-12-21 نُشرت بعنوان هو تاريخ اليوم («الاثنين، 21 ديسمبر 2026») والعنوان الحقيقي انزاح إلى الملخص — العنوان الذي هو تاريخ فقط لا يُنشر
  if (/^(?:(?:ال)?(?:أحد|اثنين|إثنين|ثلاثاء|أربعاء|خميس|جمعة|سبت)،?\s*)?\d{1,2}\s+\S+\s+\d{4}\s*$/.test(out.title)) return { error: 'عنوان غير صالح من النموذج' };
  if (String(out.body).replace(/^##.*$/gm, '').replace(/\s*(حرّره صحفيو )?AZ ?SPORT.*azsport\.net\s*$/i, '').trim().length < 250) return { error: 'نص قصير من النموذج' };
  // ملخص انتهى في منتصف جملة (مثل «وفي سياق آخر، ذكرت كووورة»): تُحذف الجملة الناقصة الأخيرة فقط
  if (out.summary && !/[.!؟?»")…]\s*$/.test(out.summary)) { const s = String(out.summary), c = Math.max(...['.', '!', '؟', '?', '»', '…'].map(p => s.lastIndexOf(p))); if (c > 60) out.summary = s.slice(0, c + 1); }
  // توقيع AZ SPORT في نهاية كل تقرير
  // أخطاء متكررة في صياغة النموذج: «شبكة التواصل» بدل اسم المصدر، و«0 تعادلات و1 خسارة»
  const fixT = t => String(t || '').split('شبكة التواصل الإخبارية').join('شبكة تواصل الإخبارية').split('شبكات التواصل الإخبارية').join('شبكة تواصل الإخبارية').replace(/(\d+) (فوزاً|انتصارات) و0 تعادلات? و1 خسارة/g, '$1 $2 وخسارة واحدة').replace(/(^|\s)1 فوزاً/g, '$1فوزاً واحداً').replace(/ و2 تعادلات?(?=[\s،.])/g, ' وتعادلين').replace(/ و1 خسارة(?=[\s،.])/g, ' وخسارة واحدة').replace(/ و2 (خسارات|خسارة)(?=[\s،.])/g, ' وخسارتين').replace(/الدوري الفرنلي/g, 'الدوري الفرنسي').replace(/ و0 تعادلا?ت?(?= و)/g, ' دون تعادل').replace(/(^|[\s\u00a0])t(?=[\u0600-\u06FF])/g, (x, a, i, str) => a + (str[i + x.length] === 'ت' ? '' : 'ت')).replace(/(^|[\s،.])(ي|ت)تصدر(\s+(?:[^\s،.]+\s+){1,4}?)(?:في\s+)?(?=المركز\s+(?!الأول))/g, (x, a, p, mid) => a + (p === 'ي' ? 'يحتل' : 'تحتل') + mid);  // تناقض «يتصدر بايرن ميونخ المركز الرابع» تكرر في أخبار كثيرة (ART_FIXES: كادش، الزمالك، بايرن — فحص 1 يناير 2027): «يتصدر» قبل مركز غير الأول تصبح «يحتل»؛ «10 انتصارات و2 تعادلات» تكررت في عدة أخبار؛ حرف «t» لاتيني مكان «ت» في أول الكلمة («tجاوز» و«tشير» في خبر النصر s536-101918 — فحص 24 ديسمبر)
  const rawBody = String(out.body).replace(/\s*(حرّره صحفيو )?AZ ?SPORT.*azsport\.net\s*$/i, '').trim();
  // نص قصير توقف في منتصف كلمة (مثل «لم يسبق له مث»): لا يُنشر، ويُعاد المحاولة في الدورة التالية
  if (rawBody.replace(/^##.*$/gm, '').trim().length < 400 && !/[.!؟?»")…:]\s*$/.test(rawBody)) return { error: 'نص مبتور من النموذج' };
  // نص طويل انتهى في منتصف جملة (مثل «حيث قد يرى هذا التعاقد الجديد قوة»): تُحذف الجملة الناقصة الأخيرة فقط
  let fullBody = rawBody;
  if (!/[.!؟?»")…:]\s*$/.test(fullBody)) { const cut = Math.max(...['.', '!', '؟', '?', '»', '…'].map(p => fullBody.lastIndexOf(p))); if (cut > 200) fullBody = fullBody.slice(0, cut + 1).replace(/\n+##[^\n]*$/, '').trim(); }
  // فقرة مكررة حرفياً (ظهرت فقرة الأهداف مرتين في تقرير برينتفورد ونيوكاسل m5795567 — فحص 20 ديسمبر): تبقى أول نسخة فقط
  { const seen = new Set(); fullBody = fullBody.split(/\n\s*\n/).filter(p => { const k = p.trim(); if (k.length < 40 || /^##/.test(k)) return true; if (seen.has(k)) return false; seen.add(k); return true; }).join('\n\n'); }
  const body = fixT(fullBody) + '\n\nحرّره صحفيو AZ SPORT — azsport.net';
  return { title: fixT(out.title).slice(0, 200), summary: fixT(out.summary).slice(0, 400), body: body.slice(0, 12000), left: AI_DAILY_CAP - used - 1 };
}

/* ---------- الطيار الآلي: كل ساعة يكتب وينشر تقارير ومعاينات أصلية من بيانات المباريات ---------- */
const AUTO_PER_RUN = 2;                 // خبران كل ساعة
const AUTO_DAILY = 24;                  // ويبقى 6 من الحصة المجانية للمحررين
const AUTO_COMPS = [47, 87, 55, 54, 53, 42, 73, 10216, 536, 519, 538, 535, 530, 544, 516, 526, 525, 77, 50, 524, 529, 268, 112, 45, 130];
const SITE = 'https://azsport.net';

async function playerNamesAr(env) {
  // القاموس اليدوي من ملفات الموقع مباشرة (ربط ASSETS): كان الجلب عبر الدومين يفشل فيُحفظ قاموس فارغ يوماً كاملاً فتتقدّم عليه أسماء ويكي داتا الخاطئة
  const base = await cached('pn3', 'ar', 3600, async () => {   // ساعة واحدة: تصحيحات القاموس اليدوي تظهر سريعاً
    const u = SITE + '/assets/data/players-ar.json', r = env && env.ASSETS ? await env.ASSETS.fetch(new Request(u)) : await fetch(u);
    const m = r.ok ? await r.json() : null; if (!m || !Object.keys(m).length) throw new Error('players-ar ' + r.status); return { map: m };
  }, { waitUntil: () => {} });
  const wd = env && env.ARTICLES ? JSON.parse(((await env.ARTICLES.get('pn:wd')) || '{}').replace(/_/g, ' ')) : {};
  return { map: { ...(await plAiAr(env)), ...wd, ...((base && base.map) || {}) } };   // قاموسنا اليدوي أولاً، ثم ويكي داتا، ثم التعريب الآلي
}
function factsFromMatch(m, PN) {
  const H = m.home.name_ar || m.home.name, A = m.away.name_ar || m.away.name, n = p => (p && (PN[p.id] || p.name)) || '';
  const L = [];
  L.push(`المباراة: ${H} ضد ${A} — ${m.comp_name_ar || ''}${m.round_ar ? ' — ' + m.round_ar : ''}`);
  if (m.venue && (m.venue.name_ar || m.venue.name_en)) L.push(`الملعب: ${m.venue.name_ar || m.venue.name_en}${m.venue.city ? '، ' + m.venue.city : ''}`);
  if (m.status === 'finished' || m.status === 'awarded') {
    L.push(`النتيجة النهائية: ${H} ${m.score.home} - ${m.score.away} ${A}`);
    // سطر صريح بالفائز: النماذج الصغيرة كانت تعكس الفائز في العنوان (مثل «ميلان يفوز» والنتيجة كالياري 1-0 ميلان)
    const sh = +m.score.home, sa = +m.score.away;
    if (sh === sa) L.push(`الحصيلة: تعادل ${H} و${A} ${sh}-${sa} (لا فائز)`);
    else L.push(`الحصيلة: الفائز ${sh > sa ? H : A} بنتيجة ${Math.max(sh, sa)}-${Math.min(sh, sa)}، والخاسر ${sh > sa ? A : H}${sh > sa ? ' (المضيف فاز على أرضه)' : ' (الضيف فاز خارج أرضه)'} — لا تعكس الفائز في العنوان أو النص`);
    if (m.halftime_score) L.push(`نتيجة الشوط الأول: ${m.halftime_score.home} - ${m.halftime_score.away}`);
    for (const e of m.events || []) {
      const who = e.team === 'home' ? H : A;
      if (/goal/.test(e.type)) L.push(`هدف ${e.type === 'own_goal' ? 'عكسي ' : ''}لـ${who} في الدقيقة ${e.minute}${e.added ? '+' + e.added : ''}: ${n(e.player)}${e.how && e.how.ar ? ' (' + e.how.ar + ')' : ''}${e.assist ? '، بصناعة ' + n(e.assist) : ''}`);
      if (/red/.test(e.type)) L.push(`بطاقة حمراء لـ${n(e.player)} (${who}) في الدقيقة ${e.minute}`);
      if (e.type === 'missed_penalty') L.push(`ركلة جزاء ضائعة لـ${n(e.player)} (${who})`);
    }
    for (const g of m.stats || []) for (const it of g.items || []) {
      const K = { BallPossesion: 'الاستحواذ %', expected_goals: 'الأهداف المتوقعة xG', total_shots: 'التسديدات', ShotsOnTarget: 'التسديدات على المرمى', big_chance: 'الفرص المحققة', corners: 'الركنيات' };
      if (K[it.key] && !L.some(x => x.startsWith(K[it.key]))) L.push(`${K[it.key]}: ${H} ${it.home} - ${it.away} ${A}`);
    }
    let best = null;
    for (const k of ['home', 'away']) for (const p of ((m.lineups && m.lineups[k] && m.lineups[k].starters) || [])) if (p.rating && (!best || p.rating > best.p.rating)) best = { p, t: k === 'home' ? H : A };
    if (best) L.push(`أعلى تقييم في المباراة: ${n(best.p)} (${best.t}) بتقييم ${best.p.rating}`);
    for (const f of m.firsts || []) if (f.kind === 'first_goal_season') L.push(`${PN[f.player] || f.name} سجل هدفه الأول هذا الموسم`);
  } else {
    // الموعد بصيغة صريحة (اليوم والتاريخ والساعة) بتوقيت الإمارات: كان يُمرَّر توقيت غرينتش الخام موسوماً «بتوقيت الإمارات» فكتب النموذج يوم النشر بدل يوم المباراة (معاينة إيفرتون وسندرلاند 26 ديسمبر كُتبت «الجمعة 25 ديسمبر»)
    const ko = Date.parse(m.kickoff_utc || m.kickoff || '');
    L.push(isNaN(ko) ? `موعد الانطلاق: ${m.kickoff_utc || m.kickoff || 'غير محدد'}` : `موعد الانطلاق: ${new Date(ko).toLocaleString('ar', { timeZone: 'Asia/Dubai', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })} بتوقيت الإمارات — اذكر هذا اليوم والتاريخ حرفياً، فقد يختلفان عن تاريخ النشر، واكتب الساعة بالأرقام كما هي هنا (مثل 19:00) لا بالكلمات ولا محوّلة إلى نظام 12 ساعة`);
    const wp = (m.winprob_prematch || m.winprob || {}).p;
    if (wp) L.push(`احتمالات النتيجة حسب نموذج البيانات: فوز ${H} ${Math.round(wp[0] * 100)}%، تعادل ${Math.round(wp[1] * 100)}%، فوز ${A} ${Math.round(wp[2] * 100)}%`);
    if (m.h2h && m.h2h.summary) L.push(`المواجهات السابقة: فوز ${H} ${m.h2h.summary.home_wins || 0}، تعادل ${m.h2h.summary.draws || 0}، فوز ${A} ${m.h2h.summary.away_wins || 0}`);
    for (const x of ((m.h2h && m.h2h.matches) || []).filter(x => x.score).slice(0, 3)) L.push(`مواجهة سابقة: ${x.home.name_ar || x.home.name} ${x.score.home}-${x.score.away} ${x.away.name_ar || x.away.name}`);
    if (m.referee) L.push(`الحكم: ${m.referee.name}`);
  }
  L.push('ملاحظة للمحرر: اكتب كل الأسماء الأجنبية (لاعبين وأندية وملاعب) بحروف عربية، ولا تترك أي كلمة بحروف لاتينية في العنوان أو الملخص أو النص.');
  return L.join('\n');
}
// تشغيل مع تسجيل النتيجة (تظهر في /autopilot-status)
async function runAutopilot(env, ctx, force, limit, opts) {
  let r;
  if (env.ARTICLES) await repairArticles(env.ARTICLES).catch(() => 0);
  try { r = await autopilot(env, ctx, force, limit, opts); } catch (e) { r = { error: String(e && e.stack || e).slice(0, 400) }; }
  if (env.ARTICLES) await env.ARTICLES.put('auto:last', JSON.stringify({ at: new Date().toISOString(), force: !!force, ...r }));
  return r;
}
async function autopilot(env, ctx, force, limit, opts) {
  const PER = limit || AUTO_PER_RUN, errs = [];
  if (!env.AI || !env.ARTICLES) return { skipped: 'AI أو المخزن غير مربوط' };
  const KV = env.ARTICLES, day = new Date().toISOString().slice(0, 10), key = 'auto:' + day;
  const done = +((await KV.get(key)) || 0);
  if (done >= AUTO_DAILY && !force) return { skipped: 'الحد اليومي للطيار الآلي' };
  const t = today(), y = shift(t, -1), tm = shift(t, 1);
  const days = await Promise.all([y, t, tm].map(d => tifo('all/' + d.replace(/-/g, '') + '.json').catch(() => ({ leagues: [] }))));
  const pri = id => { const i = AUTO_COMPS.indexOf(id); return i < 0 ? 99 : i; };
  const cand = [];
  for (const d of days) for (const l of d.leagues || []) if (pri(l.id) < 99) for (const m of l.matches || []) {
    if (m.status === 'finished') cand.push({ id: m.id, kind: 'report', p: pri(l.id) });
    const hrs = (new Date(m.utc) - Date.now()) / 36e5;
    if (m.status === 'scheduled' && hrs > 1 && hrs < 26 && pri(l.id) < 9) cand.push({ id: m.id, kind: 'preview', p: pri(l.id) + 0.5 });
  }
  cand.sort((a, b) => a.p - b.p);
  const PN = (await playerNamesAr(env)).map || {};
  const published = await weekly(env, KV, PN, force ? 0 : Math.min(2, AUTO_DAILY - done));
  // تنويع: معظم الخانات لأخبار غير المباريات (انتقالات، إصابات، تصريحات، منتخبات، قصص)، ومباراة كبيرة واحدة على الأكثر
  const hour = uaeNow().getUTCHours(), mode = (opts && opts.mode) || '';
  const newsSlots = mode === 'news' ? PER : mode === 'match' ? 0 : (hour % 2 === 0 ? PER : Math.max(1, PER - 1));
  for (let i = 0; published.length < PER && i < newsSlots; i++) {
    const r = (hour + i) % 3 === 2 ? (await storyArticle(env, KV, PN).catch(e => ({ error: String(e) }))) || (await pressArticle(env, KV, PN).catch(e => ({ error: String(e) })))
                                   : (await pressArticle(env, KV, PN).catch(e => ({ error: String(e) }))) || (await storyArticle(env, KV, PN).catch(e => ({ error: String(e) })));
    if (!r) break;
    if (r.error) { errs.push(String(r.error).slice(0, 160)); if (r.status === 429 || errs.length >= 2) break; continue; }
    published.push(r.id);
  }
  for (const c of cand) {
    if (published.length >= PER || mode === 'news') break;
    if (c.p >= 6 && mode !== 'match') continue;   // المباريات: الدوريات الكبرى وأبطال أوروبا فقط
    if (await KV.get('pub:' + c.kind + ':' + c.id)) continue;
    let m; try { m = await tifo('match/' + c.id + '.json'); } catch (e) { continue; }
    const g = await generate(env, KV, factsFromMatch(m, PN), c.kind);
    // فحص 21 ديسمبر: تقرير m5795573 نُشر بعنوان «Nottingham Forest 2-1 Everton» — الاسم الإنجليزي للفريق يُستبدل بالعربي، والعنوان الذي يبقى بحروف لاتينية لا يُنشر (كما في الأخبار الصحفية)
    if (!g.error) { for (const t of [m.home, m.away]) if (t && t.name && t.name_ar && t.name !== t.name_ar) for (const k of ['title', 'summary', 'body']) g[k] = String(g[k] || '').split(t.name).join(t.name_ar);
      if (/[A-Za-z]{3,}/.test(g.title)) g.error = 'عنوان بحروف لاتينية من النموذج';
      // فحص 29 ديسمبر: النموذج ظل يكتب الساعة بالكلمات مشوّهة رغم التعليمات (معاينتا m5795594p وm5795590p: «الثالثة والثلاثين دقيقة بعد منتصف الليل» لمباراة 23:30) — تُستبدل بالساعة الرقمية من بيانات المباراة
      const ko = Date.parse(m.kickoff_utc || ''); if (!isNaN(ko)) { const hm = new Date(ko + 4 * 3600e3).toISOString().slice(11, 16); for (const k of ['summary', 'body']) g[k] = String(g[k] || '').replace(/الساعة\s+(?!\d)[^\d.،\n]{2,70}?(?=\s*،?\s*بتوقيت الإمارات)/g, 'الساعة ' + hm); } }
    if (g.error) { errs.push(String(g.error).slice(0, 160)); if (g.status === 429 || errs.length >= 2) break; continue; }
    const id = 'm' + c.id + (c.kind === 'preview' ? 'p' : '');
    const card = { kind: c.kind, comp: m.comp_name_ar || '', home: { id: m.home.id, name: m.home.name_ar || m.home.name, logo: m.home.logo }, away: { id: m.away.id, name: m.away.name_ar || m.away.name, logo: m.away.logo },
      score: c.kind === 'report' ? m.score : null, kickoff: m.kickoff_utc, match: m.id };
    const a = { id, title: g.title, summary: g.summary, body: g.body, image: null, card, imageCredit: '', category: c.kind === 'report' ? 'تقارير المباريات' : 'معاينات',
      author: 'صحفيو AZ SPORT', auto: true, sources: [], tags: [{ kind: 'team', id: m.home.id, name: card.home.name }, { kind: 'team', id: m.away.id, name: card.away.name }].concat(m.comp ? [{ kind: 'comp', id: m.comp, name: m.comp_name_ar || '' }] : []),
      at: new Date().toISOString(), updated: new Date().toISOString() };
    a.tags = await enrichTags(a.tags, [a.title, a.summary].join(' '), null, env).catch(() => a.tags);
    await KV.put('a:' + id, JSON.stringify(a));
    const list = JSON.parse((await KV.get('index')) || '[]').filter(x => x.id !== id);
    list.unshift({ id, title: a.title, summary: a.summary, image: null, card, category: a.category, author: a.author, at: a.at, tags: a.tags });
    await KV.put('index', JSON.stringify(list.slice(0, 500)));
    await KV.put('pub:' + c.kind + ':' + c.id, '1', { expirationTtl: 1209600 });
    await editorReview(env, KV, a).catch(() => null);
    published.push(id);
  }
  if (published.length) await KV.put(key, String(done + published.length), { expirationTtl: 172800 });
  return { published, candidates: cand.length, errors: errs };
}

/* ---------- المشرف التحريري: يراجع كل خبر بعد نشره ويعطي فريق الكتابة 10 انتقادات بنّاءة تُطبَّق في الخبر التالي ---------- */
const ED_DAILY = 40;
async function editorReview(env, KV, a) {
  if (!env.AI || !a || !a.body) return null;
  const day = 'edc:' + new Date().toISOString().slice(0, 10), used = +((await KV.get(day)) || 0);
  if (used >= ED_DAILY) return null;
  const prev = JSON.parse((await KV.get('ed:notes')) || 'null');
  const sys = 'أنت رئيس تحرير صارم في موقع AZ SPORT لكرة القدم، مسؤول عن فريق الكتابة. راجع الخبر التالي وقدّم بالضبط 10 انتقادات بنّاءة محددة وقابلة للتطبيق في الأخبار القادمة، تغطي: العنوان الرئيسي، العنوان الفرعي، الافتتاحية، تقسيم المقال والعناوين الفرعية، نسبة المعلومة للمصدر، استخدام الأرقام والسياق، اللغة والأسلوب، الطول والإيقاع، الخاتمة، الجاذبية للقارئ العربي. ' +
    'كل انتقاد جملة واحدة قصيرة تبدأ بفعل أمر (مثل: «اجعل»، «ابدأ»، «أضف»). لا تكرر ملاحظات سابقة إن طُبّقت جيداً، وقدّم ملاحظات جديدة ترفع المستوى. أعد JSON فقط: {"score": رقم من 1 إلى 10, "critiques": ["...", "... (10 عناصر)"]}';
  const txt = `العنوان: ${a.title}\nالعنوان الفرعي: ${a.summary || ''}\nالتصنيف: ${a.category || ''}\nالنص:\n${String(a.body).slice(0, 3500)}` + (prev && prev.notes ? '\n\nالملاحظات السابقة: ' + prev.notes.join(' | ') : '');
  for (const model of AI_MODELS) {
    try {
      const r = await Promise.race([env.AI.run(model, { messages: [{ role: 'system', content: sys }, { role: 'user', content: txt }], max_tokens: 1200, temperature: 0.5 }), new Promise((_, rej) => setTimeout(() => rej(new Error('مهلة')), 60000))]);
      let o = r && r.response && typeof r.response === 'object' ? r.response : null;
      if (!o) { const t = rawAI(r).replace(/<think>[\s\S]*?<\/think>/g, '').replace(/```(?:json)?/g, ''); const m = /\{[\s\S]*\}/.exec(t); try { o = m && JSON.parse(m[0]); } catch (e) { o = null; } }
      const list = o && Array.isArray(o.critiques) ? o.critiques.map(x => String(x).trim()).filter(x => x.length > 8).slice(0, 10) : [];
      if (list.length < 5) continue;
      await KV.put(day, String(used + 1), { expirationTtl: 172800 });
      const notes = { notes: list, score: +o.score || null, article: a.id, title: a.title, at: new Date().toISOString(), reviews: ((prev && prev.reviews) || 0) + 1 };
      await KV.put('ed:notes', JSON.stringify(notes));
      const log = JSON.parse((await KV.get('ed:log')) || '[]'); log.unshift({ id: a.id, title: a.title, score: notes.score, at: notes.at, notes: list });
      await KV.put('ed:log', JSON.stringify(log.slice(0, 30)));
      return notes;
    } catch (e) {}
  }
  return null;
}

/* ---------- مكتب الأخبار المتنوعة: انتقالات، إصابات، تصريحات، منتخبات، أخبار الأندية + قصص اللاعبين والفرق ---------- */
// أسماء المصادر بالعربية (كان النموذج ينقلها بحروف لاتينية إلى النص والبطاقة)
const SRC_AR = [[/youlyou/i, 'موقع يوليو'], [/ajnet\.me|aljazeera\.net/i, 'الجزيرة نت'], [/masrawy/i, 'مصراوي'], [/win\s*win/i, 'وين وين'], [/365\s*scores/i, '365 سكورز'], [/radio\s*mars/i, 'راديو مارس'], [/argaam/i, 'أرقام'], [/lematin\s*sports?/i, 'لوماتان سبورت'], [/kooora/i, 'كووورة'], [/yallakora|yalla\s*kora/i, 'يلاكورة'], [/filgoal/i, 'في الجول'], [/hesport/i, 'هسبورت'], [/youm7/i, 'اليوم السابع'], [/shorouknews/i, 'الشروق'], [/elbalad/i, 'صدى البلد'], [/almasryalyoum/i, 'المصري اليوم'], [/fabrizio\s*romano/i, 'فابريزيو رومانو'], [/mundo\s*deportivo/i, 'موندو ديبورتيفو'], [/^goal(\.com)?$/i, 'جول'], [/^espn/i, 'إي إس بي إن'], [/bein\s*sports?/i, 'بي إن سبورتس'], [/ngmalgmahir/i, 'نجم الجماهير'], [/vietnam\.vn/i, 'موقع فيتنام'], [/懂球帝|dongqiudi/i, 'دونغ تشيو دي'], [/marca/i, 'ماركا'], [/^as(\.com)?$/i, 'آس'], [/sky\s*sports?/i, 'سكاي سبورتس'], [/^bbc/i, 'بي بي سي'], [/france\s*24/i, 'فرانس 24'], [/elaph/i, 'إيلاف'], [/mea\s*news/i, 'ميا نيوز'], [/google\s*news/i, 'أخبار جوجل'], [/alghad\.tv/i, 'قناة الغد'], [/attasiaa/i, 'أتاسيا'], [/howl\.?link/i, 'هاول لينك'], [/guardian/i, 'الغارديان'], [/akhbaralyawm/i, 'أخبار اليوم'], [/annahar/i, 'النهار'],[/^el\s*sport/i, 'إلسبورت']];   // Mea News تكرر بحروف لاتينية داخل النص (فحص 6 ديسمبر)
const cardSrcAr = c => (c && c.source ? { ...c, source: String(c.source).split(' · ').map(srcAr).join(' · ') } : c);
const srcAr = n => { const t = String(n || '').replace(/^(https?:\/\/)?(www\.)?/i, '').replace(/\/+$/, '').trim(); const m = SRC_AR.find(([r]) => r.test(t)); return m ? m[1] : t; };
// أخبار البنوك (مثل «البنك الأهلي») ليست أخباراً كروية — نُسب خبر بنكي للنادي الأهلي في 6 ديسمبر
const PRESS_BAN = /WWE|مصارع|كرة السلة|كرة اليد|التنس|فورمولا|الكرة الطائرة|سباق|الملاكمة|جودو|كاراتيه|السباحة|البنك|مصرف|بلاتينم/;
function pressCat(s) {
  const t = s.title || '';
  if (s.kind === 'transfer' || /انتقال|يستهدف|التعاقد|صفقة|يرحل|ينضم|عرض|تجديد|الميركاتو|الشتوية/.test(t)) return 'انتقالات';
  if (s.kind === 'injury' || /إصاب|مصاب|يغيب|غياب|جراحة|تأهيل/.test(t)) return 'إصابات';
  if (/منتخب|المنتخبات|تصفيات|كأس العرب|كأس العالم|كأس آسيا|أمم أفريقيا/.test(t)) return 'منتخبات';
  if (s.kind === 'statement' || /ينتقد|يرد|تصريح|يعترف|يكشف|يؤكد|يهاجم|يشيد|رسالة|يتحدث/.test(t)) return 'تصريحات وآراء';
  if (s.kind === 'official' || /رسمي|رسميا|بيان|يعلن/.test(t)) return 'رسمي';
  return 'أخبار الأندية';
}

/* ---------- غرف التحرير حسب الدوري (لكل غرفة مفتاح Gemini خاص في إعدادات Cloudflare) ----------
   كل غرفة تكتب أخبار دوريها فقط، بوتيرة خاصة (every بالساعات)، وحد يومي = 24/every. بلا مفتاح أو بلا خبر جديد: لا تعمل ولا تصرف شيئاً.
   الأخبار من عناوين المصادر العربية (مع النسب والرابط) + سياق من بياناتنا؛ لا نصوص ولا صور منقولة. */
const DESK_MODELS = ['gemini-3.1-flash-lite', 'gemini-flash-lite-latest'];
const DESKS = [
  { key: 'saudi', name: 'الدوري السعودي', env: 'GEMINI_KEY_SAUDI', comps: [536], every: 2, off: 0 },
  { key: 'egypt', name: 'الدوري المصري', env: 'GEMINI_KEY_EGYPT', comps: [519], every: 2, off: 1 },
  { key: 'uae', name: 'الدوري الإماراتي', env: 'GEMINI_KEY_UAE', comps: [538], every: 3, off: 0 },
  { key: 'jordan', name: 'الدوري الأردني', env: 'GEMINI_KEY_JORDAN', comps: [], every: 3, off: 1, // أندية الأردن في Tifo بمعرّفات مصدر آخر، فنطابق بالنص
    // «سحاب» و«معان» و«السلط» كلمات قصيرة تطابق «انسحاب» و«معاناة» و«السلطات» (خبر الزمالك n3a00b0db8e60b9 نُسب للأردن) — نشترط ألا تكون داخل كلمة
    match: /الأردن|الوحدات|الحسين إربد|الرمثا|البقعة|الفيصلي الأردني|(?<![\u0621-\u064A])(?:السلط|سحاب|معان)(?![\u0621-\u064A])/ },
  { key: 'morocco', name: 'الدوري المغربي', env: 'GEMINI_KEY_MOROCCO', comps: [530], every: 2, off: 0 },
  { key: 'algeria', name: 'الدوري الجزائري', env: 'GEMINI_KEY_ALGERIA', comps: [516], every: 3, off: 2 },
  { key: 'iraq', name: 'الدوري العراقي', env: 'GEMINI_KEY_IRAQ', comps: [524], every: 3, off: 1 }
];
const DESK_MIN = [50, 52, 54, 56, 58, 48, 46], DESK_DAY_CAP = 68;  // ميزانية ≈ 68 خبراً يومياً (≈ 5$ شهرياً)
async function deskRun(env, D) {
  const key = env[D.env]; if (!key || !(D.comps.length || D.match)) return { skipped: true };
  if (uaeNow().getUTCHours() % D.every !== (D.off || 0)) return { skipped: true };   // توزيع الغرف على ساعات اليوم بدل أن تعمل معاً
  const tk = 'dk:total:' + uaeDay(); if (+((await env.ARTICLES.get(tk)) || 0) >= DESK_DAY_CAP) return { skipped: 'الحد اليومي الكلي' };
  const KV = env.ARTICLES, M = await classMaps().catch(() => ({ team: {} })), PN = (await playerNamesAr(env)).map || {};
  const inLeague = (ents, st) => ents.some(e => e.kind === 'team' && D.comps.includes(M.team[e.id])) || !!(D.match && D.match.test((st.title || '') + ' ' + (st.summary || '')));
  const gen = { key, cap: Math.ceil(24 / D.every), capKey: 'dk:' + D.key + ':' + uaeDay() };
  let r = await pressArticle(env, KV, PN, { only: inLeague, region: D.key, gen });
  // بديل من بياناتنا حين لا يوجد خبر صحفي جديد للدوري: ملخص نتائج الأيام الأخيرة والترتيب (مرة كل 3 أيام لكل غرفة)
  if (!r && D.comps.length) {
    const dk = 'dk:dig:' + D.key + ':' + Math.floor(Date.now() / 2592e5);
    if (!(await KV.get(dk))) {
      const f = await roundFacts(D.comps[0]).catch(() => null);
      if (f) {
        await KV.put(dk, '1', { expirationTtl: 345600 });
        const g = await generate(env, KV, f.facts, 'digest', gen);
        if (!g.error) {
          const now = new Date().toISOString(), id = 'd' + D.key + '-' + uaeDay();
          await saveArticle(KV, { id, title: g.title, summary: g.summary, body: g.body, image: null, card: { kind: 'digest', comp: f.name, label: 'حصاد الجولة', lead: f.teams[0] && f.teams[0].id }, imageCredit: '', category: 'ملخص الجولة',
            author: 'صحفيو AZ SPORT', auto: true, region: D.key, desk: 'arab', sources: [], tags: f.teams.concat([{ kind: 'comp', id: D.comps[0] }]), at: now, updated: now }, env);
          r = { id };
        } else r = { error: g.error };
      }
    }
  }
  if (r && r.id) await KV.put(tk, String(+((await KV.get(tk)) || 0) + 1), { expirationTtl: 172800 });
  await KV.put('dk:last:' + D.key, JSON.stringify({ at: new Date().toISOString(), r: r ? (r.error ? { error: String(r.error).slice(0, 160) } : { id: r.id }) : 'لا خبر جديد' }), { expirationTtl: 604800 });
  return r;
}
async function pressPick(KV, only) {
  const n = await tifo('news/latest.json');
  const list = [];
  for (const s of n.stories || []) {
    if (s.title_lang !== 'ar' || !s.title || PRESS_BAN.test(s.title) || s.kind === 'match') continue;
    // «القناة الناقلة» و«ملعب الاتحاد» و«الدوري المصري» و«حي/قاعة الزمالك» ليست أندية: أسقط فريقاً لا يرد اسمه إلا داخل هذه العبارات
    const rawT = [s.title, s.summary].concat((s.sources || []).map(x => x.title)).join(' '), cleanT = rawT.replace(/ملعب\s+الاتحاد|القنا[ةه]\s+الناقلة|القنوات\s+الناقلة|(?:ال)?دوري\s+(?:ال)?مصري|المصري\s+اليوم|العين\s+الإخبارية|الجزيرة\s+(?:نت|الرياضية|مباشر)|قنا[ةه]\s+الجزيرة|(?:قاع[ةه]|حي|منطق[ةه]|جزير[ةه])\s+الزمالك/g, ' ');
    // تيفو يربط «الأهلي» (المصري) أحياناً بشباب الأهلي الإماراتي: لا نقبل وسم شباب الأهلي إلا إن ورد اسمه صراحة (خبر سامي قمصان 6 ديسمبر)
    const ents = (s.entities || []).filter(e => (e.kind === 'team' || e.kind === 'player') && !(e.kind === 'team' && e.name && rawT.includes(e.name) && !cleanT.includes(e.name)) && !(e.kind === 'team' && e.name === 'شباب الأهلي' && !rawT.includes('شباب الأهلي')));
    if (!ents.length || (only && !only(ents, s))) continue;
    // «الأهلي» وحده اسم لعدة أندية (المصري والسعودي والقطري والأردني…): تيفو ربط خبر علي علوان والأهلي المصري بالأهلي السعودي فأُلحقت به نتائج ومواعيد نادٍ آخر (7 ديسمبر) — بلا تمييز صريح في النص لا نرسل سياق هذا الفريق
    for (const e of ents) if (e.kind === 'team' && e.name === 'الأهلي' && !/الأهلي\s+(?:المصري|السعودي|القطري|الأردني|البحريني|الليبي|طرابلس|بنغازي|جدة)|الراقي|القلعة\s+الحمراء/.test(rawT)) e.amb = true;
    // «النصر» كذلك (السعودي والإماراتي والليبي…): خبر غيابات النصر أمام «الوصل الإماراتي» (نخبة آسيا) أُلحقت به أرقام النصر الإماراتي ومواعيده (فحص 27 ديسمبر 08:20 مكة، n7b5af1e97e30f3)
    for (const e of ents) if (e.kind === 'team' && e.name === 'النصر' && !/النصر\s+(?:السعودي|الإماراتي|الليبي|العماني|العُماني|البحريني|الكويتي)|العالمي|فارس\s+نجد/.test(rawT)) e.amb = true;
    const cat = pressCat(s);
    const pri = ({ 'انتقالات': 0, 'إصابات': 0, 'منتخبات': 0.5, 'تصريحات وآراء': 1, 'رسمي': 1, 'أخبار الأندية': 2 })[cat] - Math.min(2, (s.sources || []).length - 1) * 0.6;
    list.push({ s, cat, ents, pri });
  }
  list.sort((a, b) => a.pri - b.pri);
  for (const c of list.slice(0, 40)) if (!(await KV.get('pub:press:' + c.s.id))) return c;
  return null;
}
// (ف) سياق حقيقي من بياناتنا للخبر: أرقام اللاعبين، ترتيب الفرق، آخر نتائجها ومباراتها القادمة
async function contextFacts(env, ents, PN) {
  const L = [], M = await classMaps().catch(() => ({ team: {} })), nm = await cached('nm', 'all', 86400, fetchNames, { waitUntil: () => {} }).catch(() => ({ teams: {} }));
  const tn = id => ((nm.teams || {})[id] || [])[1] || '';
  const teams = new Set();
  for (const e of ents.filter(x => x.kind === 'player').slice(0, 2)) {
    const p = await cached('py', String(e.id), 21600, () => fetchPlayer(String(e.id)), { waitUntil: () => {} }).catch(() => null);
    if (!p || !p.name) continue;
    const n = e.name || PN[e.id] || p.name, age = p.dob ? Math.floor((Date.now() - Date.parse(p.dob)) / 31557600000) : null;
    // تيفو متوقف: أرقام اللاعب في ملفه مجمّدة (خبر رونالدو 14 ديسمبر: «8 أهداف في 963 دقيقة» قديمة) — نرسل الاسم والفريق والعمر فقط
    // فحص ساعي 28 ديسمبر: خبر هالاند نسب له «6 أهداف في 450 دقيقة هذا الموسم» من ملف آخر مبارياته فيه 29 نوفمبر، ومجموع دقائق مبارياته المسجلة في الملف نفسه منذ يوليو أكبر بكثير — أرقام الموسم لا تُرسل إذا كان الملف قديماً (آخر مباراة قبل أكثر من 21 يوماً) أو تناقض قائمة مبارياته
    const pm = (p.matches || []).filter(x => x && x.date), lastD = pm.reduce((a, x) => x.date > a ? x.date : a, ''), sy = parseInt(String(p.season || ''), 10), sumMin = sy ? pm.filter(x => x.date >= sy + '-07-01').reduce((a, x) => a + (+x.minutes || 0), 0) : 0;
    const pStale = !lastD || Date.now() - Date.parse(lastD) > 21 * 864e5 || (sumMin > 0 && (+p.minutes || 0) < sumMin * 0.9);
    if (pStale || await tfDownNow()) { L.push(`- ${n}${p.team ? ' (لاعب ' + tn(p.team) + ')' : ''}${age ? '، ' + age + ' عاماً' : ''}.`); if (p.team) teams.add(+p.team); continue; }
    L.push(`- ${n}${p.team ? ' (لاعب ' + tn(p.team) + ')' : ''}${age ? '، ' + age + ' عاماً' : ''}: هذا الموسم ${p.goals ? nGoals(p.goals) : 'لم يسجل'} ${p.assists ? 'و' + nAst(p.assists) : ' دون أي تمريرة حاسمة'}${p.minutes >= 90 ? ' في ' + p.minutes + ' دقيقة لعب' : p.minutes > 0 ? ' (مشاركة محدودة لم تتجاوز ' + p.minutes + ' دقيقة)' : ' (لم يشارك بعد في المباريات)'}${p.rating ? '، ومعدل تقييمه ' + p.rating : ''}.`);
    if (p.team) teams.add(+p.team);
  }
  ents.filter(x => x.kind === 'team' && !x.amb).slice(0, 2).forEach(x => teams.add(+x.id));
  for (const id of [...teams].slice(0, 2)) {
    const comp = M.team[id]; if (!comp) continue;
    // تيفو متوقف: جدول API-Football مباشرة (afMemo نصف ساعة) لا نسخة تيفو المجمّدة المحفوظة في 'ts' (خبر فليك 12 ديسمبر: «39 نقطة من 14» والصحيح 45 من 16)
    const st = (TF2AF[comp] && env.API_FOOTBALL_KEY && await tfDownNow()) ? await fetchTifoStandings(comp).catch(() => null) : await cached('ts', String(comp), 1800, () => fetchTifoStandings(comp), { waitUntil: () => {} }).catch(() => null);
    // تيفو متوقف وفشل طلب API-Football (حد الطلبات في الدقيقة): يعود الجدول والمباريات من نسخة تيفو المجمّدة، فلا تُرسل للنموذج (خبرا آيت نوري 16 ديسمبر: «23 نقطة من 12» و«آخر نتائج 29 نوفمبر» وقد لعب سيتي 15 مباراة آخرها 3-3 مع تشيلسي)
    const frozen = !!TF2AF[comp] && await tfDownNow();
    const row = (frozen && (!st || st.src !== 'af')) ? null : st && st.groups && st.groups.flatMap(g => g.rows || []).find(r => r.team && r.team.id === id);
    const lg = ((M.comp || []).find(x => x[0] == comp) || [])[1];  // اسم الدوري مع المركز: المقالات كانت تنسب ترتيب الدوري المحلي للمباراة القارية
    const fx = await fxCached(comp, { waitUntil: () => {} }).catch(() => null);
    const mine = (frozen && (!fx || fx.src !== 'af')) ? [] : ((fx && fx.matches) || []).filter(m => m.home.id === id || m.away.id === id).map(m => ({ ...m }));
    // تيفو متوقف أو ملفه قديم: نكمل نتيجة المباراة المنتهية من لقطة API-Football المحفوظة (كُتب «نيوم يفرض التعادل على الخلود» من عنوان قديم وقد فاز الخلود 3-1)
    if (env.ARTICLES) for (const m of mine.filter(m => m.status !== 'finished' && !/postpon|cancel|abandon|suspend/i.test(m.status || '') && Date.parse(m.kickoff_utc) < Date.now() - 108e5 && Date.now() - Date.parse(m.kickoff_utc) < 3 * 86400000)) try {
      const kd = await env.ARTICLES.get('afday:' + localDay(m.kickoff_utc), 'json'); if (!kd || !kd.matches) continue;
      const one = [{ utcDate: m.kickoff_utc, status: 'SCHEDULED', home: { name: m.home.name_ar || m.home.name || '', en: m.home.name }, away: { name: m.away.name_ar || m.away.name || '', en: m.away.name }, score: null }];
      if (fuzzyOverlay(one, kd.matches.filter(x => x.status === 'FINISHED'), true, await teamTr(env).catch(() => null)) && one[0].status === 'FINISHED' && one[0].score && one[0].score.home != null) { m.status = 'finished'; m.score = { home: one[0].score.home, away: one[0].score.away }; m.afFill = true; }
    } catch (e) {}
    // ملف المباريات محفوظ حتى 6 ساعات (وأكثر إن توقف تيفو): مباراة بدأت ولم تُسجَّل نتيجتها تعني أن الترتيب وآخر النتائج سابقة لها، فلا تُرسل للنموذج (كتب «يحتل المركز الثالث برصيد 19» و«يسعى للعودة للانتصارات» بعد فوز لم يُحتسب)
    const stale = mine.some(m => m.afFill) || mine.some(m => m.status !== 'finished' && !/postpon|cancel|abandon|suspend/i.test(m.status || '') && Date.parse(m.kickoff_utc) < Date.now() && Date.now() - Date.parse(m.kickoff_utc) < 3 * 86400000);
    // ملف الترتيب أقدم من ملف المباريات (توقف تيفو 12 ديسمبر: «الهلال 33 نقطة من 12 مباراة» بعد تعادله الرابع عشر وقد بلغ 37): مباريات منتهية أكثر من عدد مباريات الصف = ترتيب قديم لا يُرسل
    const stTbl = !!row && mine.filter(m => m.status === 'finished').length > (+row.p || 0);
    if (row && !stale && !stTbl) L.push(`- ${tn(id)}: المركز ${rankAr(row.rank)}${lg ? ' في ' + lg : ''}${+row.rank > 1 ? ' (ليس المتصدر: لا تكتب «يتصدر» ولا «متصدر» عنه — خبر النصر 25 ديسمبر)' : ''} برصيد ${nPts(row.pts)} بعد ${nGames(row.p)} (${[row.w ? 'فاز ' + row.w : 'لم يفز', row.d ? 'تعادل ' + row.d : 'دون تعادل', row.l ? 'خسر ' + row.l : 'دون خسارة'].join(' و')}).`);  // «تعادل 0» كان النموذج يكتبه «وتعادلاً»؛ «ليس المتصدر» لأن النموذج كتب «ريال مدريد يتصدر» وهو الثاني (فحص 17 ديسمبر)
    const past = mine.filter(m => m.status === 'finished').sort((a, b) => Date.parse(a.kickoff_utc) - Date.parse(b.kickoff_utc)).slice(-3), next = mine.find(m => m.status === 'scheduled' && Date.parse(m.kickoff_utc) > Date.now());  // ملف تيفو قد يبقي مباراة لُعبت «مجدولة»
    // من منظور الفريق والأحدث أولاً (الصيغة «المضيف 0-1 الضيف» كان النموذج يقرؤها مقلوبة)؛ «ضيفه/مضيفه» صريحة لأن النموذج كتب «فوز على مضيفه ليفربول» وتشيلسي هو المضيف
    if (past.length && !stale) L.push(`- آخر نتائج ${tn(id)} في ${lg || 'الدوري'} فقط (الأحدث أولاً، أهداف ${tn(id)} أولاً): ` + past.slice().reverse().map(m => { const h = m.home.id === id, f = h ? m.score.home : m.score.away, a = h ? m.score.away : m.score.home, o = h ? (m.away.name_ar || m.away.name) : (m.home.name_ar || m.home.name); return `${f > a ? 'فوز على' : f < a ? 'خسارة أمام' : 'تعادل مع'} ${h ? 'ضيفه' : 'مضيفه'} ${o} (${h ? 'على أرضه' : 'خارج أرضه'}) ${f}-${a} (يوم ${new Date(m.kickoff_utc).toLocaleDateString('ar', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Dubai' })} بتوقيت الإمارات)`; }).join('، ') + '. اذكر يوم المباراة كما هو هنا مع عبارة «بتوقيت الإمارات» (مباراة منتصف الليل بتوقيت الإمارات تكون مساء اليوم السابق بتوقيت مكة)، ولا تصفها بـ«أمس» إلا إن كانت أمس فعلاً.');
    // خبر صحفي كُتب قبل مباراة لُعبت فعلاً (بايرن ضد بادربورن: «يواجه اختباراً صعباً» بعد فوزه 1-0): ننبّه النموذج أن المباراة بدأت أو انتهت قبل النشر
    for (const m of mine.filter(m => m.status !== 'finished' && !/postpon|cancel|abandon|suspend/i.test(m.status || '') && Date.parse(m.kickoff_utc) < Date.now() && Date.now() - Date.parse(m.kickoff_utc) < 3 * 86400000)) L.push(`- مباراة ${m.home.name_ar || m.home.name} ضد ${m.away.name_ar || m.away.name} (${new Date(m.kickoff_utc).toLocaleString('ar', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Dubai' })}) لُعبت أو بدأت قبل نشر هذا الخبر ولم تصلنا نتيجتها: لا تكتب عنها كمباراة قادمة، واكتب ما ورد في المصدر عنها بصيغة الماضي («قبل مواجهة…») دون اختراع نتيجتها.`);
    for (const m of mine.filter(m => m.afFill)) L.push(`- نتيجة مباراة ${m.home.name_ar || m.home.name} (المضيف) ضد ${m.away.name_ar || m.away.name} (${new Date(m.kickoff_utc).toLocaleString('ar', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Dubai' })}): ${m.home.name_ar || m.home.name} ${m.score.home}، ${m.away.name_ar || m.away.name} ${m.score.away} — انتهت قبل نشر هذا الخبر؛ اعتمد هذه النتيجة ولا تكتب عنها كمباراة قادمة، ولا تنقل من المصادر نتيجة تخالفها.`);
    if (next) L.push(`- مباراة ${tn(id)} القادمة في ${lg || 'الدوري'} (قد تسبقها مباراة في كأس أو بطولة قارية غير مذكورة هنا؛ لا تصفها بأنها المباراة القادمة مطلقاً): ${next.home.name_ar || next.home.name} ضد ${next.away.name_ar || next.away.name} يوم ${new Date(next.kickoff_utc).toLocaleString('ar', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Dubai' })} بتوقيت الإمارات (اذكر التوقيت مع اليوم؛ قد يختلف اليوم بتوقيت بلد المباراة).`);
  }
  return L.length ? ['سياق من بيانات AZ SPORT (أرقام حقيقية يمكن استخدامها في فقرة الخلفية):'].concat(L) : [];
}
async function pressArticle(env, KV, PN, D) {
  const c = await pressPick(KV, D && D.only); if (!c) return null;
  await KV.put('pub:press:' + c.s.id, '1', { expirationTtl: 1209600 });
  const s = c.s, srcs = (s.sources || []).slice(0, 4);
  const L = ['التصنيف: ' + c.cat, 'المعلومة كما نشرتها وسائل الإعلام:'];
  srcs.forEach(x => L.push(`- «${x.title || s.title}» (المصدر: ${srcAr(x.name)})`));
  if (s.summary) L.push('ملخص: ' + s.summary);
  L.push('الجهات المذكورة: ' + c.ents.map(e => (e.kind === 'player' ? 'اللاعب ' : '') + e.name).join('، '));
  if (s.kind === 'transfer' || c.cat === 'انتقالات') L.push('مرحلة الخبر: ' + ({ rumour: 'شائعة غير مؤكدة', talks: 'مفاوضات', agreed: 'اتفاق مبدئي', official: 'رسمي' }[s.stage] || 'غير مؤكد'));
  (await contextFacts(env, c.ents, PN).catch(() => [])).forEach(x => L.push(x));
  L.push('ملاحظة للمحرر: اكتب كل الأسماء الأجنبية (لاعبين ومدربين وأندية ووسائل إعلام) بحروف عربية، ولا تترك أي كلمة بحروف لاتينية في العنوان أو الملخص أو النص.');
  const g = await generate(env, KV, L.join('\n'), 'press', D && D.gen);
  if (g.error) return { error: g.error, status: g.status };
  // عنوان بحروف لاتينية («Hansi Flick يوضح موقفه…» 12 ديسمبر): لا يُنشر (القصة محجوزة في pub:press فلا تتكرر المحاولة عليها)
  if (/[A-Za-z]{3,}/.test(g.title)) return { error: 'عنوان بحروف لاتينية من النموذج' };
  const team = c.ents.find(e => e.kind === 'team'), player = c.ents.find(e => e.kind === 'player');
  const now = new Date().toISOString(), id = 'n' + s.id;
  const card = { kind: 'press', label: c.cat, source: srcs.map(x => srcAr(x.name)).slice(0, 2).join(' · '), team: team ? { id: team.id, name: team.name } : null, player: player ? { id: player.id, name: player.name } : null };
  await saveArticle(KV, { id, title: g.title, summary: g.summary, body: g.body, image: null, card, imageCredit: '', category: c.cat, author: 'صحفيو AZ SPORT', auto: true, ...(D && D.region ? { region: D.region, desk: 'arab' } : {}), heads: srcs.map(x => x.title || ''),
    sources: srcs.map(x => x.url).filter(Boolean), tags: c.ents.map(e => ({ kind: e.kind, id: e.id, name: e.name })), at: now, updated: now }, env);
  return { id };
}
// الموسم الأوروبي الجاري بصيغة تيفو «2026/2027» (يبدأ في يوليو)
function seasonNow() { const d = new Date(), y = d.getUTCFullYear(); return d.getUTCMonth() >= 6 ? y + '/' + (y + 1) : (y - 1) + '/' + y; }
// قصص من بياناتنا: سباق الهدافين في دوري، أو سلسلة/رقم قياسي لفريق
async function storyArticle(env, KV, PN) {
  const u = uaeNow(), day = u.toISOString().slice(0, 10), LG = [[47, 'الدوري الإنجليزي'], [87, 'الدوري الإسباني'], [55, 'الدوري الإيطالي'], [54, 'الدوري الألماني'], [53, 'الدوري الفرنسي'], [536, 'دوري روشن السعودي']];
  for (let k = 0; k < LG.length; k++) {
    const [comp, lname] = LG[(u.getUTCHours() + k) % LG.length];
    // (أ) سلسلة أو رقم قياسي مهدد لفريق قبل مباراته
    const fk = 'pub:streak:' + comp + ':' + day;
    // تيفو متوقف (tifo:down): ملف facts.json مجمّد، فلا قصص سلاسل منه (خبر ساسولو 12 ديسمبر «9 مباريات بلا فوز… قبل مباراته القادمة» نُشر بعد فوزه 1-0 على ليتشي)
    if (!(await KV.get(fk)) && !(await tfDownNow())) {
      const fx = await tifo(`comp/${comp}/facts.json`).catch(() => null);
      const all0 = fx && fx.matches ? Object.values(fx.matches).flat().filter(f => f.text_ar && f.team && (f.record_at_stake || (f.kind === 'unbeaten' && f.current >= 6) || (f.kind === 'scoring' && f.current >= 6) || (f.kind === 'winning' && f.current >= 3))) : [];
      // فحص 31 ديسمبر 17:20 مكة: قصة ملقا («21 مباراة بلا فوز» منسوبة لموسم 2026/2027) نُشرت 4 مرات (21 و28 و30 و31 ديسمبر) بالخطأ نفسه — لا قصة سلسلة للفريق نفسه قبل مرور 7 أيام
      const seen = {}; for (const t of [...new Set(all0.map(x => x.team))]) seen[t] = await KV.get('pub:streakteam:' + comp + ':' + t);
      const all = all0.filter(x => !seen[x.team]);
      if (all.length) {
        await KV.put(fk, '1', { expirationTtl: 172800 });
        const f = all.sort((a, b) => (b.record_at_stake ? 100 : 0) + b.current - ((a.record_at_stake ? 100 : 0) + a.current))[0];
        const same = all.filter(x => x.team === f.team).slice(0, 4);
        await KV.put('pub:streakteam:' + comp + ':' + f.team, '1', { expirationTtl: 7 * 86400 });
        const nm = await cached('nm', 'all', 86400, fetchNames, { waitUntil: () => {} }), tn = ((nm.teams || {})[f.team] || [])[1] || '';
        const facts = [`الدوري: ${lname}`, `الفريق: ${tn}`, 'أرقام وسلاسل الفريق الحالية قبل مباراته القادمة:'].concat(same.map(x => '- ' + x.text_ar + (x.record_at_stake ? (x.record != null && x.current > x.record ? ' (رقم قياسي جديد للفريق تحقق هذا الموسم)' : x.record != null && x.current === x.record ? (x.record_season && x.record_season === seasonNow() ? ' (هذه السلسلة الجارية هي نفسها الرقم القياسي للفريق في البيانات المتاحة وتحققت هذا الموسم؛ لا تكتب «يعادل» ولا «تجاوز» ولا «في تاريخ النادي»، ولا تنسب عدد مبارياتها إلى الموسم الحالي وحده فقد تمتد إلى الموسم الماضي)' : ' (معادلة الرقم القياسي للفريق، لا تجاوزه)') : ' (الرقم القياسي مهدد)') : '') + (x.record != null && x.record_season ? ` [الرقم الأطول: ${x.record} في موسم ${x.record_season}]` : '')))
          .concat(fx.since ? [`ملاحظة: «منذ ${fx.since}» تعني بداية البيانات المتاحة فقط، وليست بداية المسابقة ولا تاريخ النادي ولا موسم أي رقم؛ لا تذكر ${fx.since} إطلاقاً في العنوان أو الملخص أو النص، وموسم كل رقم مذكور بين قوسين مربعين.`] : []).concat(['اكتب المواسم في النص بلا أقواس مربعة (مثل: موسم 2023/2024).', 'لا تذكر مركز الفريق في الترتيب ولا صدارته (غير وارد هنا)، والسلسلة قد تمتد عبر أكثر من موسم فلا تكتب «منذ بداية الموسم»، ولا تصف سلسلة بأنها الأطول أو غير مسبوقة إلا إن كانت هي الرقم الأطول المذكور لها. ابدأ العنوان باسم الفريق ومعه الرقم الحقيقي.']).join('\n');
        const g = await generate(env, KV, facts + '\nاكتب كل الأسماء الأجنبية بحروف عربية (اسم الفريق كما ورد أعلاه)، ولا تترك أي كلمة بحروف لاتينية في العنوان أو الملخص أو النص.', 'story');
        if (g.error) return { error: g.error, status: g.status };
        // عنوان بحروف لاتينية («Hull City: 8 مباريات…» 22 ديسمبر): لا يُنشر (القصة محجوزة في pub:streak لليوم فلا تتكرر المحاولة)
        if (/[A-Za-z]{3,}/.test(g.title)) return { error: 'عنوان بحروف لاتينية من النموذج' };
        const now = new Date().toISOString(), id = 's' + comp + '-' + f.team + '-' + day;
        await saveArticle(KV, { id, title: g.title, summary: g.summary, body: g.body, image: null, card: { kind: 'story', label: 'أرقام وسلاسل · ' + lname, team: { id: f.team, name: tn } }, imageCredit: '', category: 'أرقام وتحليلات',
          author: 'صحفيو AZ SPORT', auto: true, sources: [], tags: [{ kind: 'team', id: f.team, name: tn }], at: now, updated: now }, env);
        return { id };
      }
    }
    // (ب) سباق الهدافين
    const rk = 'pub:race:' + comp + ':' + day.slice(0, 8) + Math.floor(+day.slice(8) / 4);   // مرة كل 4 أيام لكل دوري
    if (!(await KV.get(rk))) {
      // فحص 16 ديسمبر: خبر r47 نشر هدافي تيفو المجمّدة (هالاند 10 في 12) بينما الحالي من API-Football 13 في 15 — أثناء توقف تيفو نأخذ القائمة من API-Football، ولا نكتب من نسخة تيفو المجمّدة أبداً
      const down = await tfDownNow();
      const pl0 = down ? (TF2AF[comp] && env.API_FOOTBALL_KEY ? await afMemo('afpl-race/' + comp, 1800, () => afPlayersTF(comp)).catch(() => null) : null) : await fetchPlayers(comp).catch(() => null);
      const pl = pl0 && !pl0.error ? pl0 : null, gl = pl && pl.lists && pl.lists.goals;
      if (gl && gl.length >= 5) {
        await KV.put(rk, '1', { expirationTtl: 864000 });
        const nmP = r => PN[r.id] || r.name, tnm = r => (r.team && (r.team.name_ar || r.team.name)) || '';
        const facts = [`الدوري: ${lname}`, 'ترتيب الهدافين الآن:'].concat(gl.slice(0, 6).map((r, i) => `${gl.findIndex(x => x.value === r.value) + 1}${gl.filter(x => x.value === r.value).length > 1 ? ' (بالتساوي)' : ''}. ${nmP(r)} (${tnm(r)}): ${nGoals(r.value)}${r.matches ? ' في ' + r.matches + ' مباراة' : ''}`))
          .concat(['أكثر الصانعين:'], ((pl.lists.assists || []).slice(0, 3)).map(r => `- ${pl.lists.assists.findIndex(x => x.value === r.value) + 1}${pl.lists.assists.filter(x => x.value === r.value).length > 1 ? ' (بالتساوي)' : ''}. ${nmP(r)} (${tnm(r)}): ${nAst(r.value)}${r.matches ? ' في ' + r.matches + ' مباراة' : ''}`)).concat(['تنبيه للكاتب: «يتصدر» للاعب صاحب المركز 1 وحده، واذكر مركز كل لاعب كما في القائمة، ولا تذكر عدداً للاعبين غير عدد المذكورين فيها، ولا تذكر أي لاعب غير موجود في القائمتين، واكتب رصيد كل لاعب كما هو بلا «يفوق» أو «أكثر من».']).join('\n');
        const g = await generate(env, KV, facts, 'story');
        if (g.error) return { error: g.error, status: g.status };
        const now = new Date().toISOString(), id = 'r' + comp + '-' + day, top = gl[0];
        await saveArticle(KV, { id, title: g.title, summary: g.summary, body: g.body, image: null, card: { kind: 'story', label: 'سباق الهدافين · ' + lname, team: top.team && top.team.id ? { id: top.team.id, name: tnm(top) } : null, player: { id: top.id, name: nmP(top) } },
          imageCredit: '', category: 'أرقام وتحليلات', author: 'صحفيو AZ SPORT', auto: true, sources: [], tags: [{ kind: 'player', id: top.id, name: nmP(top) }], at: now, updated: now }, env);
        return { id };
      }
    }
  }
  return null;
}

/* ---------- (19) ملخص الأسبوع لكل دوري كبير و(20) نشرة العرب في أوروبا — كل يوم إثنين ---------- */
const WEEKLY_COMPS = [47, 87, 55, 54, 53];
function uaeNow() { return new Date(Date.now() + 4 * 3600e3); }
async function roundFacts(comp, back) {
  const t = shift(today(), -(back || 0)), days = [-4, -3, -2, -1, 0].map(n => shift(t, n));
  const files = await Promise.all(days.map(d => tifo('all/' + d.replace(/-/g, '') + '.json').catch(() => ({ leagues: [] }))));
  let name = '', res = [];
  for (const f of files) for (const l of f.leagues || []) if (l.id === comp) {
    name = l.name_ar || name;
    for (const m of l.matches || []) if (m.status === 'finished') res.push(`${m.home[1]} ${m.home[2]} - ${m.away[2]} ${m.away[1]}`);
  }
  if (res.length < 3) return null;
  const st = await fetchTifoStandings(comp).catch(() => null), L = [`الدوري: ${name}`, 'نتائج مباريات نهاية الأسبوع:'].concat(res);
  const rows = st && st.groups && st.groups[0] ? st.groups[0].rows : [];
  const tn = r => (r.team && (r.team.name_ar || r.team.name)) || '';
  if (rows.length) {
    L.push('صدارة الترتيب بعد هذه المباريات:');
    rows.slice(0, 5).forEach(r => L.push(`${r.rank}. ${tn(r)} — ${nPts(r.pts)} (لعب ${r.p})`));
    L.push('أسفل الترتيب:'); rows.slice(-3).forEach(r => L.push(`${r.rank}. ${tn(r)} — ${nPts(r.pts)}`));
  }
  return { name, facts: L.join('\n'), teams: rows.slice(0, 4).map(r => ({ kind: 'team', id: r.team && r.team.id, name: tn(r) })).filter(x => x.id) };
}
const AR_LEAGUES = /السعودي|روشن|القطري|الإماراتي|المصري|المغربي|الجزائري|التونسي|العراق|الكويتي|البحريني|العماني|الأردني|آسيا|أفريقيا|الخليج/;
function nPts(n) { return n === 1 ? 'نقطة واحدة' : n === 2 ? 'نقطتان' : n >= 3 && n <= 10 ? n + ' نقاط' : n + ' نقطة'; }
function nGames(n) { n = +n; return n === 1 ? 'مباراة واحدة' : n === 2 ? 'مباراتين' : n >= 3 && n <= 10 ? n + ' مباريات' : n + ' مباراة'; }
function nGoals(n) { return n === 1 ? 'هدف واحد' : n === 2 ? 'هدفان' : n >= 3 && n <= 10 ? n + ' أهداف' : n + ' هدفاً'; }
function nAst(n) { return n === 1 ? 'تمريرة حاسمة واحدة' : n === 2 ? 'تمريرتان حاسمتان' : n >= 3 && n <= 10 ? n + ' تمريرات حاسمة' : n + ' تمريرة حاسمة'; }
async function arabsFacts(KV, PN, save) {
  const raw = await cached('ar', 'all', 43200, fetchArabs, { waitUntil: () => {} });
  if (!raw || !raw.players) return null;
  // أوروبا فقط
  const cur = { players: raw.players.map(p => ({ ...p, comps: p.comps.filter(c => !AR_LEAGUES.test(c)) })).filter(p => p.comps.length) };
  const nm = await cached('nm', 'all', 86400, fetchNames, { waitUntil: () => {} });
  const team = id => { const x = (nm.teams || {})[id]; return x ? x[1] : ''; };
  const prev = JSON.parse((await KV.get('arabs:snap')) || 'null');
  const nameOf = p => PN[p.id] || p.name;
  let L, rows;
  if (prev && prev.p) {
    rows = cur.players.map(p => { const o = prev.p[p.id] || [0, 0, 0]; return { p, g: p.goals - o[0], a: p.assists - o[1], m: p.minutes - o[2] }; }).filter(x => x.g > 0 || x.a > 0 || x.m >= 90)
      .sort((a, b) => (b.g * 2 + b.a) - (a.g * 2 + a.a) || b.m - a.m).slice(0, 14);
    L = ['نشرة الأسبوع: حصيلة اللاعبين العرب في الدوريات الأوروبية خلال الأيام السبعة الماضية:'].concat(rows.map(x => `${nameOf(x.p)} (${team(x.p.team)} — ${x.p.comps.join('، ')}): هذا الأسبوع ${nGoals(x.g)} و${nAst(x.a)} في ${x.m} دقيقة؛ ومجموعه في الموسم ${nGoals(x.p.goals)} و${nAst(x.p.assists)}`));
  } else {
    rows = cur.players.slice(0, 14);
    L = ['حصيلة اللاعبين العرب في الدوريات الأوروبية منذ بداية الموسم (أول نشرة):'].concat(rows.map(p => `${nameOf(p)} (${team(p.team)} — ${p.comps.join('، ')}): ${nGoals(p.goals)} و${nAst(p.assists)} في ${p.minutes} دقيقة${p.rating ? '، ومعدل تقييم ' + p.rating : ''}`));
  }
  if (save) { const snap = {}; cur.players.forEach(p => { snap[p.id] = [p.goals, p.assists, p.minutes]; }); await KV.put('arabs:snap', JSON.stringify({ at: new Date().toISOString(), p: snap })); }
  L.push('ملاحظة للمحرر: اكتب أسماء اللاعبين الواردة بالإنجليزية بحروف عربية.');
  return { facts: L.join('\n'), count: rows.length };
}
/* ---------- تصنيف الأخبار: ربط كل خبر بالفرق واللاعبين والمنتخبات والبطولات المذكورة ---------- */
const CLASS_COMPS = [47, 87, 55, 54, 53, 536, 519, 538, 535, 530, 544, 516, 524, 529, 48, 112, 268, 130];
const NAT_ADJ = { 'السعودي': 'السعودية', 'المصري': 'مصر', 'المغربي': 'المغرب', 'الجزائري': 'الجزائر', 'التونسي': 'تونس', 'القطري': 'قطر', 'الإماراتي': 'الإمارات', 'الأردني': 'الأردن', 'العراقي': 'العراق',
  'السوري': 'سوريا', 'اللبناني': 'لبنان', 'الفلسطيني': 'فلسطين', 'الكويتي': 'الكويت', 'البحريني': 'البحرين', 'العماني': 'عُمان', 'العُماني': 'عُمان', 'اليمني': 'اليمن', 'الليبي': 'ليبيا', 'السوداني': 'السودان', 'الموريتاني': 'موريتانيا',
  'البرازيلي': 'البرازيل', 'الأرجنتيني': 'الأرجنتين', 'الفرنسي': 'فرنسا', 'الإسباني': 'إسبانيا', 'الإنجليزي': 'إنجلترا', 'الألماني': 'ألمانيا', 'الإيطالي': 'إيطاليا', 'البرتغالي': 'البرتغال', 'الهولندي': 'هولندا', 'البلجيكي': 'بلجيكا', 'الياباني': 'اليابان', 'الأمريكي': 'الولايات المتحدة', 'السنغالي': 'السنغال' };
async function classMaps() {
  return cached('clsm', 'v1', 86400, async () => {
    const team = {}, nat = {}, comp = [];
    const stand = await Promise.all(CLASS_COMPS.map(c => fetchTifoStandings(c).then(d => [c, d]).catch(() => [c, null])));
    for (const [c, d] of stand) for (const g of (d && d.groups) || []) for (const r of g.rows || []) if (r.team && !team[r.team.id]) team[r.team.id] = c;
    for (const c of [10242, 77, 290, 289, 329]) {
      const d = await fetchTifoStandings(c).catch(() => null);
      const add = t => { if (t && t.id && t.name_ar) nat[t.name_ar] = t.id; };
      for (const g of (d && d.groups) || []) for (const r of g.rows || []) add(r.team);
      for (const b of (d && d.bracket) || []) for (const t of b.ties || []) { add(t.home); add(t.away); }
    }
    const idx = await tifo('index.json').catch(() => ({ competitions: [] }));
    for (const x of idx.competitions || []) if (x.name_ar) {
      const alias = x.name_ar.replace(/\s+(الممتاز|للمحترفين|الدرجة الأولى|الأول)$/, '').trim();
      comp.push([x.id, x.name_ar, alias.length >= 8 ? alias : x.name_ar]);
    }
    return { team, nat, comp };
  }, { waitUntil: () => {} });
}
// تطبيع عربي للمطابقة: بلا تشكيل، والهمزات والتاء المربوطة موحّدة
function arN(x) { return String(x || '').replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim(); }
const NAME_STOP = new Set(['محمد', 'احمد', 'علي', 'عمر', 'حسن', 'عبد', 'سالم', 'خالد', 'يوسف', 'ابراهيم', 'مصطفى', 'كريم', 'الدوري', 'الكاس', 'المنتخب', 'النادي', 'الفريق', 'المدرب', 'اللاعب', 'الموسم', 'الجوله', 'المباراه', 'الهدف', 'ليل', 'نيس', 'روما', 'باري']);
async function entityMaps(env) {
  return cached('entm', 'v2', 21600, async () => {
    const M = await classMaps(), nm = await cached('nm', 'all', 86400, fetchNames, { waitUntil: () => {} }).catch(() => ({ teams: {} }));
    const team = {}, dupT = {};
    const TEAM_STOP = new Set(['القناه', 'الشرطه', 'الجيش', 'الكهرباء', 'الحدود', 'الوحده', 'الاتحاد', 'النجمه', 'الامل', 'الشباب', 'الوطني', 'الدفاع', 'الطلبه', 'الصناعه', 'الميناء', 'النفط', 'البريد', 'السكه', 'الاولمبي']);
    for (const [id, t] of Object.entries(nm.teams || {})) if (M.team[id]) { const k = arN(t[1]); if (k.length < 3 || TEAM_STOP.has(k)) continue; if (team[k] && team[k] !== +id) dupT[k] = 1; team[k] = +id; }
    Object.keys(dupT).forEach(k => delete team[k]);
    const PN = (await playerNamesAr(env)).map || {}, pl = {}, dupP = {};
    for (const [id, n] of Object.entries(PN)) {
      const k = arN(n); if (k.length < 4 || NAME_STOP.has(k)) continue;
      if (pl[k] && pl[k] !== +id) dupP[k] = 1; pl[k] = +id;
      const parts = k.split(' '); const last = parts[parts.length - 1];
      if (parts.length > 1 && last.length >= 5 && !NAME_STOP.has(last) && !/^ال/.test(last)) { const lk = '~' + last; if (pl[lk] && pl[lk] !== +id) dupP[lk] = 1; else pl[lk] = +id; }
    }
    Object.keys(dupP).forEach(k => delete pl[k]);
    return { team, pl };
  }, { waitUntil: () => {} });
}
// يبحث عن الأسماء في النص بتجزئة الكلمات (حتى 4 كلمات) مع حذف حروف العطف والجر الملتصقة
function findNames(text, map, prefixKey) {
  const words = arN(text).split(/[^ء-يa-zA-Z0-9]+/).filter(Boolean), hits = new Set();
  // الاسم الأطول أولاً، والكلمات التي استُهلكت فيه لا تُطابق وحدها (مثل «يونايتد» من «مانشستر يونايتد»)
  outer: for (let i = 0; i < words.length; i++) for (let n = 4; n >= 1; n--) {
    if (i + n > words.length) continue;
    const g = words.slice(i, i + n).join(' ');
    for (const v of [g, g.replace(/^(و|ل|ب|ف|ك)(?=ال)/, ''), g.replace(/^(و|ب|ل|ف)(?=[^ا])/, '')]) {
      if (map[(prefixKey || '') + v]) { hits.add(map[(prefixKey || '') + v]); i += n - 1; continue outer; }
    }
  }
  return [...hits];
}
async function enrichTags(tags, text, heads, env) {
  const out = (tags || []).slice(), has = (k, id) => out.some(t => (t.kind === k || (k === 'team' && t.kind === 'national')) && String(t.id) === String(id));
  let M; try { M = await classMaps(); } catch (e) { return out; }
  // «ملعب الاتحاد» (ملعب مانشستر سيتي) و«القناة الناقلة» و«الدوري المصري» و«المصري اليوم» و«العين الإخبارية» و«الجزيرة نت» ليست أندية
  const T = (String(text || '') + ' ' + (heads || []).join(' . ')).replace(/ملعب\s+الاتحاد|القنا[ةه]\s+الناقلة|القنوات\s+الناقلة|(?:ال)?دوري\s+(?:ال)?مصري|المصري\s+اليوم|العين\s+الإخبارية|الجزيرة\s+(?:نت|الرياضية|مباشر)|قنا[ةه]\s+الجزيرة|(?:قاع[ةه]|حي|منطق[ةه]|جزير[ةه])\s+الزمالك/g, ' ');
  // المنتخبات: «المنتخب السعودي» أو «منتخب مصر»
  for (const [adj, name] of Object.entries(NAT_ADJ)) {
    const id = M.nat[name]; if (!id || has('national', id)) continue;
    if (new RegExp('منتخب\\s*(ال)?' + name.replace(/^ال/, '') + '|المنتخب\\s+' + adj).test(T)) out.push({ kind: 'national', id, name: 'منتخب ' + name });
  }
  // (ع) كل الأندية واللاعبين المذكورين في نص الخبر
  try {
    const E = await entityMaps(env), nm = await cached('nm', 'all', 86400, fetchNames, { waitUntil: () => {} }).catch(() => ({ teams: {} }));
    // «المصري» صفةً بعد اسم آخر («الأهلي المصري»، «المنتخب المصري»، «اللاعب المصري») ليس نادي المصري — تكرر في 3 أخبار (7 ديسمبر)
    const TT = T.replace(/الاتحاد\s+المصري/g, ' ').replace(/(الأهلي|الزمالك|المنتخب|اللاعب|النجم|المدرب|الدولي|الجناح|المهاجم|الحارس|المدافع|الظهير|القائد|الفريق)\s+المصري/g, '$1');
    // فحص 17 ديسمبر: «مهاجمه المصري» و«مهاجم برشلونة المصري» (صفة بضمير متصل أو بعد اسم النادي) نُسبتا لنادي المصري في خبرَي صلاح وحمزة عبد الكريم
    const TT2 = TT.replace(/((?:لاعب|نجم|مدرب|جناح|مهاجم|حارس|مدافع|ظهير|قائد)(?:ه|ها|هم))\s+المصري/g, '$1').replace(/((?:لاعب|نجم|مدرب|جناح|مهاجم|حارس|مدافع|ظهير|قائد)\s+(?!(?:نادي|فريق|ال)?مصري)(?!نادي\s|فريق\s)[ء-ي]+)\s+المصري/g, '$1');
    for (const id of findNames(TT2, E.team)) if (!has('team', id)) out.push({ kind: 'team', id, name: ((nm.teams || {})[id] || [])[1] || '' });
    // الأسماء القصيرة (3 أحرف مثل «ليل») تُقبل فقط في بداية عنوان المصدر أو بعد كلمة «نادي»
    const short = Object.entries(nm.teams || {}).filter(([id, t]) => M.team[id] && arN(t[1]).length === 3);
    for (const [id, t] of short) { const k = arN(t[1]); if (!has('team', id) && ((heads || []).some(h => arN(h).startsWith(k + ' ')) || arN(T).includes('نادي ' + k + ' '))) out.push({ kind: 'team', id: +id, name: t[1] }); }
    const PN = (await playerNamesAr(env)).map || {};
    const full = new Set(findNames(T, E.pl));
    for (const id of full) if (!has('player', id)) out.push({ kind: 'player', id, name: PN[id] || '' });
    // الاسم الأخير وحده (مثل «رونالدو») يُقبل فقط إذا ذُكر نادي اللاعب الحالي في الخبر نفسه،
    // حتى لا يُنسب خبر عن رونالدو البرازيلي أو لاعب معتزل إلى لاعب حالي يحمل الاسم نفسه
    for (const id of findNames(T, E.pl, '~')) {
      if (full.has(id) || has('player', id)) continue;
      const p = await cached('py', String(id), 21600, () => fetchPlayer(String(id)), { waitUntil: () => {} }).catch(() => null);
      if (p && p.team && has('team', p.team)) out.push({ kind: 'player', id, name: PN[id] || '' });
    }
  } catch (e) {}
  // اللاعب ← ناديه الحالي ومنتخبه (جنسيته من ويكي داتا)
  let natChecks = 0;
  for (const t of out.slice()) if (t.kind === 'player') {
    const p = await cached('py', String(t.id), 21600, () => fetchPlayer(String(t.id)), { waitUntil: () => {} }).catch(() => null);
    if (!p) continue;
    if (p.team && !has('team', p.team)) { const nm = await cached('nm', 'all', 86400, fetchNames, { waitUntil: () => {} }).catch(() => ({})); const x = (nm.teams || {})[p.team]; out.push({ kind: 'team', id: p.team, name: x ? x[1] : '' }); }
    if (p.name && natChecks++ < 4) {
      const w = await cached('wdp2', encodeURIComponent(p.name.toLowerCase() + '|' + (p.dob || '')), 2592000, () => wdPlayerByName(p.name, p.dob || ''), { waitUntil: () => {} }).catch(() => null);
      const nid = w && w.nationality_ar && M.nat[w.nationality_ar];
      if (nid && !has('national', nid)) out.push({ kind: 'national', id: nid, name: 'منتخب ' + w.nationality_ar });
    }
  }
  // البطولات: من الفرق المذكورة ومن النص
  for (const t of out.slice()) if (t.kind === 'team' && M.team[t.id] && !has('comp', M.team[t.id])) out.push({ kind: 'comp', id: M.team[t.id] });
  for (const [id, full, alias] of M.comp) if (!has('comp', id) && (T.includes(full) || T.includes(alias))) out.push({ kind: 'comp', id, name: full });
  return out.slice(0, 20);
}
// أخبار سُحبت لخطأ تحريري (مثل نسب خبر رونالدو البرازيلي لكريستيانو): تُحذف مرة واحدة من الخزنة والفهرس
const RETRACTED = ['n25574a3a4240d7'];
async function retract(env) {
  const KV = env.ARTICLES, gone = [];
  for (const id of RETRACTED) if (await KV.get('a:' + id)) { await KV.delete('a:' + id); await KV.delete('i:' + id); await KV.delete('im:' + id); gone.push(id); }
  if (!gone.length) return;
  const list = JSON.parse((await KV.get('index')) || '[]').filter(x => !gone.includes(x.id));
  await KV.put('index', JSON.stringify(list));
}
// أخبار كووورة (قرار المالك 7 ديسمبر 2026): الفحص الساعي يكتب كل ساعة 3 أخبار بصياغة AZ SPORT الكاملة في data/kooora-news.json
// وتُنشر هنا مرة واحدة لكل id بعد النشر التلقائي. الصورة من مصدر مرخّص فقط (ويكيميديا كومنز) مع ذكر صاحبها، والمصدر رابط كووورة.
// التقارير اليدوية (data/manual-reports.json): كل تقرير يُنشر مرة واحدة في قسم التقارير بنفس بنية التقارير الآلية
async function manualReportsImport(env) {
  const KV = env.ARTICLES, L = (RPMANUAL && RPMANUAL.reports) || []; if (!KV) return 0;
  let n = 0;
  for (const x of L.filter(x => x && x.pinned).concat(L.filter(x => x && !x.pinned).slice(0, 40)).reverse()) {   // المثبّت يبقى قابلاً للتحديث دائماً
    if (!x || !/^[a-z0-9-]{8,120}$/.test(x.slug || '') || !x.title || !Array.isArray(x.sections) || !x.data) continue;
    const ex = JSON.parse((await KV.get('rp:' + x.slug)) || 'null');   // rev: رقم مراجعة؛ رفعه في الملف يعيد نشر التقرير المعدّل مع إبقاء تاريخ نشره
    if (ex && (ex.rev || 0) === (x.rev || 0)) continue;
    const at = ex && ex.at ? ex.at : x.at && Date.parse(x.at) ? new Date(x.at).toISOString() : new Date().toISOString(), upd = ex ? new Date().toISOString() : at;
    const img = x.image && /^https:\/\/(upload|commons)\.wikimedia\.org\//.test(x.image) ? x.image : '';
    await rpSave(KV, { ...x, image: img, imageCredit: img ? String(x.imageCredit || 'ويكيميديا كومنز') : '', status: 'published', manual: true, model: 'manual', at, updated: upd, checkedAt: upd,
      history: ((ex && ex.history) || []).concat([{ at: upd, what: ex ? 'تحديث التقرير' : x.phase === 'final' ? 'نشر التقرير النهائي' : 'نشر التقرير' }]).slice(-10), sources: (x.sources || []).filter(s => s && /^https:\/\//.test(s.url || '')).slice(0, 8) });
    if (++n >= 4) break;
  }
  return n;
}
async function koooraImport(env) {
  const KV = env.ARTICLES, L = (KOOORA && KOOORA.articles) || [];
  let n = 0;
  for (const x of L.slice(0, 40).reverse()) {   // الأقدم أولاً حتى يستقر الأحدث في أعلى قائمة الأخبار
    if (!x || !/^k[a-z0-9-]{4,60}$/.test(x.id || '') || !x.title || !x.body || (await KV.get('a:' + x.id))) continue;
    const img = x.image && /^https:\/\/upload\.wikimedia\.org\//.test(x.image) ? x.image : null;
    const at = x.at && Date.parse(x.at) ? new Date(x.at).toISOString() : new Date().toISOString();
    await saveArticle(KV, { id: x.id, title: String(x.title).slice(0, 120), summary: String(x.summary || '').slice(0, 400), body: String(x.body).replace(/\n*حرّره صحفيو AZ SPORT[^\n]*$/, '') + '\n\nحرّره صحفيو AZ SPORT — azsport.net',
      image: img, imageCredit: img ? String(x.imageCredit || 'ويكيميديا كومنز') : '', card: { kind: 'press', label: x.category || 'أخبار الأندية', source: 'كووورة', team: x.team || null, player: x.player || null },
      category: x.category || 'أخبار الأندية', author: 'صحفيو AZ SPORT', auto: false, via: 'kooora', ...(x.region ? { region: x.region } : {}), heads: [x.title],
      sources: (x.sources || []).filter(u => /^https:\/\//.test(u)).slice(0, 3), tags: Array.isArray(x.tags) ? x.tags : [], at, updated: new Date().toISOString() }, env);
    if (++n >= 6) break;
  }
  if (n) await KV.put('kooora:last', JSON.stringify({ at: new Date().toISOString(), n }), { expirationTtl: 604800 });
  return n;
}
async function saveArticle(KV, a, env) {
  const isNew = !(await KV.get('a:' + a.id));
  a.tags = await enrichTags(a.tags, [a.title, a.summary, a.body, a.card && a.card.comp].join(' '), a.heads, { ARTICLES: KV }).catch(() => a.tags);
  delete a.heads;
  if (!a.desk && isNew) a.desk = assignDesk(a);
  await KV.put('a:' + a.id, JSON.stringify(a));
  const list = JSON.parse((await KV.get('index')) || '[]').filter(x => x.id !== a.id);
  list.unshift({ id: a.id, title: a.title, summary: a.summary, image: a.image || null, card: a.card, category: a.category, author: a.author, at: a.at, tags: a.tags, desk: a.desk || null, region: a.region || null });
  await KV.put('index', JSON.stringify(list.slice(0, 500)));
  if (env && a.auto) await editorReview(env, KV, a).catch(() => null);
  if (isNew) await indexNow(['https://azsport.net/news?az=' + encodeURIComponent(a.id)]).catch(() => null);
}
async function weekly(env, KV, PN, budget) {
  const out = [], u = uaeNow();
  if (budget <= 0 || u.getUTCDay() !== 1 || u.getUTCHours() < 9) return out;
  const wk = u.toISOString().slice(0, 10), now = new Date().toISOString();
  for (const comp of WEEKLY_COMPS) {
    if (out.length >= budget) return out;
    if (await KV.get('wk:' + wk + ':' + comp)) continue;
    await KV.put('wk:' + wk + ':' + comp, '1', { expirationTtl: 1209600 });
    const f = await roundFacts(comp).catch(() => null); if (!f) continue;
    const g = await generate(env, KV, f.facts, 'digest'); if (g.error) continue;
    const id = 'w' + comp + '-' + wk;
    await saveArticle(KV, { id, title: g.title, summary: g.summary, body: g.body, image: null, card: { kind: 'digest', comp: f.name, label: 'ملخص الأسبوع', lead: f.teams[0] && f.teams[0].id }, imageCredit: '', category: 'ملخص الجولة',
      author: 'صحفيو AZ SPORT', auto: true, sources: [], tags: f.teams, at: now, updated: now }, env);
    out.push(id);
  }
  if (out.length < budget && !(await KV.get('wk:' + wk + ':arabs'))) {
    await KV.put('wk:' + wk + ':arabs', '1', { expirationTtl: 1209600 });
    const f = await arabsFacts(KV, PN, true).catch(() => null);
    if (f && f.count) {
      const g = await generate(env, KV, f.facts, 'bulletin');
      if (!g.error) {
        const id = 'arabs-' + wk;
        await saveArticle(KV, { id, title: g.title, summary: g.summary, body: g.body, image: null, card: { kind: 'digest', comp: 'العرب في أوروبا', label: 'النشرة الأسبوعية' }, imageCredit: '', category: 'العرب في أوروبا',
          author: 'صحفيو AZ SPORT', auto: true, sources: [], tags: [], at: now, updated: now }, env);
        out.push(id);
      }
    }
  }
  return out;
}

async function fetchNames() {
  const d = await tifo('teams.json');
  const teams = {};
  for (const [id, t] of Object.entries(d.teams || {})) if (t.name_ar && t.name && t.name !== 'TBC') teams[id] = [t.name, t.name_ar, t.logo];
  return { generated: d.generated, credit: 'tifo.elyoxe.com', teams };
}

// أسماء مشوّهة الترميز من API-Football (JovanoviÄ‡ ← Jovanović): نعيد فك UTF-8، وإلا نحذف بقايا الترميز
function fixMoji(s) { if (!s || !/[ÃÄÅÐÑ]/.test(s)) return s; try { const t = decodeURIComponent(escape(s)); if (!/\uFFFD/.test(t)) return t; } catch (e) {} return s.replace(/[\u0080-\u009F]/g, ''); }
/* ---------- قاموس أسماء اللاعبين المعرّبة (قرار محمد 12 ديسمبر 2026) ----------
   يدوي (players-ar.json) ← ويكي داتا (pn:wd) ← تعريب آلي يُحفظ للأبد (pn:ai = { رقم لاعب تيفو: [الاسم الإنجليزي، العربي] }).
   يُملأ فوراً عند فتح صفحة مباراة أو فريق، ودفعة كل 10 دقائق من قوائم الدوريات، ويُستخدم في التشكيلة والأحداث والأرقام والأخبار */
async function plAiRaw(env) { return env && env.ARTICLES ? JSON.parse((await env.ARTICLES.get('pn:ai')) || '{}') : {}; }
// pn:ok = الأسماء التي تحقق منها البحث: مفتاح مستقل لا يكتبه إلا plVerify، فلا تمسحه كتابة متزامنة ولا يُعاد التحقق منها أبداً (طلب محمد 12 ديسمبر)
async function plOk(env) { return env && env.ARTICLES ? JSON.parse((await env.ARTICLES.get('pn:ok')) || '{}') : {}; }
async function plAiAr(env) { const a = await plAiRaw(env), ok = await plOk(env), o = {}; for (const k in a) if (a[k] && a[k][1]) o[k] = a[k][1]; return { ...o, ...ok }; }
async function plFill(env, list, max = 60) {
  const KV = env && env.ARTICLES; if (!KV || !list || !list.length) return {};
  const PN = (await playerNamesAr(env)).map || {}, tried = { ...(await plAiRaw(env)), ...(await plOk(env)) }, seen = new Set(), miss = {};
  for (const p of list) { if (!p || p.id == null || !p.name || PN[p.id] || tried[p.id] || seen.has(p.id) || !/[A-Za-z\u00C0-\u024F]/.test(p.name)) continue; seen.add(p.id); miss[p.id] = String(p.name).slice(0, 60); if (seen.size >= max) break; }
  if (!seen.size) return {};
  // سقف مستقل (لا يمس سقف الأخبار ولا سقف ترجمة الفرق): 120 دفعة يومياً × 60 اسماً، وكل اسم يُعرّب مرة واحدة
  const dk = 'plai:' + new Date().toISOString().slice(0, 10), used = +((await KV.get(dk)) || 0); if (used >= 120) return {};
  await KV.put(dk, String(used + 1), { expirationTtl: 172800 });
  const sys = 'Transliterate football players\' names into Arabic exactly as Arabic sports media write them. Players from Arab countries get their original Arabic name (Ahmed Sharahili → أحمد الشراحيلي, Marwan Al Sahafi → مروان الصحفي, Ziyad Al Johani → زياد الجهني). Others get the standard Arabic transliteration (Ivan Toney → إيفان توني, Kingsley Coman → كينغسلي كومان). Never translate the meaning of a name. If you are not confident that this is how Arabic media spell this player\'s name, prefix the value with ? (e.g. "?فارس غجميس"). Reply with a JSON object only, using the exact input keys, values in Arabic letters only.';
  let raw = null;
  try { const g = await gemini(env, KV, JSON.stringify(miss), { sys, json: true, temp: 0.1, cap: 400, capKey: 'pl:gem:' + new Date().toISOString().slice(0, 10) }); raw = g.text; }
  catch (ge) { if (!env.AI) return {}; const r = await env.AI.run(AI_MODELS[0], { messages: [{ role: 'system', content: sys }, { role: 'user', content: JSON.stringify(miss) }], max_tokens: 4096, temperature: 0.1 }); raw = r.response != null ? r.response : (r.result != null ? r.result : ''); }
  // ردّ Workers AI قد يحمل فاصلة زائدة قبل القوس فيفشل JSON.parse (فشل التعريب 22:47 ليلة 12 ديسمبر)
  const txt = typeof raw === 'string' ? raw : JSON.stringify(raw), j = typeof raw === 'object' && raw ? raw : JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1).replace(/,\s*([}\]])/g, '$1'));
  const add = {};
  // «؟» في أول الاسم = غير متأكد ← يُعلَّم للتحقق من محركات البحث (plVerify)
  for (const [k, v] of Object.entries(j || {})) { const raw0 = typeof v === 'string' ? v.trim() : '', doubt = /^[?؟]/.test(raw0), a = namePolicy(faAr(raw0.replace(/^[?؟]\s*/, ''))); if (miss[k] && okAr(a) && !/[A-Za-z?؟]/.test(a) && a.length < 50) add[k] = [miss[k], a, doubt ? 1 : 0]; }
  const mark = {}; for (const k in miss) mark[k] = add[k] || [miss[k], ''];   // ما لم يُعرَّب يُعلَّم «جُرِّب» فلا يُعاد طلبه في كل زيارة
  { const cur = await KV.get('pn:ai'); await KV.put('pn:ai', JSON.stringify({ ...JSON.parse(cur || '{}'), ...mark })); PLEN_AT = 0; }
  await KV.put('pl:last', JSON.stringify({ at: new Date().toISOString(), asked: seen.size, added: Object.keys(add).length }));
  const out = {}; for (const k in add) out[k] = add[k][1]; return out;
}
// التحقق من الأسماء المشكوك فيها من محركات البحث (طلب محمد 12 ديسمبر): Gemini مع بحث Google يقارن بالتهجئة الأكثر استخداماً في المواقع الرياضية العربية
async function plVerify(env) {
  const KV = env && env.ARTICLES; if (!KV) return;
  const ai = await plAiRaw(env), okm = await plOk(env), ids = Object.keys(ai).filter(k => !okm[k] && ai[k] && ai[k][1] && (ai[k][2] === 1 || ai[k].length === 2)).slice(0, 12)   // المشكوك فيها + ما عُرّب قبل نظام التحقق (مرة واحدة); if (!ids.length) return;
  const q = {}; for (const k of ids) q[k] = ai[k][0] + ' | ' + ai[k][1];
  const sys = 'You verify Arabic spellings of football players\' names. Each value is "English name | current Arabic spelling". For each player search the web, especially Arabic sports sites (kooora.com, goal.com/ar, filgoal.com, yallakora.com, aljazeera.net, alarabiya.net, ar.wikipedia.org), and return the Arabic spelling most used there for that exact player. If you find no Arabic coverage of the player, return the current Arabic spelling unchanged. Reply with a JSON object only: {"<key>": "<Arabic spelling>"} using the exact input keys.';
  const g = await gemini(env, KV, JSON.stringify(q), { sys, search: true, temp: 0.1, cap: 60, capKey: 'pl:ver:' + new Date().toISOString().slice(0, 10) });
  const t = g.text, j = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)), upd = {}, changed = [];
  for (const k of ids) { const a = typeof j[k] === 'string' ? namePolicy(faAr(j[k].trim().replace(/^[?؟]\s*/, ''))) : ''; const ok = okAr(a) && !/[A-Za-z?؟]/.test(a) && a.length < 50; upd[k] = [ai[k][0], ok ? a : ai[k][1], 2]; /* 2 = تحقق منه البحث */ if (ok && a !== ai[k][1]) changed.push(ai[k][0] + ': ' + ai[k][1] + ' ← ' + a); }
  const cur = JSON.parse((await KV.get('pn:ai')) || '{}'); await KV.put('pn:ai', JSON.stringify({ ...cur, ...upd }));
  const okNow = JSON.parse((await KV.get('pn:ok')) || '{}'); for (const k in upd) okNow[k] = upd[k][1]; await KV.put('pn:ok', JSON.stringify(okNow)); PLEN_AT = 0;
  await KV.put('pl:verify:last', JSON.stringify({ at: new Date().toISOString(), checked: ids.length, changed, sources: (g.sources || []).slice(0, 8).map(x => x.url) }));
}
// دفعة مجدولة: لاعبو قوائم الدوريات (فهرس البحث) الذين لا اسم عربياً لهم
async function plFillBatch(env, ctx) {
  const idx = await cached('sx', 'all', 86400, buildSearch, ctx); if (!idx || !idx.players) return;
  const PN = (await playerNamesAr(env)).map || {};
  const list = idx.players.filter(p => !PN[p[0]]).slice(0, 60).map(p => ({ id: p[0], name: p[1] }));
  if (list.length) await plFill(env, list);
}
// تعريب الأسماء اللاتينية داخل نص عربي (عناوين الأخبار ونصوصها) من القاموس: الاسم الكامل أو آخر كلمتين، بلا تخمين لكلمة مفردة
let PLEN = null, PLEN_AT = 0;
const plKey = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
async function plEnMap(env) {
  if (PLEN && Date.now() - PLEN_AT < 6e5) return PLEN;
  const m = new Map(), PN = (await playerNamesAr(env)).map || {}, ai = await plAiRaw(env);
  const put = (en, ar) => { const k = plKey(en); if (k.split(' ').length >= 2 && k.length >= 6 && ar && !m.has(k)) m.set(k, ar); };
  for (const id in ai) if (ai[id] && PN[id]) put(ai[id][0], PN[id]);
  const idx = await caches.default.match(new Request('https://az-sports-cache/sx/all')).then(r => r && r.json()).catch(() => null);
  if (idx && idx.players) for (const p of idx.players) if (PN[p[0]]) put(p[1], PN[p[0]]);
  PLEN = m; PLEN_AT = Date.now(); return m;
}
function plArText(txt, m) {
  if (!txt || !m || !m.size || !/[A-Za-z]/.test(txt)) return txt;
  return txt.replace(/[A-Za-z\u00C0-\u024F][A-Za-z\u00C0-\u024F'.-]*(?:\s+[A-Za-z\u00C0-\u024F][A-Za-z\u00C0-\u024F'.-]*)+/g, s => {
    const k = plKey(s); if (m.has(k)) return m.get(k);
    const w = k.split(' '); if (w.length > 2 && m.has(w.slice(-2).join(' '))) return m.get(w.slice(-2).join(' '));
    return s;
  });
}
async function plArArticle(env, a) {
  if (!a || !/[A-Za-z]/.test((a.title || '') + (a.summary || '') + (a.body || ''))) return a;
  const m = await plEnMap(env).catch(() => null); if (!m) return a;
  return { ...a, title: plArText(a.title, m), summary: plArText(a.summary, m), body: a.body ? plArText(a.body, m) : a.body };
}

/* ---------- صفحة المباراة: ربط لاعبي API-Football بلاعبي تيفو ---------- */
const plNorm = n => String(n || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/ß/g, 'ss').toLowerCase().replace(/[^a-z ]/g, ' ').trim().split(/\s+/).filter(Boolean);
async function afTeamCands(afId, nameAr, nameEn, ctx) {
  const rev = {}; for (const k in ID_MEM) rev[ID_MEM[k]] = +k;
  if (rev[afId] != null) return [rev[afId]];
  const nm = await cached('nm', 'all', 86400, fetchNames, ctx); if (!nm || !nm.teams) return [];
  const ids = Object.keys(nm.teams);
  // الاسم العربي قد يتكرر (الأهلي السعودي والمصري، القادسية السعودي والكويتي) فتُختبر المرشّحات بتشكيلتها
  let c = nameAr ? ids.filter(i => nm.teams[i][1] === nameAr) : [];
  if (!c.length) { const sc = ids.map(i => simSk(skEn(nm.teams[i][0]), skEn(nameEn))), top = Math.max(0, ...sc); c = top >= 0.9 && sc.filter(v => v >= 0.85).length === 1 ? [ids[sc.indexOf(top)]] : []; }
  return c.slice(0, 4).map(Number);
}
function squadPicker(t) {
  const squad = [].concat(...(t.squad || []).map(g => g.players || [])).map(p => ({ id: p.id, n: p.number, name: p.name, w: plNorm(p.name) })).filter(p => p.w.length);
  return (name, num) => {
    const w = plNorm(name); if (!w.length) return null;
    const last = w[w.length - 1], init = w[0][0];
    const same = q => q.w.includes(last) || q.w.join('') === w.join('') || q.w[q.w.length - 1] === last;
    let c = num != null ? squad.filter(q => q.n === num && same(q)) : [];
    if (c.length !== 1) { c = squad.filter(q => same(q) && (w.length < 2 || q.w[0][0] === init || q.w.join(' ').includes(w.join(' ')))); }
    // نفس الرقم في نفس الفريق ونفس الاسم الأول الكامل (Mohammed Yousef ← Mohammed Abdulrahman رقم 29)
    if (c.length !== 1 && num != null && w[0].length > 2) c = squad.filter(q => q.n === num && q.w[0] === w[0]);
    return c.length === 1 ? c[0] : null;
  };
}
async function linkAfPlayers(data, env, ctx) {
  if (!data.lineups || !data.lineups.length) return;
  await teamTr(env);
  const PN = (await playerNamesAr(env)).map || {}, byTeam = {};
  for (const l of data.lineups) {
    const side = l.team === data.home.id ? data.home : l.team === data.away.id ? data.away : null; if (!side) continue;
    const all = (l.start || []).concat(l.subs || []);
    let best = null, bestN = 0, tie = false;
    for (const tid of await afTeamCands(side.id, side.name_ar, side.name, ctx)) {   // طلبات تيفو متتالية ومحفوظة 6 ساعات (نفس مفتاح /tteam)
      const t = await cached('tt', tid, 21600, () => fetchTifoTeam(tid), ctx); if (!t || t.error || !t.squad) continue;
      const pick = squadPicker(t), n = all.filter(p => pick(p.name, p.n)).length;
      if (n > bestN) { best = pick; bestN = n; tie = false; } else if (n && n === bestN) tie = true;
    }
    if (!best || tie || bestN < Math.max(3, Math.ceil(all.length * 0.3))) continue;   // تطابق ضعيف = فريق آخر يحمل الاسم نفسه
    const pick = best, known = [];
    for (const p of all) { const q = pick(p.name, p.n); if (q) { p.tid = q.id; p.full = q.name; if (PN[q.id]) p.ar = PN[q.id]; known.push({ w: plNorm(p.name), q }); } }
    byTeam[l.team] = name => { const w = plNorm(name), last = w[w.length - 1]; let c = known.filter(k => k.w[k.w.length - 1] === last);
      if (c.length !== 1) c = known.filter(k => k.w.length >= 2 && k.w.every(t => w.includes(t)));   // Matheus Gonçalves Martins ← Matheus Gonçalves
      return c.length === 1 ? c[0].q : pick(name, null); };
  }
  for (const e of data.events || []) { const f = byTeam[e.team]; if (!f || !e.player) continue; const q = f(e.player); if (q) { e.pid = q.id; e.pfull = q.name; if (PN[q.id]) e.ar = PN[q.id]; } }
  // تعريب فوري لمن لا اسم عربياً له (بالاسم الكامل من تيفو)، بحد أقصى 8 ثوانٍ حتى لا تتأخر الصفحة
  const all = [].concat(...data.lineups.map(l => (l.start || []).concat(l.subs || [])));
  let pending = false;
  const need = all.filter(p => p.tid && !p.ar).map(p => ({ id: p.tid, name: p.full || p.name })).concat((data.events || []).filter(e => e.pid && !e.ar).map(e => ({ id: e.pid, name: e.pfull || e.player })));
  if (need.length) {
    const fp = plFill(env, need).catch(() => ({})); ctx.waitUntil(fp);   // إن تجاوز 8 ثوانٍ يكتمل في الخلفية ويظهر في الزيارة التالية
    const got = await Promise.race([fp, new Promise(z => setTimeout(() => z({}), 8000))]);
    for (const p of all) if (p.tid && !p.ar && got[p.tid]) p.ar = got[p.tid];
    for (const e of data.events || []) if (e.pid && !e.ar && got[e.pid]) e.ar = got[e.pid];
    pending = !Object.keys(got).length;
  }
  for (const e of data.events || []) delete e.pfull;
  for (const p of all) delete p.full;
  return pending;
}

/* ---------- صفحة المباراة (API-Football) ---------- */
async function matchDetails(id, env, ctx) {
  const cache = caches.default;
  const key = new Request('https://az-sports-cache/m8/' + id);   // m3: مع الأسماء العربية وروابط ملفات اللاعبين
  const hit = await cache.match(key);
  if (hit) return cors(new Response(hit.body, hit));
  // آخر نسخة سليمة تُحفظ أسبوعاً لتُعرض إن رفض API-Football الطلب لحظياً (كان الرفض يُرجع 404 «غير موجودة» فتظهر صفحة المباراة فارغة)
  const lastKey = new Request('https://az-sports-cache/m-last/' + id), failKey = new Request('https://az-sports-cache/af-fail');
  const stale = async (e) => { const l = await cache.match(lastKey); if (l) return cors(new Response(l.body, { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=60' } }));
    const b = await afDayBasic(id, env).catch(() => null); if (b) return json(b, 200, 60);   // فحص 16 ديسمبر: مباراة سرقسطة وبرشلونة رُفض طلبها 429 خمس مرات متتالية فظهرت «أعد المحاولة» — نعرض بياناتها الأساسية (الفريقان والنتيجة والحالة) من نسخة afday التي تحدّثها afSync كل دقيقة
    return json({ error: 'تعذّر جلب المباراة مؤقتاً، أعد المحاولة', retry: true, detail: String(e || '').slice(0, 160) }, 503); };
  if (await cache.match(failKey)) return stale('af-fail');
  let list;
  try { list = await afGet(env, `/fixtures?id=${id}&timezone=${encodeURIComponent(TZ)}`, 3); } catch (e) { return stale(e.message); }
  const x = list[0];
  if (!x) return json({ error: 'المباراة غير موجودة' }, 404);
  const status = AF_STATUS[x.fixture.status?.short] || 'SCHEDULED';
  const data = {
    id: 'af' + x.fixture.id, utcDate: new Date(x.fixture.timestamp * 1000).toISOString(), status,
    minute: x.fixture.status?.elapsed ?? null, referee: x.fixture.referee, venue: x.fixture.venue,
    competition: { id: x.league.id, name: x.league.name, country: x.league.country, emblem: x.league.logo, round: x.league.round, season: x.league.season },
    home: { id: x.teams.home.id, name: x.teams.home.name, crest: x.teams.home.logo },
    away: { id: x.teams.away.id, name: x.teams.away.name, crest: x.teams.away.logo },
    score: { home: x.goals.home, away: x.goals.away, ht: x.score?.halftime },
    events: (x.events || []).map(e => ({ min: e.time?.elapsed, extra: e.time?.extra, team: e.team?.id, player: fixMoji(e.player?.name), assist: fixMoji(e.assist?.name), type: e.type, detail: e.detail })),
    lineups: (x.lineups || []).map(l => ({ team: l.team?.id, formation: l.formation, coach: fixMoji(l.coach?.name), start: (l.startXI || []).map(p => ({ n: p.player.number, name: fixMoji(p.player.name), pos: p.player.pos })), subs: (l.substitutes || []).map(p => ({ n: p.player.number, name: fixMoji(p.player.name) })) })),
    stats: (x.statistics || []).map(t => ({ team: t.team?.id, items: Object.fromEntries((t.statistics || []).map(s => [s.type, s.value])) })),
    fetchedAt: new Date().toISOString()
  };
  // الأسماء العربية كما في قائمة المباريات (afToAr) — كانت صفحة المباراة تعرض «Division 1» و«Al Orubah» بينما الكرت بالعربية
  try {
    const a = afToAr({ competition: { id: data.competition.id, name: data.competition.name, country: data.competition.country }, home: { id: data.home.id, name: data.home.name }, away: { id: data.away.id, name: data.away.name } }, await teamTr(env));
    const isAr = v => /[\u0600-\u06FF]/.test(v || '') && !/[A-Za-z]/.test(v || '');
    if (isAr(a.competition.name)) data.competition.name_ar = a.competition.name;
    if (isAr(a.home.name)) data.home.name_ar = a.home.name;
    if (isAr(a.away.name)) data.away.name_ar = a.away.name;
  } catch (e) {}
  // لاعبو التشكيلة والأحداث ← لاعبو تيفو (الرقم + اسم العائلة) لاسم عربي ورابط ملف اللاعب — كانت الأسماء إنجليزية بلا روابط
  let plPending = false;
  try { plPending = await linkAfPlayers(data, env, ctx); } catch (e) {}
  // فحص 20 ديسمبر: الساحل والصفا (af1634498) بقيت صفحتها 2-1 من نسخة 18:21 بينما صحّح API-Football النتيجة لاحقاً إلى 1-2 في القائمة — المنتهية خلال يومين من موعدها تُحفظ 3 ساعات فقط لتلحق أي تصحيح
  // المنتهية تُحفظ أسبوعاً، الجارية 10 دقائق، القادمة 6 ساعات — حتى لا تُستنزف الـ100 طلب
  const ttl = plPending ? 300 : status === 'FINISHED' || status === 'AWARDED' ? (Date.now() - x.fixture.timestamp * 1000 < 1728e5 ? 10800 : 604800) : status === 'IN_PLAY' || status === 'PAUSED' ? 600 : 21600;   // تعريب لم يكتمل: نسخة قصيرة حتى تظهر الأسماء العربية
  const out = new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': `public, max-age=${ttl}` } });
  ctx.waitUntil(cache.put(key, out.clone()));
  ctx.waitUntil(cache.put(lastKey, new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=604800' } })));
  return cors(out);
}

/* ---------- صفحة البطولة (football-data.org) ---------- */
async function fetchStandings(code, env) {
  const h = { headers: { 'X-Auth-Token': env.FOOTBALL_DATA_KEY } };
  const [a, b] = await Promise.all([fetch(`${FD_BASE}/competitions/${code}/standings`, h), fetch(`${FD_BASE}/competitions/${code}/scorers?limit=15`, h)]);
  if (!a.ok) return { error: 'football-data ' + a.status };
  const st = await a.json(), sc = b.ok ? await b.json() : { scorers: [] };
  return {
    competition: { code, name: st.competition?.name, emblem: st.competition?.emblem }, season: st.season?.startDate?.slice(0, 4),
    tables: (st.standings || []).filter(t => t.type === 'TOTAL').map(t => ({
      group: t.group, rows: t.table.map(r => ({ pos: r.position, team: { name: r.team.name, short: r.team.shortName, crest: r.team.crest }, p: r.playedGames, w: r.won, d: r.draw, l: r.lost, gd: r.goalDifference, pts: r.points, form: r.form }))
    })),
    scorers: (sc.scorers || []).map(s => ({ name: s.player?.name, team: { name: s.team?.name, short: s.team?.shortName, crest: s.team?.crest }, goals: s.goals, assists: s.assists, played: s.playedMatches }))
  };
}

async function fetchAFStandings(league, env) {
  const now = new Date(), season = now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  const res = await afFetch(`${AF_BASE}/standings?league=${league}&season=${season}`, { headers: { 'x-apisports-key': env.API_FOOTBALL_KEY } });
  if (!res.ok) return { error: 'API-Football ' + res.status };
  const d = await res.json();
  const L = (d.response || [])[0]?.league;
  if (!L) return { error: 'لا يوجد ترتيب', detail: JSON.stringify(d.errors || '').slice(0, 200) };
  return {
    competition: { id: L.id, name: L.name, country: L.country, emblem: L.logo }, season: String(L.season),
    tables: (L.standings || []).map(g => ({
      group: g.length && g[0].group !== L.name ? g[0].group : null,
      rows: g.map(r => ({ pos: r.rank, team: { name: r.team.name, crest: r.team.logo }, p: r.all.played, w: r.all.win, d: r.all.draw, l: r.all.lose, gd: r.goalsDiff, pts: r.points, form: r.form }))
    })),
    scorers: []
  };
}

/* ---------- ملف الفريق (TheSportsDB) ---------- */
async function fetchTeam(name) {
  // نجرب صيغاً بديلة للاسم (بلا شرطات، مع FC أو بدونها) لأن أسماء المزودين تختلف
  const alts = [...new Set([name, name.replace(/-/g, ' '), 'FC ' + name.replace(/-/g, ' '), name.replace(/^(FC|FK|CF|SC|AC)\s+|\s+(FC|FK)$/gi, '')])].slice(0, 4);
  let t = null, res;
  for (const n of alts) {
    res = await fetch(`${TSDB_BASE}/searchteams.php?t=${encodeURIComponent(n)}`);
    if (!res.ok) return { error: 'TheSportsDB ' + res.status };
    const d = await res.json();
    t = (d.teams || []).find(x => x.strSport === 'Soccer') || null;
    if (t) break;
  }
  if (!t) return { error: 'الفريق غير موجود' };
  return {
    name: t.strTeam, founded: t.intFormedYear, stadium: t.strStadium, capacity: t.intStadiumCapacity, location: t.strLocation,
    country: t.strCountry, league: t.strLeague, badge: t.strBadge || t.strTeamBadge, banner: t.strBanner, kit: t.strEquipment,
    stadiumImg: t.strStadiumThumb || t.strFanart1, website: t.strWebsite, colours: [t.strColour1, t.strColour2].filter(Boolean),
    description: t.strDescriptionAR || null
  };
}

/* ---------- التجميع ---------- */
async function matches(date, env, ctx) {
  const t = today();
  // الترتيب (منذ 12 ديسمبر 2026): API-Football أساسي (+ مكمّل تيفو) ← تيفو للأيام التي لا نسخة API-Football لها (الأرشيف) ← football-data
  const [tf, fd] = await Promise.all([
    tfDayOrSnap(date, t, env, ctx),
    env.FOOTBALL_DATA_KEY ? cached('fd', date, ttlFD(date, t), () => fetchFD(date, env), ctx) : null
  ]);
  // API-Football المصدر الأساسي للمباريات (قرار المالك 12 ديسمبر 2026 بعد توقف تيفو الطويل): نسخة KV التي تحدّثها المهمة المجدولة كل دقيقة لليوم
  // وكل 15 دقيقة لأمس وغد، و14 يوماً قادمة كل 6 ساعات. تيفو مكمّل فقط حين يعمل: نضيف منه المباريات التي لا يقابلها شيء عند API-Football دون تغيير أرقام مباريات API-Football
  const down = env.ARTICLES ? await env.ARTICLES.get('tifo:down') : null;
  const kday = env.ARTICLES ? await env.ARTICLES.get('afday:' + date, 'json') : null;
  if (kday && kday.matches && kday.matches.length) {
    const tr = await teamTr(env), ar = n => /[\u0600-\u06FF]/.test(n || '');
    const L = kday.matches.map(m => afToAr(m, tr)).filter(m => ar(m.home.name) && ar(m.away.name) && ar(m.competition.name));
    // المباشر (كل 30 ثانية) فوق نسخة اليوم حين يكون أحدث منها (هدف أو تغيّر حالة بعد آخر جلب لجدول اليوم)
    let at = kday.at, src = 'API-Football';
    if (date === t && env.API_FOOTBALL_KEY) { const lv = await afLiveRead(env, ctx).catch(() => null);
      if (lv && lv.matches && lv.matches.length && Date.parse(lv.fetchedAt || 0) > Date.parse(kday.at || 0) && idOverlay(L, lv.matches)) { at = lv.fetchedAt; src += ' + مباشر'; } }
    if (tf && tf.matches && tf.matches.length && !tf.snapshot && !down) try {   // أي خطأ في التكملة لا يُسقط قائمة API-Football
      let all = []; for (const dd of [shift(date, -1), date, shift(date, 1)]) { const k = dd === date ? kday : await env.ARTICLES.get('afday:' + dd, 'json').catch(() => null); if (k && k.matches) all = all.concat(k.matches); }
      const probe = tf.matches.map(m => ({ ...m, status: 'SCHEDULED', score: null, home: { ...m.home }, away: { ...m.away } }));
      fuzzyOverlay(probe, all.map(c => ({ ...c, status: 'FINISHED', score: { home: 0, away: 0 } })), false, tr);
      // فحص 19 ديسمبر: عاد تيفو بأرقام جديدة (365:…) وحقل en عربي فلم تُطابَق مباريات موجودة عند API-Football (نورويتش ضد وولفرهامبتون، بوتوشاني ضد ستيوا، إيسترن ضد ووريورز…) فظهرت مكررة، ودخلت أسماء إنجليزية (Division 4، Maccabi Herzliya تحت 19).
      // لذلك: لا تُضاف مباراة تيفو إن قابلتها مباراة API-Football (بالأسماء العربية) خلال 45 دقيقة بتطابق قوي لأحد الفريقين، ولا مباراة في اسمها أو اسم بطولتها كلمة لاتينية
      const arOnly = n => ar(n) && !/[A-Za-z]{3,}/.test(n), t45 = m => Date.parse(m.utcDate) || 0;
      // فحص 19 ديسمبر 19:20 مكة: بقيت مكررة مباريات اسمها في أحد المصدرين أطول بكلمة («شبيبة تيارت» و«تيارت»، «ييبو يوينسو» و«ييبو») أو موعدها عند API-Football مختلف بساعة (مولودية وجدة ضد النادي القنيطري 13:30 مقابل 14:30):
      // تطابق كلمات الاسم الأقصر كلها داخل الأطول (بنفس الفئة: تحت/سيدات/رديف) للفريقين = نفس المباراة خلال 3 ساعات، ولفريق واحد = نفس المباراة خلال 20 دقيقة إن تطابقت النتيجة.
      // وإن كانت نسخة API-Football ما زالت «لم تبدأ» بعد موعدها ولتيفو نتيجة: تُنقل الحالة والنتيجة إليها (يبقى رقمها كما هو)
      const nwd = n => String(n || '').replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\([^)]*\)/g, ' ').split(/\s+/).map(w => w.replace(/^ال/, '')).filter(Boolean);
      const catw = n => (String(n || '').match(/تحت\s*\d+|سيدات|النسائي|رديف/g) || []).join('|').replace(/للسيدات/g, 'سيدات');
      const subw = (p, q) => { if (catw(p) !== catw(q)) return false; const a = nwd(p), b = nwd(q); if (!a.length || !b.length) return false; const [x, y] = a.length <= b.length ? [a, b] : [b, a]; return x.join('').length >= 4 && x.every(w => y.includes(w)); };
      const scEq = (m, c) => m.score && c.score && m.score.home != null && m.score.home === c.score.home && m.score.away === c.score.away;
      // فحص 24 ديسمبر: بقيت مكررة مباريات موعدها عند المزوّدين مختلف بساعة أو أكثر واسم أحد فريقيها مكتوب بصيغتين (بويبلا ضد «نيكاسا/نيكاكسا» 14:30 مقابل 17:00، المريخ «خشم القربة/القريبة» ضد القاش كسلا): فريق مطابق خلال 3 ساعات + نفس النتيجة أو اسم الخصم متقارب = نفس المباراة
      const dupW = m => L.find(c => { const dt = Math.abs(t45(c) - t45(m)), h = subw(m.home.name, c.home.name), a = subw(m.away.name, c.away.name); return (h && a && dt <= 108e5) || ((h || a) && dt <= 12e5 && scEq(m, c)) || ((h || a) && dt <= 108e5 && (scEq(m, c) || simSk(skAr(h ? m.away.name : m.home.name), skAr(h ? c.away.name : c.home.name)) >= 0.75)); });
      const dupAf0 = m => { const c = dupW(m); if (!c) return false;
        if (c.status === 'SCHEDULED' && Date.now() > t45(c) && ['FINISHED', 'IN_PLAY', 'PAUSED'].includes(m.status) && m.score && m.score.home != null) { c.status = m.status; c.score = { ...m.score }; if (m.minute) c.minute = m.minute; }
        return true; };
      const dupAf = m => dupAf0(m) || L.some(c => Math.abs(t45(c) - t45(m)) <= 27e5 && (() => { const x = [skAr(m.home.name), skAr(c.home.name), skAr(m.away.name), skAr(c.away.name)], h = simSk(x[0], x[1]), a = simSk(x[2], x[3]), ln = (p, q) => Math.min(p.length, q.length) >= 4, one = (p, q) => ln(p, q) && Math.min(p.length, q.length) / Math.max(p.length, q.length) >= 0.75 && lcsR(p, q) >= 0.9; return one(x[0], x[1]) || one(x[2], x[3]) || (h >= 0.9 && a >= 0.5 && ln(x[0], x[1])) || (a >= 0.9 && h >= 0.5 && ln(x[2], x[3])) || (Math.min(h, a) >= 0.6 && h + a >= 1.5); })());
      const add = tf.matches.filter((m, i) => probe[i].status === 'SCHEDULED' && localDay(m.utcDate) === date && arOnly(m.home.name) && arOnly(m.away.name) && arOnly(String((m.competition || {}).name || '')) && !dupAf(m));
      if (add.length) {
        if (date === t) { const lv = await cached('tflive', 'now', 30, () => tifo('all/live.json'), ctx).catch(() => null); if (lv && lv.matches) liveOverlay(add, lv.matches); }
        L.push(...add); L.sort((a, b) => String(a.utcDate).localeCompare(String(b.utcDate))); src += ' + تيفو (' + add.length + ' مباراة إضافية)';
      }
    } catch (e) {}
    manualOverlay(L);   // النتائج اليدوية الموثّقة
    await autoOverlay(L, env);   // نتائج البحث الآلي الموثّقة بمصادرها
    if (L.length) return json({ date, fetchedAt: at, source: src, matches: L, trCount: Object.keys(tr).length }, 200, date === t ? 15 : 600);
  }
  let list, source, base, af = null, tifoDown = false, fill = null;
  if (tf && tf.matches && tf.matches.length) {
    base = tf; list = tf.matches; source = 'تيفو';
    if (date === t) {
      const lv = await cached('tflive', 'now', 30, () => tifo('all/live.json'), ctx);
      if (lv && lv.matches) { liveOverlay(list, lv.matches); }
      // تيفو متوقف: ملف «المباشر» لم يُحدَّث منذ أكثر من 15 دقيقة
      if (!lv || lv.error || (lv.generated && Date.now() - Date.parse(lv.generated) > 9e5)) tifoDown = true;
    }
  } else {
    af = env.API_FOOTBALL_KEY ? await cachedAF(date, t, env, ctx) : null;
    if (af && af.matches && env.ARTICLES) { const tr = await teamTr(env), arx = n => /[\u0600-\u06FF]/.test(n || ''); const L = af.matches.map(m => afToAr(m, tr)).filter(m => arx(m.home.name) && arx(m.away.name)); if (L.length) { base = af; list = L; source = 'API-Football'; } else af = { error: 'جاري تجهيز الأسماء العربية' }; }
    if (base) {}
    else if (fd && fd.matches) { const tr = env.ARTICLES ? await teamTr(env) : {}, arx = n => /[\u0600-\u06FF]/.test(n || ''); base = fd; list = fd.matches.map(m => afToAr(m, tr)).filter(m => arx(m.home.name) && arx(m.away.name)); source = 'football-data.org'; }
    else return json({ error: 'تعذّر الوصول للمزوّدين', detail: (tf && tf.error) || (af && af.error) || '' }, 502);
  }
  // أسماء تيفو اللاتينية: نستبدلها بالترجمة العربية المحفوظة إن وُجدت لنفس الاسم الإنجليزي
  if (base === tf && env.ARTICLES && list.some(m => /[A-Za-z\u00C0-\u024F]/.test(m.home.name || '') || /[A-Za-z\u00C0-\u024F]/.test(m.away.name || ''))) { const tr = await teamTr(env); for (const m of list) for (const s of ['home', 'away']) { const v = tr[m[s].en || m[s].name]; if (/[A-Za-z\u00C0-\u024F]/.test(m[s].name || '') && v && okAr(v)) m[s] = { ...m[s], name: v }; } }
  if (fd && fd.matches && date === t && base !== fd && overlay(list, fd.matches)) source += ' + football-data.org';
  // تيفو قد يتوقف عن تحديث النتائج: مباراة بدأت قبل أكثر من 3 ساعات وما زالت «لم تبدأ» ← نكمل النتائج من API-Football
  let fdN = 0; if (base === tf && date <= t && fd && fd.matches) { fdN = fuzzyOverlay(list, fd.matches.filter(m => m.status === 'FINISHED' || m.status === 'IN_PLAY' || m.status === 'PAUSED'), false, env.ARTICLES ? await teamTr(env) : null); if (fdN) source += ' + football-data (' + fdN + ' نتيجة)'; }
  if (base === tf && env.API_FOOTBALL_KEY && date <= t) {
    // متأخرة: «لم تبدأ» بعد 3 ساعات من موعدها، أو «جارية» بعد ساعتين ونصف (مزوّد متجمّد)
    const stale = list.filter(m => (m.status === 'SCHEDULED' && Date.parse(m.utcDate) < Date.now() - 108e5) || ((m.status === 'IN_PLAY' || m.status === 'PAUSED') && Date.parse(m.utcDate) < Date.now() - 9e6)).length;
    const kicked = list.filter(m => Date.parse(m.utcDate) < Date.now() - 6e5 && m.status !== 'FINISHED').length;
    if (stale >= 1 || (tifoDown && kicked)) {
      const a = kday && kday.matches ? kday : await cachedAF(date, t, env, ctx);
      fill = { stale, fd: fd && fd.matches ? fd.matches.length : (fd && fd.error), fdN, af: a && a.matches ? a.matches.length : 0, err: a && a.error };
      // ملف تيفو اليومي قد يضم مباريات من مساء اليوم السابق/اللاحق بتوقيت مكة: نضيف نسخ API-Football المحفوظة لليومين المجاورين (KV فقط، بلا طلبات جديدة)
      let src = a && a.matches ? a.matches.slice() : [];
      if (src.length && env.ARTICLES && list.some(m => m.utcDate && localDay(m.utcDate) !== date)) for (const dd of [shift(date, -1), shift(date, 1)]) { const k = await env.ARTICLES.get('afday:' + dd, 'json'); if (k && k.matches) src = src.concat(k.matches); }
      if (src.length) { const n = fuzzyOverlay(list, src.filter(m => m.status !== 'SCHEDULED'), false, env.ARTICLES ? await teamTr(env) : null); fill.n = n; if (n) source += ' + API-Football (' + n + ' نتيجة)'; }
      fill.left = list.filter(m => (m.status === 'SCHEDULED' && Date.parse(m.utcDate) < Date.now() - 108e5) || ((m.status === 'IN_PLAY' || m.status === 'PAUSED') && Date.parse(m.utcDate) < Date.now() - 9e6)).map(m => m.id).slice(0, 40);
      fill.afAt = a && (a.at || a.fetchedAt) || null;
      // تشخيص: أقرب مباراة عند API-Football لأول المتأخرات (الاسم والحالة والموعد ودرجة التطابق)
      fill.why = fill.left.slice(0, 6).map(id => { const m = list.find(x => x.id === id), t0 = Date.parse(m.utcDate) || 0, h = skAr(m.home.name), aw = skAr(m.away.name); let b = null, bs = -1; for (const c of src) { if (Math.abs(Date.parse(c.utcDate) - t0) > 108e5) continue; const sc = (Math.max(lcsR(h, skEn(c.home.name)), lcsR(skEn(m.home.en), skEn(c.home.name))) + Math.max(lcsR(aw, skEn(c.away.name)), lcsR(skEn(m.away.en), skEn(c.away.name)))) / 2; if (sc > bs) { bs = sc; b = c; } } return b ? { id, tf: (m.home.en || '') + ' - ' + (m.away.en || ''), af: b.home.name + ' - ' + b.away.name, st: b.status, t: b.utcDate, sc: Math.round(bs * 100) / 100 } : { id, af: null }; });
    }
  }
  // نتائج مباشرة كل 15 ثانية من API-Football (اشتراك Ultra) فوق قائمة اليوم
  if (date === t && env.API_FOOTBALL_KEY && list.some(m => Date.parse(m.utcDate) < Date.now() && Date.parse(m.utcDate) > Date.now() - 108e5)) {
    const lvAF = await afLiveRead(env, ctx);
    if (lvAF && lvAF.matches && lvAF.matches.length) { const n = base === tf ? fuzzyOverlay(list, lvAF.matches, true, env.ARTICLES ? await teamTr(env) : null) : idOverlay(list, lvAF.matches); if (n) source += ' + مباشر'; }
  }
  manualOverlay(list);
  await autoOverlay(list, env);
  const out = { date, fetchedAt: base.fetchedAt, source, matches: list };
  if (tf && tf.error) out.tifoError = tf.error;
  if (fill) out.fill = fill;
  if (af && af.error) out.apiFootballError = af.error;
  return json(out, 200, date === t ? 15 : 600);
}

// ملف تيفو المباشر (كل 30 ثانية): الدقيقة والنتيجة والحالة
function liveOverlay(list, live) {
  const idx = new Map(live.map(m => ['tf' + m.id, m]));
  for (const m of list) {
    const l = idx.get(m.id); if (!l) continue;
    const st = l.status === 'ht' ? 'PAUSED' : TF_STATUS[l.status] || m.status;
    m.status = st; if (l.minute && l.minute !== 'HT') m.minute = l.minute;
    if (l.home && l.home[2] != null) m.score = { home: l.home[2], away: l.away[2] ?? 0 };
  }
}

function manualOverlay(list) {
  for (const m of list) { const mn = MANUAL[m.id];
    // مباراة مؤجلة موثّقة يدوياً (status: POSTPONED) والمزوّد ما زال يعرضها «قادمة» بعد موعدها
    if (mn && mn.status === 'POSTPONED' && !mn.score && m.status === 'SCHEDULED') { m.status = 'POSTPONED'; m.score = { home: null, away: null }; m.manual = { sources: mn.sources || [] }; continue; }
    if (!mn || !mn.score || (m.status === 'FINISHED' && m.score && m.score.home != null)) continue;
    m.score = { home: mn.score.home, away: mn.score.away }; m.status = 'FINISHED'; m.manual = { sources: mn.sources || [] }; }
}
/* ---------- نتائج المباريات الناقصة آلياً (قرار المالك 12 ديسمبر 2026): بحث Google عبر Gemini بسقف يومي ----------
   لكل مباراة منتهية بلا نتيجة عند أي مزوّد (بعد 3 ساعات من موعدها، أمس واليوم): نسأل Gemini مع بحث Google، ولا نقبل النتيجة إلا إذا
   (1) قال إن المباراة انتهت ونفس التاريخ والفريقين والفئة، (2) وظهرت في مصدرين بنطاقين مختلفين أو في مصدر موثوق واحد من القائمة،
   والنطاقات يجب أن تكون ضمن مصادر البحث الفعلية (groundingMetadata) لا مجرد ادعاء النموذج. النتائج في KV ‎as:res‎ وتُعرض فوق القوائم. */
const AS_CAP = 40;   // سقف طلبات البحث اليومية (8 مباريات في الطلب)
const AS_TRUST = /(^|\.)(kooora\.com|filgoal\.com|yallakora\.com|aljazeera\.net|alarabiya\.net|bbc\.(com|co\.uk)|flashscore\.[a-z.]+|soccerway\.com|betexplorer\.com|fotmob\.com|sofascore\.com|footballwebpages\.co\.uk|espn\.[a-z.]+|lnfa\.dz|lfp\.dz|saff\.com\.sa|spl\.com\.sa|efa\.com\.eg|jfa\.jo|uaefa\.ae|qfa\.qa|frmf\.ma|ftf\.org\.tn|sudanfa\.[a-z.]+|syrian-fa\.[a-z.]+|lff\.ly)$/i;
const AS_ARAB = /Saudi|Egypt|Jordan|Emirates|UAE|Qatar|Kuwait|Bahrain|Oman|Iraq|Syria|Lebanon|Palestine|Morocco|Algeria|Tunisia|Libya|Sudan|Yemen|Mauritania/i;
const asHost = u => { try { return new URL(u).hostname.replace(/^www\./, '').toLowerCase(); } catch (e) { return ''; } };
async function autoOverlay(list, env) {
  if (!env.ARTICLES) return;
  const res = await env.ARTICLES.get('as:res', { type: 'json', cacheTtl: 60 }).catch(() => null); if (!res) return;
  for (const m of list) { const a = res[m.id]; if (!a || MANUAL[m.id] || (m.status === 'FINISHED' && m.score && m.score.home != null)) continue;
    m.score = { home: a.score.home, away: a.score.away }; m.status = 'FINISHED'; m.manual = { sources: a.sources || [], auto: true, single: !!a.single }; }
}
async function autoScores(env, ctx) {
  const KV = env.ARTICLES; if (!KV || !gemKey(env)) return;
  const day = new Date().toISOString().slice(0, 10), uk = 'as:use:' + day;
  if (+((await KV.get(uk)) || 0) >= AS_CAP) return;
  const res = (await KV.get('as:res', 'json')) || {}, tried = (await KV.get('as:tried', 'json')) || {}, now = Date.now(), t = today();
  let cand = [];
  for (const d of [shift(t, -1), t]) {
    const j = await (await matches(d, env, ctx)).json().catch(() => null); if (!j || !j.matches) continue;
    for (const m of j.matches) { const ko = Date.parse(m.utcDate) || 0, tr = tried[m.id];
      if (m.status !== 'SCHEDULED' || ko > now - 108e5 || ko < now - 1296e5 || res[m.id] || MANUAL[m.id]) continue;   // من 3 ساعات حتى 36 ساعة بعد الموعد
      if (tr && tr.why !== 'err' && (tr.n >= 3 || now - Date.parse(tr.at) < 108e5)) continue;   // 3 محاولات على الأكثر، بينها 3 ساعات
      cand.push({ m, d }); } }
  if (!cand.length) { await KV.put('as:last', JSON.stringify({ at: new Date().toISOString(), cand: 0 })); return; }
  cand.sort((a, b) => (AS_ARAB.test(b.m.competition && b.m.competition.country || '') - AS_ARAB.test(a.m.competition && a.m.competition.country || '')) || (Date.parse(a.m.utcDate) - Date.parse(b.m.utcDate)));   // الدوريات العربية أولاً
  const log = { at: new Date().toISOString(), cand: cand.length, asked: 0, added: [], rejected: [] };
  for (let b = 0; b < 3 && cand.length; b++) {   // 3 طلبات على الأكثر في كل تشغيل ساعي (24 مباراة)
    if (+((await KV.get(uk)) || 0) >= AS_CAP) break;
    const batch = cand.splice(0, 8), q = batch.map(({ m }) => ({ key: m.id, date_utc: m.utcDate, competition: (m.competition && m.competition.name) || '', country: (m.competition && m.competition.country) || '', home: m.home.en || m.home.name, home_ar: m.home.name, away: m.away.en || m.away.name, away_ar: m.away.name }));
    const sys = 'You find FINAL scores of football matches by searching the web. For each match (kickoff time in UTC) search results sites, official league/federation/club sites and Arabic sports sites. Rules: the match must be the SAME date (allow the local date to differ by one day only because of timezone), the SAME two teams, the SAME category (men/women/youth/reserve as implied by the names and competition), and it must be FINISHED (not live, not postponed, not abandoned). home_score is ALWAYS the goals of the team given as "home" in the input, even if a source lists the teams reversed. Never guess. If you cannot find an explicit final score, set found=false. Reply with a JSON array only: [{"key":"<input key>","found":true|false,"finished":true|false,"postponed":true|false,"home_score":<int|null>,"away_score":<int|null>,"sources":["<full URL of each page that shows this final score>"]}]';
    const used = +((await KV.get(uk)) || 0); await KV.put(uk, String(used + 1), { expirationTtl: 172800 });   // نحجز الطلب قبل إرساله: السقف لا يُتجاوز حتى مع الأخطاء
    let g; try { g = await gemini(env, KV, JSON.stringify(q), { sys, search: true, temp: 0, json: false, cap: AS_CAP * 3, capKey: 'as:gem:' + day }); }
    catch (e) { log.err = String(e.message || e).slice(0, 300); await KV.put(uk, String(used), { expirationTtl: 172800 }); break; }   // خطأ Gemini (مثل 429) لا يُحسب محاولة للمباراة: نعيد في التشغيل التالي
    log.asked += batch.length;
    const grounded = new Set((g.sources || []).map(x => String(x.title || '').toLowerCase().replace(/^www\./, '').trim()).filter(Boolean));
    let arr = []; try { const tx = g.text; arr = JSON.parse(tx.slice(tx.indexOf('['), tx.lastIndexOf(']') + 1)); } catch (e) { arr = []; }
    for (const { m, d } of batch) {
      const r = (Array.isArray(arr) ? arr : []).find(x => x && x.key === m.id), tr = { n: ((tried[m.id] || {}).n || 0) + 1, at: new Date().toISOString() };
      const hs = r && r.home_score, as = r && r.away_score;
      const urls = [...new Set(((r && r.sources) || []).filter(u => /^https:\/\//.test(u)))].filter(u => { const h = asHost(u); return h && [...grounded].some(gd => h === gd || h.endsWith('.' + gd) || gd.endsWith('.' + h)); });
      const hosts = [...new Set(urls.map(u => asHost(u).split('.').slice(-2).join('.')))];
      const single = hosts.length === 1 && AS_TRUST.test(asHost(urls[0]));
      if (r && r.found && r.finished && !r.postponed && Number.isInteger(hs) && Number.isInteger(as) && hs >= 0 && as >= 0 && hs < 30 && as < 30 && (hosts.length >= 2 || single)) {
        res[m.id] = { date: d, home: m.home.name, away: m.away.name, score: { home: hs, away: as }, sources: urls.slice(0, 4), single: hosts.length < 2, added: new Date().toISOString() };
        log.added.push(m.id + ' ' + m.home.name + ' ' + hs + '-' + as + ' ' + m.away.name + (hosts.length < 2 ? ' (مصدر واحد)' : ''));
        delete tried[m.id];
      } else { tr.why = !r ? 'no-answer' : r.postponed ? 'postponed' : !r.found ? 'not-found' : !(hosts.length) ? 'unverified-sources' : 'one-source'; tried[m.id] = tr; log.rejected.push(m.id + ':' + tr.why); }
    }
  }
  // تنظيف: نحتفظ بآخر 10 أيام فقط
  const lim = shift(t, -10); for (const k in res) if (res[k].date < lim) delete res[k]; for (const k in tried) if (now - Date.parse(tried[k].at) > 3 * 864e5) delete tried[k];
  await KV.put('as:res', JSON.stringify(res)); await KV.put('as:tried', JSON.stringify(tried)); await KV.put('as:last', JSON.stringify(log));
}
// تغطية يوم: مباريات تيفو التي لا يقابلها شيء عند API-Football (KV فقط) + المنتهية بلا نتيجة — يقرؤها الفحص الفجري والساعي
async function coverage(date, env, ctx) {
  const t = today(), tf = await tfDayOrSnap(date, t, env, ctx);
  if (!tf || !tf.matches || !tf.matches.length) {   // لا جدول تيفو (مثل يوم يُعرض من API-Football فقط): كل ما يظهر مغطّى؛ نعيد المنتهية بلا نتيجة فقط
    const real = await (await matches(date, env, ctx)).json().catch(() => ({ matches: [] }));
    const missing = (real.matches || []).filter(m => m.status === 'SCHEDULED' && Date.parse(m.utcDate) < Date.now() - 108e5).map(m => ({ id: m.id, utc: m.utcDate, comp: m.competition && m.competition.name, home: m.home.name, away: m.away.name, status: m.status, manual: !!MANUAL[m.id] }));
    return json({ date, total: (real.matches || []).length, tifo: false, uncovered: [], missing });
  }
  let src = []; for (const d of [shift(date, -1), date, shift(date, 1)]) { const k = await env.ARTICLES.get('afday:' + d, 'json'); if (k && k.matches) src = src.concat(k.matches); }
  const tr = await teamTr(env);
  // نسخة تجريبية: كل مباراة «لم تبدأ» وكل مباراة عند API-Football «منتهية» حتى نعرف أيها له مقابل بغض النظر عن الحالة
  const probe = tf.matches.map(m => ({ ...m, status: 'SCHEDULED', score: null, home: { ...m.home }, away: { ...m.away } }));
  fuzzyOverlay(probe, src.map(c => ({ ...c, status: 'FINISHED', score: { home: 0, away: 0 } })), false, tr);
  const real = await (await matches(date, env, ctx)).json().catch(() => ({ matches: [] })), byId = {}; for (const m of real.matches || []) byId[m.id] = m;
  const row = m => { const r = byId[m.id] || m; return { id: m.id, utc: m.utcDate, comp: m.competition && m.competition.name, cc: m.competition && m.competition.country, home: m.home.name, away: m.away.name, homeEn: m.home.en, awayEn: m.away.en, status: r.status, score: r.score && r.score.home != null ? r.score : null, manual: !!MANUAL[m.id] }; };
  const uncovered = probe.filter(m => m.status === 'SCHEDULED' && !/^(POSTPONED|CANCELLED)$/.test((byId[m.id] || {}).status || '')).map(m => row(tf.matches.find(x => x.id === m.id)));
  const missing = (real.matches || []).filter(m => m.status === 'SCHEDULED' && Date.parse(m.utcDate) < Date.now() - 108e5).map(m => row(m));
  return json({ date, total: tf.matches.length, afN: src.length, uncovered, missing });
}

// API-Football مع "ذاكرة للفشل": إذا رفض (مثلاً انتهت الـ100 طلب) لا نعيد المحاولة قبل 30 دقيقة
async function cachedAF(date, t, env, ctx) {
  // أولاً: نسخة المهمة المجدولة في KV (لا طلب جديد من الزائر)
  if (env.ARTICLES) { const k = await env.ARTICLES.get('afday:' + date, { type: 'json', cacheTtl: 60 }).catch(() => null);
    if (k && k.matches && k.matches.length) { const age = Date.now() - Date.parse(k.at); if (date === t ? age < 6e5 : date < t ? (localDay(k.at) > date || age < 36e5) : age < (date === shift(t, 1) ? 36e5 : 432e5)) return { matches: k.matches, at: k.at, fetchedAt: k.at }; } }
  const cache = caches.default, failKey = new Request('https://az-sports-cache/af-fail2');
  const failed = await cache.match(failKey);
  if (failed) return { error: (await failed.text()) + ' (إعادة المحاولة لاحقاً)' };
  const d = await cached('af', date, ttlAF(date, t), () => fetchAF(date, env), ctx);
  if (d.error) ctx.waitUntil(cache.put(failKey, new Response(d.error, { headers: { 'Cache-Control': 'public, max-age=' + afFailTtl(d.error) } })));
  return d;
}

/* ---------- تيفو: كل مباريات اليوم (FotMob + 365Scores للدوريات العربية) ---------- */
const TF_STATUS = { scheduled: 'SCHEDULED', live: 'IN_PLAY', ht: 'PAUSED', finished: 'FINISHED', awarded: 'AWARDED', postponed: 'POSTPONED', cancelled: 'CANCELLED', canceled: 'CANCELLED', abandoned: 'CANCELLED', suspended: 'SUSPENDED' };
/* ---------- نموذج التواصل: يُرسل إلى البريد الرسمي عبر Cloudflare Email (بدون أي مفتاح في الكود) ---------- */
function b64u8(str) { const b = new TextEncoder().encode(str); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }
async function contactForm(request, env) {
  if (!env.MAILER || !env.CONTACT_TO) return json({ error: 'خدمة المراسلة غير مفعّلة بعد' }, 503);
  const b = await request.json().catch(() => ({}));
  if (b.website) return json({ ok: true }); // فخ للبرامج الآلية
  const name = String(b.name || '').trim().slice(0, 80), email = String(b.email || '').trim().slice(0, 120), topic = String(b.topic || 'استفسار عام').slice(0, 40), msg = String(b.message || '').trim().slice(0, 4000);
  if (!name || !/^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$/.test(email) || msg.length < 5) return json({ error: 'بيانات غير مكتملة' }, 400);
  const ip = request.headers.get('cf-connecting-ip') || 'x', key = new Request('https://az-sports-cache/contact/' + ip);
  if (await caches.default.match(key)) return json({ error: 'أرسلت رسالة قبل قليل، حاول بعد دقيقة' }, 429);
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const body = `الاسم: ${name}\nالبريد: ${email}\nالموضوع: ${topic}\nالدولة: ${request.cf && request.cf.country || ''}\n\n${msg}\n\n— أُرسلت من نموذج التواصل في azsport.net`;
  const raw = [`From: "AZ SPORT" <noreply@azsport.net>`, `To: ${env.CONTACT_TO}`, `Reply-To: ${email.replace(/[\r\n]/g, '')}`, `Subject: =?UTF-8?B?${b64u8('[AZ SPORT] ' + topic + ' — ' + name)}?=`,
    `Message-ID: <${id}@azsport.net>`, `Date: ${new Date().toUTCString()}`, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', b64u8(body).replace(/.{76}/g, '$&\r\n')].join('\r\n');
  try { await env.MAILER.send(new EmailMessage('noreply@azsport.net', env.CONTACT_TO, raw)); }
  catch (e) { return json({ error: 'تعذر الإرسال الآن' }, 502); }
  await caches.default.put(key, new Response('1', { headers: { 'Cache-Control': 'public, max-age=60' } }));
  return json({ ok: true });
}
/* ---------- تعريب أسماء البطولات والفرق التي لا يوفّر المصدر اسمها العربي ---------- */
const CC3 = { ARM:'AM',GEO:'GE',AZE:'AZ',KAZ:'KZ',UZB:'UZ',IRN:'IR',IRQ:'IQ',SYR:'SY',LIB:'LB',LBN:'LB',JOR:'JO',KSA:'SA',SAU:'SA',UAE:'AE',ARE:'AE',QAT:'QA',KUW:'KW',BHR:'BH',OMA:'OM',YEM:'YE',EGY:'EG',MAR:'MA',ALG:'DZ',DZA:'DZ',TUN:'TN',LBY:'LY',SUD:'SD',BUL:'BG',HUN:'HU',SVK:'SK',SVN:'SI',BIH:'BA',MNE:'ME',MKD:'MK',ALB:'AL',CYP:'CY',ISL:'IS',IRL:'IE',LTU:'LT',LVA:'LV',EST:'EE',BLR:'BY',MDA:'MD',GUA:'GT',CRC:'CR',HON:'HN',SLV:'SV',PAN:'PA',MEX:'MX',USA:'US',CAN:'CA',BRA:'BR',ARG:'AR',CHI:'CL',COL:'CO',URU:'UY',PAR:'PY',PER:'PE',ECU:'EC',BOL:'BO',VEN:'VE',NZL:'NZ',AUS:'AU',JPN:'JP',KOR:'KR',CHN:'CN',THA:'TH',VIE:'VN',IDN:'ID',MAS:'MY',IND:'IN',NGA:'NG',GHA:'GH',RSA:'ZA',KEN:'KE',CMR:'CM',SEN:'SN',CIV:'CI',FRO:'FO',LUX:'LU',MLT:'MT',AND:'AD',SMR:'SM',GIB:'GI',  ENG: 'GB', SCO: 'GB', WAL: 'GB', NIR: 'GB', ESP: 'ES', ITA: 'IT', GER: 'DE', FRA: 'FR', POR: 'PT', NED: 'NL', BEL: 'BE', TUR: 'TR', GRE: 'GR', SUI: 'CH', AUT: 'AT', DEN: 'DK', SWE: 'SE', NOR: 'NO', FIN: 'FI', POL: 'PL', CZE: 'CZ', CRO: 'HR', SRB: 'RS', ROU: 'RO', UKR: 'UA', RUS: 'RU', USA: 'US', MEX: 'MX', CAN: 'CA', BRA: 'BR', ARG: 'AR', CHI: 'CL', COL: 'CO', URU: 'UY', PAR: 'PY', PER: 'PE', ECU: 'EC', BOL: 'BO', VEN: 'VE', CRC: 'CR', HON: 'HN', SLV: 'SV', GUA: 'GT', PAN: 'PA', JPN: 'JP', KOR: 'KR', CHN: 'CN', AUS: 'AU', IND: 'IN', IRN: 'IR', KSA: 'SA', UAE: 'AE', QAT: 'QA', EGY: 'EG', MAR: 'MA', ALG: 'DZ', TUN: 'TN', JOR: 'JO', IRQ: 'IQ', KUW: 'KW', BHR: 'BH', OMA: 'OM', LBN: 'LB', SYR: 'SY', LBY: 'LY', SUD: 'SD', RSA: 'ZA', NGA: 'NG', GHA: 'GH', SEN: 'SN', CIV: 'CI', CMR: 'CM', IRL: 'IE', HUN: 'HU', BUL: 'BG', SVK: 'SK', SVN: 'SI', ISR: 'IL', CYP: 'CY', ISL: 'IS', THA: 'TH', VIE: 'VN', IDN: 'ID', MAS: 'MY', UZB: 'UZ', KAZ: 'KZ' };
const PHR = [[/uefa champions league/i, 'دوري أبطال أوروبا'], [/uefa super cup/i, 'كأس السوبر الأوروبي'], [/caf champions league/i, 'دوري أبطال أفريقيا'], [/caf confederation cup/i, 'كأس الكونفدرالية الأفريقية'], [/women'?s world cup qualification/i, 'تصفيات كأس العالم للسيدات'], [/world cup qualification/i, 'تصفيات كأس العالم'], [/olympic.*women/i, 'أولمبياد السيدات'], [/club friendlies/i, 'مباريات ودية للأندية'], [/friendlies|friendly/i, 'مباريات ودية'],
  [/nations league/i, 'دوري الأمم'], [/champions league/i, 'دوري الأبطال'], [/europa league/i, 'الدوري الأوروبي'], [/conference league/i, 'دوري المؤتمر'], [/super ?cup/i, 'كأس السوبر'], [/league cup/i, 'كأس الرابطة'], [/premier league/i, 'الدوري الممتاز'], [/super league 2\b/i, 'الدرجة الثانية'], [/super league|superliga/i, 'الدوري الممتاز'],
  // أسماء درجات بلا رقم صريح (تظهر حين تتوقف تيفو ونعتمد أسماء API-Football): بدونها يظهر «دوري ألمانيا» للدرجات الخمس كلها و«دوري مصر» للدرجة الثانية
  [/2\.\s?(frauen-)?bundesliga/i, 'الدرجة الثانية'], [/\bbundesliga\b|ekstraklasa|eredivisie|jupiler pro league|premiership|premier soccer league|elite one|^serie a\b/i, 'الدوري الممتاز'], [/regionalliga/i, 'الدوري الإقليمي'], [/oberliga/i, 'الدرجة الخامسة'],
  [/campionato primavera\s*-?\s*\d?/i, 'الدوري للشباب'], [/reserve (pro )?league/i, 'الدوري للرديف'], [/challenger pro league|challenge league|elite two|tweede divisie|druha liga|second league|second nl|liga leumit/i, 'الدرجة الثانية'],
  [/eerste divisie|persha liga|first league|first nl|^i liga$|1st division|1\. ?division|division one/i, 'الدرجة الأولى'], [/^serie c\b|derde divisie|league one|liga alef|liga nusantara/i, 'الدرجة الثالثة'], [/^serie d\b|league two/i, 'الدرجة الرابعة'], [/2\. ?division/i, 'الدرجة الثانية'],
  [/first division|primera divisi[oó]n|1\. ?liga|division 1/i, 'الدرجة الأولى'], [/second division|segunda divisi[oó]n|2\. ?liga|division 2|championship/i, 'الدرجة الثانية'], [/third division|3\. ?liga/i, 'الدرجة الثالثة'], [/playoffs?/i, 'الملحق'], [/qualification|qualifiers?/i, 'التصفيات'],
  [/concacaf/i, 'الكونكاكاف'], [/conmebol/i, 'أمريكا الجنوبية'], [/\buefa\b/i, 'أوروبا'], [/\bafc\b/i, 'آسيا'], [/\bcaf\b/i, 'أفريقيا'], [/\bofc\b/i, 'أوقيانوسيا']];
// احتياط حين لا تتوفر بيانات Intl العربية في بيئة التشغيل (ظهر «دوري ar» بدل «دوري الأرجنتين»)
const CC_AR = { ES: 'إسبانيا', IT: 'إيطاليا', DE: 'ألمانيا', FR: 'فرنسا', PT: 'البرتغال', NL: 'هولندا', BE: 'بلجيكا', GR: 'اليونان', TR: 'تركيا', SA: 'السعودية', EG: 'مصر', MA: 'المغرب', DZ: 'الجزائر', TN: 'تونس', JO: 'الأردن', QA: 'قطر', AE: 'الإمارات', KW: 'الكويت', IQ: 'العراق', OM: 'عُمان', BH: 'البحرين', BR: 'البرازيل', AR: 'الأرجنتين', US: 'الولايات المتحدة', MX: 'المكسيك' };
const CC_SUB = { 'GB-ENG': 'إنجلترا', 'GB-SCT': 'اسكتلندا', 'GB-WLS': 'ويلز', 'GB-NIR': 'أيرلندا الشمالية' };
function countryAr(cc) { const c2 = cc && (cc.length === 2 ? String(cc).toUpperCase() : CC3[String(cc).toUpperCase()]); if (cc && CC_SUB[String(cc).toUpperCase()]) return CC_SUB[String(cc).toUpperCase()]; if (!c2) return ''; let n = ''; try { n = new Intl.DisplayNames(['ar'], { type: 'region' }).of(c2) || ''; } catch (e) {} return /[؀-ۿ]/.test(n) && !/[A-Za-z]/.test(n) ? n : (CC_AR[c2] || ''); }
// ترجمة محفوظة صالحة: حروف عربية فقط (مع أرقام ومسافات وعلامات بسيطة)، لا حروف هندية/كورية/لاتينية متسربة من نموذج الترجمة
// حروف فارسية تظهر أحياناً في الترجمة الآلية (پرسپولیس، کولراين) ← مقابلها العربي
const faAr = v => String(v).replace(/[ھہە]/g, 'ه').replace(/ۃ/g, 'ة').replace(/ی/g, 'ي').replace(/ک/g, 'ك').replace(/گ/g, 'غ').replace(/پ/g, 'ب').replace(/چ/g, 'تش').replace(/ژ/g, 'ج');
const okAr = v => typeof v === 'string' && /[؀-ۿ]/.test(v) && /^[؀-ۿ\s0-9().\-'·—–/&:«»]+$/.test(v);
function arComp(ar, en, cc) {
  if (ar && !/[A-Za-z]/.test(ar)) return /^دوري الدرجة (الأولى|الثانية|الثالثة|الرابعة)$/.test(ar.trim()) && cc && countryAr(cc) ? ar + ' (' + countryAr(cc) + ')' : ar;
  const src = ar || en || ''; if (!src) return '';
  let t = src; const out = [];
  for (const [re, w] of PHR) if (re.test(t)) { out.push(w); t = t.replace(re, ' '); }
  const women = /women|\(w\)|feminin|femenin|frauen/i.test(src), age = (src.match(/u-?(\d{2})\b/i) || [])[1];
  const rest = t.replace(/women'?s?|\(w\)|u-?\d{2}|\bcup\b|copa|pokal|coupe|coppa|ta[cç]a|kupas[ıi]|kupa|\bkup\b|beker|puchar|cupen|\bcupa\b|bikar|poh[aá]r|kubok|liga|league|serie|ligue|division|primera|segunda|pro\b|\b[0-9ab]\b|[\-–,]/gi, ' ').trim();
  const ca = countryAr(cc), regional = out.some(w => /كأس العالم|الكونكاكاف|أوروبا|آسيا|أفريقيا|أمريكا الجنوبية|أوقيانوسيا|ودية/.test(w));
  const level = out.filter(w => /الدرجة|الممتاز|الإقليمي|للشباب|للرديف/.test(w)).map(w => w.replace(/^الدوري\s*/, '')).join(' ');
  const other = out.filter(w => !/الدرجة|الممتاز|الإقليمي|للشباب|للرديف/.test(w));
  let name;
  if (regional) name = other.join(' — ');
  else {
    if (!ca && (/[A-Za-z]{3,}/.test(rest) || !out.length)) return src;
    const isCup = /\bcup\b|copa|pokal|coupe|coppa|ta[cç]a|kupa|\bkup\b|beker|puchar|cupen|\bcupa\b|bikar|poh[aá]r|kubok/i.test(src) || other.some(w => /كأس/.test(w));   // أسماء الكؤوس بلغاتها (Türkiye Kupası، KNVB Beker، Puchar Polski، Svenska Cupen…) ظهرت «دوري تركيا» لمباراة كأس تركيا (فحص 24 ديسمبر)
    const base = other.length ? other.join(' ') + (ca ? ' ' + ca : '') : (isCup ? 'كأس ' : 'دوري ') + ca;
    // رقم المجموعة (Liga III - Serie 2) ليس رقم الدرجة؛ نحذفه قبل استنتاج الدرجة، ونميّز الثالثة (III/3)
    const lvSrc = src.replace(/\s*[-–,]\s*(serie|seria|series|group|grupo|groupe|girone|gruppe)\s+\S+/gi, '');
    const lv = level || (/(^|\s)(iii|3)(\s|$)|tercera|third/i.test(lvSrc) ? 'الدرجة الثالثة' : /(^|\s)(2|ii|b)(\s|$)|segunda|second/i.test(lvSrc) ? 'الدرجة الثانية' : '');
    name = base + (lv ? ' ' + lv : '');
  }
  if (age) name += ' تحت ' + age + ' عاماً';
  if (women && !/سيدات/.test(name)) name += ' للسيدات';
  return name.replace(/\s+/g, ' ').trim();
}
// حروف عبرية تتسرب أحياناً إلى الأسماء العربية لدى المزود (مثل «غانדזاسار»): نحولها لمقابلها العربي
const HEB = { 'א': 'ا', 'ב': 'ب', 'ג': 'ج', 'ד': 'د', 'ה': 'ه', 'ו': 'و', 'ז': 'ز', 'ח': 'ح', 'ט': 'ط', 'י': 'ي', 'כ': 'ك', 'ך': 'ك', 'ל': 'ل', 'מ': 'م', 'ם': 'م', 'נ': 'ن', 'ן': 'ن', 'ס': 'س', 'ע': 'ع', 'פ': 'ف', 'ף': 'ف', 'צ': 'ص', 'ץ': 'ص', 'ק': 'ق', 'ר': 'ر', 'ש': 'ش', 'ת': 'ت' };
function arTeam(n) { return String(n || '').replace(/[\u05D0-\u05EA]/g, c => HEB[c] || '').replace(/\s*\(W\)\s*$/, ' (سيدات)').replace(/\s*U-?(\d{2})\s*$/i, ' تحت $1'); }
// مباريات أُعلن إلغاؤها رسمياً ويعرضها تيفو «منتهية» بلا نتيجة قبل موعدها
// tf365:4883814 السعودية ضد قطر (ودية، 27 ديسمبر 2026): ألغاها الاتحاد القطري — qna.org.qa (6 نوفمبر 2026) وraya.com (5 نوفمبر 2026)
const TF_CANCELLED = new Set(['tf365:4883814']);
async function fetchTifoDay(date) {
  const d = await tifo('all/' + date.replace(/-/g, '') + '.json');
  const matches = [];
  for (const l of d.leagues || []) for (const m of l.matches || []) {
    let st = TF_CANCELLED.has('tf' + m.id) ? 'CANCELLED' : TF_STATUS[m.status] || 'SCHEDULED';
    if ((st === 'FINISHED' || st === 'AWARDED') && m.home[2] == null && Date.now() < Date.parse(m.utc)) st = 'SCHEDULED';   // «منتهية» بلا نتيجة قبل موعدها (خطأ تيفو في الوديات المغلقة): تبقى مجدولة
    const started = st !== 'SCHEDULED' && st !== 'POSTPONED' && st !== 'CANCELLED';
    matches.push({
      id: 'tf' + m.id, utcDate: m.utc, status: st, minute: m.minute && m.minute !== 'HT' ? m.minute : null,
      competition: { code: 'TF' + l.id, tifo: l.id, name: arComp(l.name_ar, l.name, l.cc), country: l.cc },
      home: { name: TID_AR[m.home[0]] || arTeam(m.home[1]), tid: m.home[0], en: m.home[1] }, away: { name: TID_AR[m.away[0]] || arTeam(m.away[1]), tid: m.away[0], en: m.away[1] },
      score: { home: started ? m.home[2] ?? null : null, away: started ? m.away[2] ?? null : null }
    });
  }
  return { matches };
}

// كل 100 طلب في اليوم: اليوم الحالي كل 20 دقيقة (72 طلباً كحد أقصى)، الأيام الأخرى نادراً
function ttlAF(date, t) { return date === t ? 60 : date < t ? 3600 : 1800; }
function ttlFD(date, t) { return date === t ? 60 : date < t ? 3600 : 1800; }

async function cached(tag, date, ttl, loader, ctx) {
  const cache = caches.default;
  const key = new Request(`https://az-sports-cache/${tag}/${date}`);
  const hit = await cache.match(key);
  if (hit) return hit.json();
  let data;
  try { data = await loader(); } catch (e) { data = { error: String(e.message || e) }; }
  if (!data.error) {
    data.fetchedAt = new Date().toISOString();
    ctx.waitUntil(cache.put(key, new Response(JSON.stringify(data), {
      headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${ttl}` }
    })));
  }
  return data;
}

/* ---------- API-Football ---------- */
const AF_STATUS = {
  TBD: 'SCHEDULED', NS: 'SCHEDULED',
  '1H': 'IN_PLAY', '2H': 'IN_PLAY', ET: 'IN_PLAY', P: 'IN_PLAY', LIVE: 'IN_PLAY', BT: 'PAUSED', HT: 'PAUSED',
  FT: 'FINISHED', AET: 'FINISHED', PEN: 'FINISHED', AWD: 'AWARDED', WO: 'AWARDED',
  PST: 'POSTPONED', SUSP: 'SUSPENDED', INT: 'SUSPENDED', CANC: 'CANCELLED', ABD: 'CANCELLED'
};

async function fetchAF(date, env, dx) {
  // إعادة الرفض اللحظي تتم داخل afFetch وحدها (5 محاولات): الحلقة الخارجية السابقة (3×5 طلبات حتى ~60 ثانية) كانت تمدّ طلب afSync إلى تشغيل الدقيقة التالية فيتزامن طلبان لليوم نفسه ويتكرر الرفض (afsync:err 26 ديسمبر 08:08 UTC: نجاح 08:08:52 ورفض 08:08:53 لليوم نفسه)
  const res = await afFetch(`${AF_BASE}/fixtures?date=${date}&timezone=${encodeURIComponent(TZ)}`, { headers: { 'x-apisports-key': env.API_FOOTBALL_KEY } }, dx);
  if (!res.ok) return { error: 'API-Football ' + res.status };
  const data = await res.json();
  const errs = data.errors && (Array.isArray(data.errors) ? data.errors.length : Object.keys(data.errors).length);
  if (errs) return { error: 'API-Football: ' + JSON.stringify(data.errors).slice(0, 200) };
  return {
    matches: (data.response || []).map(x => ({
      id: 'af' + x.fixture.id,
      utcDate: new Date(x.fixture.timestamp * 1000).toISOString(),
      status: AF_STATUS[x.fixture.status?.short] || 'SCHEDULED',
      minute: x.fixture.status?.elapsed != null ? x.fixture.status.elapsed + (x.fixture.status.extra ? '+' + x.fixture.status.extra : '') : null,
      competition: { code: 'AF' + x.league.id, id: x.league.id, name: x.league.name, country: x.league.country, emblem: x.league.logo, round: x.league.round },
      home: { name: x.teams.home.name, crest: x.teams.home.logo, id: x.teams.home.id },
      away: { name: x.teams.away.name, crest: x.teams.away.logo, id: x.teams.away.id },
      score: /^(CANC|PST)$/.test(x.fixture.status?.short || '') ? { home: null, away: null } : { home: x.goals.home, away: x.goals.away }   // ملغاة/مؤجلة لم تُلعب: لا «0-0» وهمية
    }))
  };
}

/* ---------- football-data.org ---------- */
async function fetchFD(date, env) {
  const res = await fetch(`${FD_BASE}/matches?dateFrom=${shift(date, -1)}&dateTo=${shift(date, 1)}`, {
    headers: { 'X-Auth-Token': env.FOOTBALL_DATA_KEY }
  });
  if (!res.ok) return { error: 'football-data ' + res.status };
  const data = await res.json();
  return {
    matches: (data.matches || []).filter(m => localDay(m.utcDate) === date).map(m => ({
      id: 'fd' + m.id,
      utcDate: m.utcDate,
      status: m.status,
      minute: m.minute ?? null,
      competition: { code: m.competition?.code, name: m.competition?.name, emblem: m.competition?.emblem },
      home: { name: m.homeTeam?.name, short: m.homeTeam?.shortName, crest: m.homeTeam?.crest },
      away: { name: m.awayTeam?.name, short: m.awayTeam?.shortName, crest: m.awayTeam?.crest },
      score: { home: m.score?.fullTime?.home ?? null, away: m.score?.fullTime?.away ?? null }
    }))
  };
}

// نتائج football-data تتحدث كل دقيقة: نركّبها فوق مباريات API-Football المطابقة (نفس الموعد ونفس الفريقين)
function overlay(afList, fdList) {
  const idx = new Map();
  for (const m of fdList) { const h = word(m.home.name), w = word(m.away.name); if (h) idx.set(m.utcDate.slice(0, 16) + '|' + h, m); if (w) idx.set(m.utcDate.slice(0, 16) + '|a|' + w, m); }
  let n = 0;
  for (const m of afList) {
    const k = m.utcDate.slice(0, 16), h = word(m.home.en || m.home.name), w = word(m.away.en || m.away.name), f = (h && idx.get(k + '|' + h)) || (w && idx.get(k + '|a|' + w));
    if (!f || f.score.home == null) continue;
    m.score = f.score; m.status = f.status; if (f.minute != null) m.minute = f.minute; n++;
  }
  return n;
}

/* ---------- خطة احتياطية عند توقف تيفو ----------
   كل دقيقة: نفحص «المباشر» عند تيفو؛ إن توقف أكثر من 30 دقيقة نجلب مباريات أمس/اليوم/غداً من API-Football
   (طلب واحد في الدقيقة على الأكثر، من المهمة المجدولة لا من الزوار) ونحفظها في KV، ونترجم أسماء الفرق للعربية مرة واحدة */
let TR_MEM = null, TR_AT = 0;
// أسماء يختلف فيها المزوّدان كثيراً (تُستخدم للمطابقة فقط)
const TR_SEED = { 'Beitar Jerusalem': 'بيتار القدس', 'Horoya': 'حوريا', 'Ezulwini United': 'إزولويني يونايتد', 'Arbroath': 'أربروث', 'Chatham Town': 'تشاتام تاون', 'Hitchin Town': 'هيتشن تاون', 'Radcliffe': 'رادكليف', 'SV Wehen': 'فيهن فيسبادن', 'Arandina': 'أراندينا', 'Willem II': 'فيليم الثاني', 'Heart Of Midlothian': 'هارتس', 'Hearts': 'هارتس', 'Sarıyer': 'سارير', 'Çorum FK': 'تشوروم', 'Ivory Coast W': 'كوت ديفوار (سيدات)', 'England W': 'منتخب إنجلترا النسائي', 'FC København (W)': 'كوبنهاغن (سيدات)', 'Universidad de Chile': 'يونيفرسيداد دي تشيلي', 'Persepolis FC': 'برسيبوليس', 'Sepahan FC': 'سباهان', 'Gol Gohar': 'كل كهر', 'Chadormalu SC': 'تشادرملو', 'Charlton Athletic U21': 'تشارلتون أثلتيك تحت 21', 'Coleraine FC': 'كولرين', 'Al Gottah': 'القوطة', 'Point Fortin': 'بوينت فورتين', 'Entebbe UPPC': 'عنتيبي يو بي بي سي', 'Team': 'تيم إف سي', 'Caen': 'كاين', 'Canon': 'كانون ياوندي', 'Khalidiya': 'الخالدية', 'VfL Osnabrück': 'أوسنابروك', 'Plopeni': 'بلوبيني', 'Monaco U21': 'موناكو تحت 21', 'Santanyí': 'سانتاني', 'Burgos': 'بورغوس', 'União de Leiria': 'يونياو ليريا', 'Once Caldas': 'أونس كالداس', 'Almudévar': 'ألموديفار', 'Audace Cerignola': 'أوداتشي تشيرينيولا', 'H&W Welders': 'إتش آند دبليو ويلدرز', 'Imisli FK': 'إيميشلي', 'Flacăra Moreni': 'فلاكارا موريني', 'SC Paderborn 07': 'بادربورن', 'Avilés Stadium': 'أفيليس ستاديوم', "L'Hospitalet": 'لوسبيتاليت', "L'Entregu": 'لينتريغو', 'Calvo Sotelo': 'كالفو سوتيلو', 'Stade de Mbour': 'ستاد مبور', 'Reddis': 'ريديس', 'Velež': 'فيليز موستار', 'SD Logroñés': 'إس دي لوغرونيس', 'UD Ourense': 'يو دي أورينسي', 'Guadalajara W': 'غوادالاخارا (سيدات)', 'Alemannia Aachen': 'أليمانيا آخن', 'Tigres UANL': 'تيغريس أونال', 'Al Hilal Port Sudan': 'هلال الساحل', 'Al Merrikh El Girba': 'المريخ خشم القربة', 'Hakla SC': 'هاكلا', 'Eleven Wonders': 'إليفن ووندرز', 'Sefwi All Stars': 'سيفوي أول ستارز', 'Pusamania Borneo': 'بورنيو ساماريندا' };   // أسماء API-Football ← أسماء تيفو (اسم الخصم يكفي للمطابقة حين يختلف المزوّدان في اسم المضيف)
async function teamTr(env) { if (TR_MEM && Date.now() - TR_AT < 3e5) return TR_MEM; const [a, b] = await Promise.all([env.ARTICLES.get('tr:teams', 'json'), env.ARTICLES.get('idmap', 'json')]); TR_MEM = { ...(a || {}), ...TR_SEED }; for (const k in TR_MEM) if (/[ھہەۃیکگپچژ]/.test(TR_MEM[k])) TR_MEM[k] = faAr(TR_MEM[k]); ID_MEM = { ...ID_SEED, ...(b || {}) }; TR_AT = Date.now(); return TR_MEM; }   // الأسماء اليدوية (TR_SEED) تتقدّم على الترجمة الآلية
// ربط دائم: رقم الفريق عند تيفو ← رقمه عند API-Football (يُتعلّم من المطابقات المؤكدة، فتصبح المطابقة بالأرقام لا بالأسماء)
let ID_MEM = {};
// ربط يدوي مؤكد لأندية يتكرر اسمها في بحث API-Football فيفشل الربط الآلي (team-search): فالنسيا الإسباني = 532 (شعار media.api-sports.io/teams/532 في مباراة af1570483)
// أستون فيلا الإنجليزي (تيفو 10252) = 66 في API-Football: البحث يعيد ناديين باسم «Aston Villa» (الإنجليزي ونادي أنتيغوا) فتفشل ملفات لاعبيه بـ team-search (فحص 22 ديسمبر؛ 66 فريق جواو غوميز في مباراة af1557521)
const ID_SEED = { 10267: 532, 101745: 1577, 80591: 1040, 10252: 66 };  // الأهلي والزمالك: بحث API-Football بالاسم غامض (team-search) — الرقمان من مباريات الدوري المصري في نسخة afday
const GBX = { ENG: 'GB-ENG', SCO: 'GB-SCT', WAL: 'GB-WLS', NIR: 'GB-NIR' };
function ccN(x) { x = String(x || '').toUpperCase(); if (!x) return ''; if (x.startsWith('GB-')) return x; if (GBX[x]) return GBX[x]; return x.length === 2 ? x : (CC3[x] || ''); }
// اسم الدولة الإنجليزي عند API-Football (Albania, Czech-Republic...) ← رمزها، من ISO_CC ثم من أسماء الدول في Intl
let EN_CC = null;
function afCC(country) {
  const c = ccOf(country); if (c) return ccN(c); const k = String(country || '').toLowerCase().replace(/-/g, ' ').trim(); if (!k) return '';
  if (!EN_CC) { EN_CC = {}; try { const dn = new Intl.DisplayNames(['en'], { type: 'region' }), A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'; for (const a of A) for (const b of A) { const n = dn.of(a + b); if (n && n !== a + b && !OLD_CC.includes(a + b)) EN_CC[n.toLowerCase().replace(/-/g, ' ')] = a + b; } } catch (e) {} }
  return EN_CC[k] || EN_CC[k.replace(/ and /g, ' & ')] || AF_CC_ALIAS[k] || '';
}
// أسماء دول API-Football التي تختلف عن أسماء Intl الإنجليزية (Macedonia ← North Macedonia): بدونها ظهر «دوري الدرجة الأولى» بلا اسم الدولة
// رموز دول ملغاة يعيد لها Intl نفس الاسم الإنجليزي فكانت تغلب الرمز الحالي (Serbia ← YU، Russia ← SU، Vietnam ← VD) فلا تطابق رموز تيفو
const OLD_CC = ['AN', 'HV', 'DY', 'BU', 'ZR', 'CS', 'YU', 'DD', 'FX', 'UK', 'NH', 'RH', 'SU', 'TP', 'VD', 'YD'];
const AF_CC_ALIAS = { macedonia: 'MK', myanmar: 'MM', 'czech republic': 'CZ', bosnia: 'BA', 'ivory coast': 'CI', 'congo dr': 'CD', congo: 'CG', 'cape verde islands': 'CV', curacao: 'CW', 'hong kong': 'HK', macao: 'MO', 'chinese taipei': 'TW', 'saint kitts and nevis': 'KN', 'saint lucia': 'LC', 'saint vincent and the grenadines': 'VC' };
// نفس الدولة؟ (غير معروف عند أحد الطرفين = لا نستبعد)
function sameCC(m, c) { const a = ccN(m.competition && m.competition.country), b = afCC(c.competition && c.competition.country); return !a || !b || a === b || (a === 'GB' && b.startsWith('GB')) || (b === 'GB' && a.startsWith('GB')); }
function bothCC(m, c) { return !!(ccN(m.competition && m.competition.country) && afCC(c.competition && c.competition.country)); }
function simSk(x, y) { if (!x || !y) return 0; const [p, q] = x.length <= y.length ? [x, y] : [y, x]; return p.length >= 3 && q.startsWith(p) ? Math.max(0.9, lcsR(x, y)) : lcsR(x, y); }
function learnIds(idm, tfList, afList, tr) {
  const by = {}; for (const c of afList) if (c.home && c.home.id != null && c.away.id != null) (by[c.utcDate.slice(0, 16)] = by[c.utcDate.slice(0, 16)] || []).push(c);
  const sd = (m, s, c) => (tr && tr[c[s].name] && tr[c[s].name] === m[s].name) ? 1 : Math.max(simSk(skAr(m[s].name), skEn(c[s].name)), simSk(skEn(m[s].en), skEn(c[s].name)));
  let n = 0;
  for (const m of tfList) {
    if (m.home.tid == null || m.away.tid == null || (idm[m.home.tid] != null && idm[m.away.tid] != null)) continue;
    const cand = (by[(m.utcDate || '').slice(0, 16)] || []).filter(c => sameCC(m, c)); if (!cand.length) continue;
    const S = cand.map(c => [sd(m, 'home', c), sd(m, 'away', c)]);
    let k = -1; const mn = S.map(v => Math.min(v[0], v[1])), top = Math.max(...mn);
    if (top >= 0.8 && mn.filter(v => v >= 0.5).length === 1) k = mn.indexOf(top);
    else for (const i of [0, 1]) { const col = S.map(v => v[i]), t1 = Math.max(...col), j = col.indexOf(t1);
      // فريق مطابق تماماً وحيد في نفس الدولة ونفس الدقيقة (مثل أبردين ← فخصمه هارتس هو نفسه Heart Of Midlothian)
      if (t1 >= 0.95 && col.filter(v => v >= 0.5).length === 1 && bothCC(m, cand[j])) { k = j; break; } }
    if (k >= 0) { idm[m.home.tid] = cand[k].home.id; idm[m.away.tid] = cand[k].away.id; n++; }
  }
  return n;
}
const TR_TID = { 12560: ['Athletic Club', 'أتلتيك كلوب'], 17923: ['Vitesse', 'فيتيس'], 955: ['Asteras Tripolis', 'أستيراس تريبوليس'] };   // 955: الترجمة الآلية جعلته «نيستوس كريسوبوليس» (فحص 19 ديسمبر، مباراة af1593388 ضد باوك)
//   // أندية تحمل اسماً إنجليزياً مشتركاً مع نادٍ أشهر (رقم API-Football ← [الاسم، الترجمة]): الرقم 12560 هو أتلتيك كلوب ترينيداد (دوري ترينيداد) لا أتلتيك بلباو (رقمه 531 ويُترجم من القاموس) — لا تطبّق عليه قاعدة names-lint
// أرقام دوريات API-Football ثابتة: درجات مختلفة كانت تُعرض باسم واحد («دوري تركيا» للممتاز والدرجة الأولى)
const AF_LG_AR = { 203: 'الدوري التركي الممتاز', 204: 'دوري الدرجة الأولى التركي', 98: 'الدوري الياباني الممتاز', 99: 'دوري الدرجة الثانية الياباني', 100: 'دوري الدرجة الثالثة الياباني', 94: 'الدوري البرتغالي الممتاز', 286: 'الدوري الصربي الممتاز', 197: 'الدوري اليوناني الممتاز', 43: 'الدوري الوطني الإنجليزي', 435: 'دوري إسبانيا الدرجة الثالثة', 436: 'دوري إسبانيا الدرجة الثالثة', 67: 'دوري فرنسا الدرجة الرابعة', 68: 'دوري فرنسا الدرجة الرابعة', 69: 'دوري فرنسا الدرجة الرابعة', 457: 'دوري البرتغال الدرجة الرابعة', 458: 'دوري البرتغال الدرجة الرابعة', 459: 'دوري البرتغال الدرجة الرابعة', 460: 'دوري البرتغال الدرجة الرابعة' };
// Primera/Segunda/Tercera RFEF (الدرجات 3-5) و National 2 الفرنسي وبطولة البرتغال: أسماؤها الحرفية كانت تُترجم «الدرجة الأولى/الثانية» فتختلط بلاليغا والدرجة الثانية الحقيقية
for (let i = 875; i <= 879; i++) AF_LG_AR[i] = 'دوري إسبانيا الدرجة الرابعة';
for (let i = 439; i <= 456; i++) AF_LG_AR[i] = 'دوري إسبانيا الدرجة الخامسة';
// Super League 2 اليونانية (494) كانت تُعرَّب «دوري اليونان الممتاز» فتختلط بالدوري الممتاز الحقيقي (197)
AF_LG_AR[494] = 'دوري اليونان الدرجة الثانية';
// بطولات إنجليزية كانت تُعرَّب بأسماء مضللة (فحص 22 ديسمبر): Premier League 2 للشباب «دوري إنجلترا الممتاز الدرجة الأولى»، وPremier League Cup للشباب «كأس الرابطة إنجلترا»، وEFL Trophy والدوري الجنوبي «دوري إنجلترا»
Object.assign(AF_LG_AR, { 702: 'الدوري الإنجليزي الممتاز 2 تحت 21', 703: 'دوري التطوير الاحترافي الإنجليزي', 871: 'كأس الدوري الإنجليزي الممتاز للشباب', 46: 'كأس رابطة الدوري الإنجليزي (تروفي)', 931: 'الدوري الجنوبي الإنجليزي الممتاز', 60: 'الدوري الجنوبي الإنجليزي الممتاز' });
function afToAr(m, tr, tfList) {
  const x = JSON.parse(JSON.stringify(m)), comp = x.competition || {};
  const ac = arComp(null, comp.name, afCC(comp.country)), ckey = 'L:' + (comp.country || '') + ':' + comp.name;
  x.competition = { ...comp, name: AF_LG_AR[comp.id] || (/[\u0600-\u06FF]/.test(ac || '') ? ac : ((okAr(tr[ckey]) && tr[ckey]) || ac || comp.name)) };
  for (const s of ['home', 'away']) { const n = x[s].name, t = TR_TID[x[s].id], nn = String(n || '').normalize('NFKC').replace(/[\u200b-\u200f\ufeff]/g, '').replace(/\s+/g, ' ').trim().toLowerCase(); x[s] = { ...x[s], en: n, name: (t && t[1]) || (okAr(tr[n]) && tr[n]) || n }; }   // رقم الفريق عند API-Football ثابت وفريد: الترجمة بالرقم مباشرة
  return x;
}
function ccOf(country) { const c = String(country || '').toLowerCase(); return ISO_CC[c] || ''; }
const ISO_CC = { england: 'gb-eng', spain: 'es', italy: 'it', germany: 'de', france: 'fr', portugal: 'pt', netherlands: 'nl', 'saudi-arabia': 'sa', 'saudi arabia': 'sa', egypt: 'eg', morocco: 'ma', algeria: 'dz', tunisia: 'tn', jordan: 'jo', qatar: 'qa', uae: 'ae', 'united arab emirates': 'ae', kuwait: 'kw', iraq: 'iq', oman: 'om', bahrain: 'bh', turkey: 'tr', scotland: 'gb-sct', wales: 'gb-wls', 'northern-ireland': 'gb-nir', 'northern ireland': 'gb-nir', belgium: 'be', greece: 'gr', brazil: 'br', argentina: 'ar', usa: 'us', world: '' };
/* ---------- أرشيف الجداول القادمة ----------
   نحفظ جدول كل يوم باسمه في KV حتى لو تعطل مصدر يبقى الجدول متاحاً:
   - تيفو (بالأسماء العربية): اليوم و7 أيام قادمة — اليوم والغد كل ساعة، والباقي كل 6 ساعات  → tfday:<يوم>
   - API-Football: من بعد غد حتى 14 يوماً كل 6 ساعات (أمس/اليوم/غداً تتولاها afSync)      → afday:<يوم>
   طلب واحد على الأكثر من كل مصدر في كل دقيقة، ولا نكتب نسخة فارغة فوق نسخة سليمة */
async function snapSchedule(env) {
  if (!env.ARTICLES) return;
  const t = today(), now = Date.now(), meta = (await env.ARTICLES.get('snap:meta', 'json')) || { tf: {}, af: {} };
  const old = (at, ms) => !at || now - Date.parse(at) > ms, ttlFor = d => Math.max(86400, Math.round((Date.parse(d + 'T00:00:00Z') - now) / 1000) + 3 * 86400);
  let changed = false;
  for (let i = 0; i <= 7; i++) { const d = shift(t, i); if (!old(meta.tf[d], i <= 1 ? 36e5 : 216e5)) continue;
    const r = await fetchTifoDay(d).catch(() => null);
    if (r && r.matches) { if (r.matches.length) await env.ARTICLES.put('tfday:' + d, JSON.stringify({ at: new Date().toISOString(), matches: r.matches }), { expirationTtl: ttlFor(d) }); meta.tf[d] = new Date().toISOString(); changed = true; }
    break; }
  if (env.API_FOOTBALL_KEY && !(await caches.default.match(new Request('https://az-sports-cache/af-fail2')))) for (let i = 2; i <= 14; i++) { const d = shift(t, i); if (!old(meta.af[d], 216e5)) continue;
    const r = await fetchAF(d, env);
    if (r && r.matches) { if (r.matches.length) { await env.ARTICLES.put('afday:' + d, JSON.stringify({ at: new Date().toISOString(), matches: r.matches }), { expirationTtl: ttlFor(d) }); if (i <= 7) await trFill(env, r.matches, d).catch(() => null); } meta.af[d] = new Date().toISOString(); changed = true; }
    else if (r && r.error) await logErr(env, 'afsync:err', { at: new Date().toISOString(), d, err: String(r.error).slice(0, 300), from: 'snap' });
    break; }
  if (changed) { for (const k of ['tf', 'af']) for (const d of Object.keys(meta[k])) if (d < shift(t, -2)) delete meta[k][d]; await env.ARTICLES.put('snap:meta', JSON.stringify(meta)); }
}
async function afSync(env) {
  if (!env.ARTICLES || !env.API_FOOTBALL_KEY) return;
  // نسخة API-Football في KV دائماً (حتى مع عمل تيفو) ليقرأ منها الزوار وتكملة النتائج بدل الطلب المباشر:
  // أثناء التوقف: اليوم كل دقيقة، أمس وغداً كل 15 دقيقة — مع عمل تيفو: اليوم كل 5 دقائق، أمس وغداً كل 30 دقيقة
  const t = today(), days = [t, shift(t, -1), shift(t, 1)], t0 = Date.now();
  for (const d of days) {
    const k = await env.ARTICLES.get('afday:' + d, 'json');
    if (k && Date.now() - Date.parse(k.at) < (d === t ? 55e3 : 9e5)) continue;   // المصدر الأساسي: اليوم كل دقيقة، أمس وغداً كل 15 دقيقة (سواء عمل تيفو أم لا)
    // لا طلب جديد بعد 12 ثانية من بدء التشغيل (فحص 28 ديسمبر 11:20 مكة): ثلاثة أيام متتالية مع إعادات الرفض امتدت من تشغيل 08:08 UTC إلى الثانية 4 من تشغيل 08:09 فتزامن طلبان ورُفض طلب الغد rateLimit (afsync:err) — اليوم المؤجَّل يُجلب في الدقيقة التالية
    if (Date.now() - t0 > 12e3) break;
    const fk = new Request('https://az-sports-cache/af-fail2'); if (await caches.default.match(fk)) break;
    // تشخيص (فحص 28 ديسمبر 14:30 مكة): طلب اليوم يكتمل دائماً عند الثانية ~30 ويفشل أحياناً rateLimit — نحفظ مع النسخة بدء التشغيل وانتظار الطابور وعدد المحاولات ونعرضها في /api/afsync
    const dx = { t0: new Date(t0).toISOString() }, r = await fetchAF(d, env, dx); // طلب واحد فقط في كل دقيقة
    dx.ms = Date.now() - t0;
    if (r.error || !r.matches) { await logErr(env, 'afsync:err', { at: new Date().toISOString(), d, err: String(r.error || 'empty').slice(0, 300), dx }); await caches.default.put(fk, new Response(String(r.error || ''), { headers: { 'Cache-Control': 'public, max-age=' + afFailTtl(r.error || 'empty') } })); break; }
    await env.ARTICLES.put('afday:' + d, JSON.stringify({ at: new Date().toISOString(), dx, matches: r.matches }), { expirationTtl: 3 * 86400 });
    await trFill(env, r.matches, d);
  }
  // فحص توقف تيفو بعد طلب API-Football لا قبله (فحص 26 ديسمبر 17:45 مكة): كان طلب live.json يؤخر طلب الجدول اليومي إلى الثانية ~30 فيتزامن مع طلبات المباشر (15/45) والأرشيف (25) ويُرفض rateLimit
  const lv = await tifo('all/live.json').catch(() => null);
  const isDown = !lv || !lv.generated || Date.now() - Date.parse(lv.generated) > 18e5;
  const downK = await env.ARTICLES.get('tifo:down');
  if (!isDown) { if (downK) await env.ARTICLES.delete('tifo:down'); }
  else if (!downK || new Date().getUTCMinutes() % 30 === 0) await env.ARTICLES.put('tifo:down', downK || new Date().toISOString(), { expirationTtl: 3600 });   // تجديد كل 30 دقيقة (لا كل دقيقة): انتهاء المفتاح كل ساعة كان يعيد الزوار دقيقة كاملة إلى نسخة تيفو المتجمّدة
  // بعد الجلب: نكمل ترجمة الأسماء الناقصة من الأيام المحفوظة (دفعة واحدة في الدقيقة)
  const tr = (await env.ARTICLES.get('tr:teams', 'json')) || {};
  for (const d of days) { const k = await env.ARTICLES.get('afday:' + d, 'json'); if (k && k.matches.some(m => !okAr(tr[m.home.name]) || !okAr(tr[m.away.name]))) { await trFill(env, k.matches, d); return; } }
}
// ترجمة أسماء الفرق: أولاً من أسماء تيفو العربية المطابقة (نفس الموعد)، ثم Workers AI للباقي، وتُحفظ للأبد
async function trFill(env, list, d) {
  const tr = (await env.ARTICLES.get('tr:teams', 'json')) || {};
  const tf = await fetchTifoDay(d).catch(() => null);
  if (tf && tf.matches) { const by = {}; for (const m of tf.matches) (by[m.utcDate.slice(0, 16)] = by[m.utcDate.slice(0, 16)] || []).push(m);
    for (const m of list) { const c = by[m.utcDate.slice(0, 16)] || [];
      for (const s of ['home', 'away']) { if (okAr(tr[m[s].name])) continue; let best = null, bs = 0; for (const x of c) { const sc = Math.min(lcsR(skAr(x.home.name), skEn(m.home.name)), lcsR(skAr(x.away.name), skEn(m.away.name))); if (sc > bs) { bs = sc; best = x; } } if (best && bs >= 0.7) tr[m[s].name] = best[s].name; } } }   // الفريقان معاً: مطابقة طرف واحد بنفس الدقيقة جعلت Chatham Town «تشيلتنهام تاون» وHitchin Town «لوتون تاون»
  if (tf && tf.matches) { const idm = (await env.ARTICLES.get('idmap', 'json')) || {}; if (learnIds(idm, tf.matches, list, { ...tr, ...TR_SEED })) await env.ARTICLES.put('idmap', JSON.stringify(idm)); }
  const lg = list.filter(m => m.competition && m.competition.name && !/[\u0600-\u06FF]/.test(arComp(null, m.competition.name, ccOf(m.competition.country)) || '')).map(m => 'L:' + (m.competition.country || '') + ':' + m.competition.name);
  // أسماء تيفو التي وصلت بالإنجليزية فقط: نترجمها أيضاً (تُعرض بالعربية عبر tr[en])
  const tfLat = tf && tf.matches ? tf.matches.flatMap(m => ['home', 'away'].filter(s => /[A-Za-z\u00C0-\u024F]/.test(m[s].name || '')).map(s => m[s].en || m[s].name)) : [];
  const miss = [...new Set(list.flatMap(m => [m.home.name, m.away.name]).concat(tfLat, lg).filter(n => n && !okAr(tr[n])))].slice(0, 35);
  // سقف مستقل لترجمة الأسماء (لا يمس سقف الأخبار): 60 دفعة يومياً × 80 اسماً، وكل اسم يُترجم مرة واحدة للأبد
  const aiDay = 'trai:' + new Date().toISOString().slice(0, 10), aiUsed = +((await env.ARTICLES.get(aiDay)) || 0);
  if (miss.length && env.AI && aiUsed < 150) {
    await env.ARTICLES.put(aiDay, String(aiUsed + 1), { expirationTtl: 172800 });
    try {
      // Gemini أولاً (المفتاح المدفوع)، ثم Workers AI احتياطاً
      let raw = null;
      try { const g = await gemini(env, env.ARTICLES, JSON.stringify(miss), { sys: 'Translate football club/national team names to the standard Arabic names used by Arabic sports media (e.g. Manchester United → مانشستر يونايتد, Bayern München → بايرن ميونخ, Al Ahly → الأهلي). Keep U17/Women as تحت 17/للسيدات. Items starting with L:<country>:<competition> are competitions: translate to the Arabic competition name including the country, e.g. L:Ecuador:Copa Ecuador → كأس الإكوادور. Reply with a JSON object only: {"English name":"Arabic name"} using the exact input strings as keys.', json: true, temp: 0.1, cap: 300, capKey: 'tr:gem:' + new Date().toISOString().slice(0, 10) }); raw = g.text; }
      catch (ge) { const r = await env.AI.run(AI_MODELS[0], { messages: [{ role: 'system', content: 'Translate football club names to standard Arabic sports-media names. Reply JSON object only.' }, { role: 'user', content: JSON.stringify(miss) }], max_tokens: 4096, temperature: 0.1 }); raw = r.response != null ? r.response : (r.result != null ? r.result : ''); }
      const txt = typeof raw === 'string' ? raw : JSON.stringify(raw), j = typeof raw === 'object' && raw ? raw : JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1));
      let added = 0; for (const [k, v] of Object.entries(j)) if (miss.includes(k) && okAr(v.trim ? v.trim() : v) && v.length < 70) { tr[k] = namePolicy(faAr(v.trim())); added++; }
      await env.ARTICLES.put('tr:last', JSON.stringify({ at: new Date().toISOString(), asked: miss.length, added, sample: txt.slice(0, 200) }));
    } catch (e) { await env.ARTICLES.put('tr:last', JSON.stringify({ at: new Date().toISOString(), err: String(e.message || e).slice(0, 300) })); }
  }
  for (const k in tr) if (/[ھہەۃیکگپچژ]/.test(tr[k])) tr[k] = faAr(tr[k]);   // حروف فارسية/أردية في ترجمات قديمة (مثل «باشوندھارا»)
  await env.ARTICLES.put('tr:teams', JSON.stringify(tr));
}

// بيانات المباراة الأساسية من نسخ afday المحفوظة (اليوم وأمس وغداً وأول أمس) حين يرفض API-Football طلب التفاصيل — بلا أي طلب جديد له
async function afDayBasic(id, env) {
  if (!env.ARTICLES) return null;
  const t = today();
  for (const d of [t, shift(t, -1), shift(t, 1), shift(t, -2)]) {
    const k = await env.ARTICLES.get('afday:' + d, 'json'); const m = k && (k.matches || []).find(x => x.id === 'af' + id);
    if (!m) continue;
    const data = { id: m.id, utcDate: m.utcDate, status: m.status, minute: m.minute != null ? m.minute : null, referee: null, venue: { id: null, name: null, city: null },
      competition: { id: m.competition.id, name: m.competition.name, country: m.competition.country, emblem: m.competition.emblem, round: m.competition.round, season: null },
      home: { id: m.home.id, name: m.home.name, crest: m.home.crest }, away: { id: m.away.id, name: m.away.name, crest: m.away.crest },
      score: { home: m.score ? m.score.home : null, away: m.score ? m.score.away : null, ht: null }, events: [], lineups: [], stats: [], partial: true, fetchedAt: k.at };
    try {
      const a = afToAr({ competition: { id: data.competition.id, name: data.competition.name, country: data.competition.country }, home: { id: data.home.id, name: data.home.name }, away: { id: data.away.id, name: data.away.name } }, await teamTr(env));
      const isAr = v => /[\u0600-\u06FF]/.test(v || '') && !/[A-Za-z]/.test(v || '');
      if (isAr(a.competition.name)) data.competition.name_ar = a.competition.name;
      if (isAr(a.home.name)) data.home.name_ar = a.home.name;
      if (isAr(a.away.name)) data.away.name_ar = a.away.name;
    } catch (e) {}
    return data;
  }
  return null;
}
async function afGet(env, path) {
  // إعادة الرفض اللحظي تتم داخل afFetch وحدها (5 محاولات) — فحص 26 ديسمبر 17:55 مكة: الحلقة الخارجية هنا (حتى 3×5 طلبات) كانت تمدّ طلب المباشر (الثانية 45) إلى الدقيقة التالية فيتزامن مع طلب afSync ويُرفض rateLimit
  const r = await afFetch(AF_BASE + path, { headers: { 'x-apisports-key': env.API_FOOTBALL_KEY } }); if (!r.ok) throw new Error('API-Football ' + r.status);
  const d = await r.json(); const e = d.errors && Object.keys(d.errors).length ? JSON.stringify(d.errors) : '';
  if (e) throw new Error(e.slice(0, 120)); return d.response || [];
}
// ألقاب بأسماء علم لا تترجمها arComp (ظهرت بالإنجليزية في صفحة اللاعب)
// API-Football يدرج ألقاب كأس العالم للأندية (2005–2023) تحت اسم «FIFA Intercontinental Cup» الذي صار اسم بطولة أخرى منذ 2024
const trophyAr = (en, season) => { const k = String(en || '').trim(), y = parseInt(String(season || '').slice(0, 4)); return k === 'FIFA Intercontinental Cup' && y >= 2005 && y <= 2023 ? 'كأس العالم للأندية' : TROPHY_AR[k]; };
const TROPHY_AR = { 'FIFA World Cup': 'كأس العالم', 'Leagues Cup': 'كأس الدوريات', 'Trofeo Joan Gamper': 'كأس خوان غامبر', 'FIFA Intercontinental Cup': 'كأس القارات للأندية', 'FIFA Club World Cup': 'كأس العالم للأندية', 'Olympics Men': 'الألعاب الأولمبية', 'Olympics': 'الألعاب الأولمبية', 'Copa America': 'كوبا أمريكا', 'CONMEBOL UEFA Finalissima': 'الفيناليسيما', 'CONMEBOL/UEFA Finalissima': 'الفيناليسيما', 'CONMEBOL Copa America': 'كوبا أمريكا', 'Trophée des Champions': 'كأس الأبطال الفرنسية', 'Copa Catalunya': 'كأس كتالونيا' };
async function playerExtra(env, name, dob) {
  const last = name.normalize('NFKD').replace(/[̀-ͯ]/g, '').split(/\s+/).filter(w => w.length > 2).pop() || name;
  const prof = await afGet(env, '/players/profiles?search=' + encodeURIComponent(last));
  const pick = prof.find(x => dob && x.player && x.player.birth && x.player.birth.date === dob) || (prof.length === 1 ? prof[0] : null);
  if (!pick) return { found: false };
  const id = pick.player.id;
  // طلبات متتالية لا متزامنة (رفض API-Football اللحظي)، وفشل الألقاب أو الانتقالات يرمي خطأً فلا يُحفظ ردّ ناقص 7 أيام (ظهر ميسي بلا ألقاب ولا انتقالات)
  const tro = await afGet(env, '/trophies?player=' + id, 3), trf = await afGet(env, '/transfers?player=' + id, 3), sid = await afGet(env, '/sidelined?player=' + id, 3).catch(() => []);
  if (env.ARTICLES) { const fake = ((trf[0] || {}).transfers || []).map(t => ({ utcDate: '1970-01-01T00:00:00Z', home: { name: t.teams && t.teams.out && t.teams.out.name }, away: { name: t.teams && t.teams.in && t.teams.in.name } })).filter(m => m.home.name && m.away.name); if (fake.length) await trFill(env, fake, today()).catch(() => null); }
  const tr = env.ARTICLES ? (await env.ARTICLES.get('tr:teams', 'json')) || {} : {}, team = n => tr[n] || n;
  return { found: true, af: id,
    trophies: tro.filter(t => /winner/i.test(t.place || '')).map(t => ({ league: trophyAr(t.league, t.season) || arComp(null, t.league, ccOf(t.country)) || t.league, en: t.league, season: t.season })),
    transfers: ((trf[0] || {}).transfers || []).map(t => ({ date: t.date, type: t.type, from: team(t.teams && t.teams.out && t.teams.out.name), to: team(t.teams && t.teams.in && t.teams.in.name), fromLogo: t.teams && t.teams.out && t.teams.out.logo, toLogo: t.teams && t.teams.in && t.teams.in.logo })).slice(0, 25),
    sidelined: sid.map(x => ({ type: x.type, start: x.start, end: x.end })).sort((a, b) => String(b.start).localeCompare(String(a.start))).slice(0, 15) };
}

async function fetchAFLive(env) {
  let d; try { d = { response: await afGet(env, `/fixtures?live=all&timezone=${encodeURIComponent(TZ)}`, 3) }; } catch (e) { return { error: String(e.message || e).slice(0, 200) }; }
  return { fetchedAt: new Date().toISOString(), matches: (d.response || []).map(x => ({ id: 'af' + x.fixture.id, utcDate: new Date(x.fixture.timestamp * 1000).toISOString(), status: AF_STATUS[x.fixture.status?.short] || 'IN_PLAY',
    minute: x.fixture.status?.elapsed != null ? x.fixture.status.elapsed + (x.fixture.status.extra ? '+' + x.fixture.status.extra : '') : null,
    competition: { country: x.league.country }, home: { name: x.teams.home.name, id: x.teams.home.id }, away: { name: x.teams.away.name, id: x.teams.away.id }, score: { home: x.goals.home, away: x.goals.away } })) };
}
// المباشر: داخل المهمة المجدولة طلب واحد كل 20 ثانية على الأكثر، ويُحفظ في KV
let AFL_P = null, AFL_AT = 0;
function afLiveNow(env) {
  if (AFL_P && Date.now() - AFL_AT < 2e4) return AFL_P;
  AFL_AT = Date.now();
  // حد كتابات KV في الخطة المجانية 1000 يومياً: نكتب فقط عند تغيّر النتائج/الحالات، أو نبضة كل دقيقة لتحديث الدقيقة
  AFL_P = fetchAFLive(env).then(async r => {
    if (r && r.matches && env.ARTICLES) {
      r.fetchedAt = new Date().toISOString();
      const sig = JSON.stringify(r.matches.map(m => [m.id, m.status, m.score && m.score.home, m.score && m.score.away]));
      const prev = await env.ARTICLES.get('aflive', { type: 'json', cacheTtl: 30 }).catch(() => null);
      const psig = prev && prev.matches ? JSON.stringify(prev.matches.map(m => [m.id, m.status, m.score && m.score.home, m.score && m.score.away])) : null;
      if (sig !== psig || !prev || Date.now() - Date.parse(prev.fetchedAt) > 55e3) await env.ARTICLES.put('aflive', JSON.stringify(r), { expirationTtl: 3600 });
    }
    return r; });
  return AFL_P;
}
// الزوار يقرؤون نسخة KV فقط؛ وإن توقفت المهمة المجدولة (> 3 دقائق) طلب واحد في الدقيقة لكل مركز بيانات احتياطاً
async function afLiveRead(env, ctx) {
  if (env.ARTICLES) { const k = await env.ARTICLES.get('aflive', { type: 'json', cacheTtl: 30 }).catch(() => null); if (k && k.matches && Date.now() - Date.parse(k.fetchedAt) < 39e4) return k; }   // النبضة كل 5 دقائق
  if (await caches.default.match(new Request('https://az-sports-cache/af-fail2'))) return null;
  return cached('aflive', 'now', 60, () => fetchAFLive(env), ctx).catch(() => null);
}
function idOverlay(list, src) { const idx = new Map(src.map(m => [m.id, m])); let n = 0; for (const m of list) { const l = idx.get(m.id); if (!l) continue; m.status = l.status; m.minute = l.minute; m.score = l.score; n++; } return n; }

// مطابقة أسماء عربية (تيفو) مع أسماء لاتينية (API-Football / football-data) عبر «هيكل الحروف الساكنة» + نفس موعد الانطلاق
const AR_SK = { 'ب':'b','پ':'b','ت':'t','ط':'t','ث':'t','ج':'k','غ':'k','ق':'k','ك':'k','گ':'k','ح':'','خ':'h','د':'d','ض':'d','ذ':'d','ظ':'d','ر':'r','ز':'s','س':'s','ص':'s','ش':'s','ف':'f','ڤ':'f','ل':'l','م':'m','ن':'n' };
function skAr(n) { return String(n || '').replace(/(^|\s)ال/g, '$1').replace(/\([^)]*\)/g, '').split('').map(c => AR_SK[c] ?? '').join(''); }
function skEn(n) {
  let x = String(n || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\b(fc|cf|afc|sc|ac|sk|fk|club|cd|ud|sd|ca|cs|as|ss|sv|vfl|vfb|tsg|bk|if|al|el|de|the)\b/g, ' ');
  x = x.replace(/c(?=[eiy])/g, 's').replace(/ch/g, 'ts').replace(/sh/g, 's').replace(/th/g, 't').replace(/ph/g, 'f').replace(/ck/g, 'k').replace(/x/g, 'ks');
  return x.replace(/[^a-z]/g, '').replace(/[aeiouyhw]/g, '').replace(/v/g, 'f').replace(/p/g, 'b').replace(/[cqgj]/g, 'k').replace(/z/g, 's').replace(/(.)\1+/g, '$1');
}
function lcsR(a, b) {
  if (!a || !b) return 0; const d = Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) { let p = 0; for (let j = 1; j <= b.length; j++) { const tmp = d[j]; d[j] = a[i - 1] === b[j - 1] ? p + 1 : Math.max(d[j], d[j - 1]); p = tmp; } }
  return 2 * d[b.length] / (a.length + b.length);
}
function fuzzyOverlay(list, src, live, tr) {
  const by = {}; for (const m of src) (by[m.utcDate.slice(0, 16)] = by[m.utcDate.slice(0, 16)] || []).push(m);
  let n = 0;
  for (const m of list) {
    if (!live && m.status === 'FINISHED' && m.score && m.score.home != null) continue;
    const eq = (x, y) => x && y && String(x).toLowerCase() === String(y).toLowerCase();
    // درجة تطابق كل فريق: الترجمة المحفوظة أو الاسم الإنجليزي المطابق = 1، وإلا الأعلى بين (العربي↔الإنجليزي) و(الإنجليزي↔الإنجليزي)
    const sk = { home: [skAr(m.home.name), skEn(m.home.en)], away: [skAr(m.away.name), skEn(m.away.en)] };
    // اسم مختصر داخل الاسم الكامل (Mash'al ⊂ Mashal Muborak): تطابق قوي
    const sim = simSk;
    // رقم الفريق المحفوظ يحسم: نفس الرقم = 1، رقم مختلف = 0؛ وإلا بالأسماء
    const side = (s, c, cs = s) => { const cn = c[cs].name, a = m[s].tid, b = c[cs].id; if (a != null && b != null && ID_MEM[a] != null) return ID_MEM[a] == b ? 1 : 0; return (eq(m[s].en, cn) || (tr && tr[cn] && tr[cn] === m[s].name)) ? 1 : Math.max(sim(sk[s][0], skEn(cn)), sim(sk[s][1], skEn(cn))); };
    const pick = cand => { let best = null, bs = 0, second = 0; for (const c of cand) { const sc = (side('home', c) + side('away', c)) / 2; if (sc > bs) { second = bs; bs = sc; best = c; } else if (sc > second) second = sc; } return { best, bs, second }; };
    const exact = (by[(m.utcDate || '').slice(0, 16)] || []).filter(c => sameCC(m, c));   // مباريات دولة أخرى لا تُطابق
    let { best, bs, second } = pick(exact);
    // نفس الدقيقة وأحد الفريقين مطابق بقوة ولا ينافسه غيره (فريق تغيّر اسمه أو اسم منتخب مختلف الصيغة): نقبل المطابقة
    if ((!best || bs < 0.55 || bs - second < 0.12) && exact.length) for (const s of ['home', 'away']) {
      const sc = exact.map(c => side(s, c)), top = Math.max(...sc), i = sc.indexOf(top);
      if (top >= 0.85 && sc.filter(v => v >= 0.5).length === 1) { best = exact[i]; bs = 1; second = 0; break; }
    }
    // المزوّدان قد يختلفان في موعد الانطلاق ببضع دقائق: نبحث ضمن ±45 دقيقة بشرط تطابق أقوى للأسماء
    let swap = false;
    if (!best || bs < 0.55 || bs - second < 0.12) { const t0 = Date.parse(m.utcDate) || 0; const r = pick(src.filter(c => Math.abs(Date.parse(c.utcDate) - t0) <= 27e5 && sameCC(m, c)));
      if (r.best && r.bs >= 0.72 && r.bs - r.second >= 0.15) ({ best, bs, second } = r);
      else {
        // مزوّد قلب المضيف والضيف (وقد يختلف الموعد حتى ساعة وربع): نقبل فقط تطابقاً قوياً للفريقين بالترتيب المقلوب، ولا منافس قريب بأي ترتيب
        const near = src.filter(c => Math.abs(Date.parse(c.utcDate) - t0) <= 45e5 && sameCC(m, c));
        let sb = null, ss = 0, s2 = 0; for (const c of near) { const sw = Math.min(side('home', c, 'away'), side('away', c, 'home')), sc = (side('home', c, 'away') + side('away', c, 'home')) / 2, nr = (side('home', c) + side('away', c)) / 2;
          if (sw >= 0.6 && sc > ss) { s2 = Math.max(ss, s2); ss = sc; sb = c; } else s2 = Math.max(s2, sc); s2 = Math.max(s2, c === sb ? 0 : nr); }
        if (sb && ss >= 0.72 && ss - s2 >= 0.15) { best = sb; swap = true; } else continue;
      } }
    if (!best.score || best.score.home == null) { if (/^(POSTPONED|CANCELLED|SUSPENDED)$/.test(best.status) && m.status === 'SCHEDULED') { m.status = best.status; n++; } continue; }
    m.score = swap ? { home: best.score.away, away: best.score.home } : best.score; m.status = best.status; if (best.minute != null) m.minute = best.minute; n++;
  }
  return n;
}
function word(s) {
  const stop = new Set(['fc', 'cf', 'afc', 'ac', 'as', 'ss', 'ssc', 'sc', 'cd', 'ud', 'rc', 'club', 'de', 'real', 'athletic', 'sporting', 'olympique', '1', 'vfl', 'vfb', 'tsg', 'sv', 'rcd']);
  const w = (s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(x => x && !stop.has(x));
  return w.sort((a, b) => b.length - a.length)[0] || '';
}

/* ---------- أدوات ---------- */
function today() { return localDay(new Date().toISOString()); }
function localDay(iso) { return new Date(new Date(iso).getTime() + TZ_OFFSET_H * 3600e3).toISOString().slice(0, 10); }
function shift(d, days) { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + days); return x.toISOString().slice(0, 10); }
/* ---------- (ق) حسابات المستخدمين (بريد + كلمة مرور مشفّرة) ومزامنة المفضلة والتوقعات + إشعارات Web Push ---------- */
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const ub64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
async function pwHash(pw, salt) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
  return b64u(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: ub64u(salt), iterations: 60000 }, k, 256));
}
// حالة OAuth موقّعة: تعمل حتى لو ضاع الكوكي (فتح الدخول في تطبيق فيسبوك أو متصفح آخر على الجوال)
async function oaState(env) { const n = b64u(crypto.getRandomValues(new Uint8Array(12))), t = Date.now().toString(36); return n + '.' + t + '.' + await sha(n + '|' + t + '|' + (env.ADMIN_PASSWORD || env.GOOGLE_CLIENT_SECRET || '')); }
async function oaValid(env, st, ck) {
  if (!st) return false; if (ck && ck === st) return true;
  const [n, t, g] = String(st).split('.'); if (!n || !t || !g) return false;
  if (Date.now() - parseInt(t, 36) > 900000) return false;
  return g === await sha(n + '|' + t + '|' + (env.ADMIN_PASSWORD || env.GOOGLE_CLIENT_SECRET || ''));
}
async function sha(s) { return b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))).slice(0, 32); }
async function authUser(request, KV) {
  const t = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/, '');
  if (!/^[\w-]{20,}$/.test(t)) return null;
  const email = await KV.get('s:' + t); if (!email) return null;
  const u = JSON.parse((await KV.get('u:' + email)) || 'null');
  return u ? { u, email, token: t } : null;
}
async function vapidKeys(KV) {
  let v = JSON.parse((await KV.get('vapid')) || 'null');
  if (!v) {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    v = { priv: await crypto.subtle.exportKey('jwk', kp.privateKey), pub: b64u(await crypto.subtle.exportKey('raw', kp.publicKey)) };
    await KV.put('vapid', JSON.stringify(v));
  }
  return v;
}
async function sendPush(sub, v) {
  const aud = new URL(sub.endpoint).origin, now = Math.floor(Date.now() / 1000);
  const enc = o => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const unsigned = enc({ typ: 'JWT', alg: 'ES256' }) + '.' + enc({ aud, exp: now + 12 * 3600, sub: 'mailto:news@azsport.net' });
  const key = await crypto.subtle.importKey('jwk', v.priv, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(unsigned));
  const r = await fetch(sub.endpoint, { method: 'POST', headers: { Authorization: `vapid t=${unsigned}.${b64u(sig)}, k=${v.pub}`, TTL: '300', Urgency: 'high', 'Content-Length': '0' } });
  return r.status;
}
// إنهاء الدخول الاجتماعي: إنشاء الحساب أو ربطه، ثم رمز مؤقت لمرة واحدة يستبدله الموقع بجلسة
/* ---------- إحصاءات الزيارات (D1): صف لكل مشاهدة صفحة، بلا عنوان IP مخزّن — بصمة يومية مشفّرة فقط ---------- */
let statsReady = false;
async function statsSchema(env) {
  if (statsReady || !env.DB) return !!env.DB;
  await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS hits (id INTEGER PRIMARY KEY AUTOINCREMENT, day TEXT, at INTEGER, country TEXT, path TEXT, ref TEXT, device TEXT, vid TEXT, newv INTEGER)'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS hits_day ON hits(day)')
  ]);
  statsReady = true; return true;
}
const BOT_UA = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|lighthouse|headless|python|curl|wget|monitor|uptime/i;
async function statsHit(request, env) {
  if (!env.DB) return new Response(null, { status: 204 });
  const ua = request.headers.get('User-Agent') || '';
  if (BOT_UA.test(ua)) return new Response(null, { status: 204 });
  const b = await request.json().catch(() => ({}));
  const path = String(b.p || '/').split('#')[0].slice(0, 120);
  let ref = ''; try { const h = new URL(String(b.r || '')).hostname.replace(/^www\./, ''); if (h && !/azsport\.net$/.test(h)) ref = h.slice(0, 60); } catch (e) {}
  const day = uaeDay(), ip = request.headers.get('CF-Connecting-IP') || '';
  const vid = (await sha(day + '|' + ip + '|' + ua + '|' + (env.ADMIN_PASSWORD || 'az'))).slice(0, 16);
  const device = /iPad|Tablet/i.test(ua) ? 'tablet' : /Mobi|Android|iPhone/i.test(ua) ? 'mobile' : 'desktop';
  const country = (request.cf && request.cf.country) || 'XX';
  await statsSchema(env);
  await env.DB.prepare('INSERT INTO hits (day,at,country,path,ref,device,vid,newv) VALUES (?,?,?,?,?,?,?,?)').bind(day, Date.now(), country, path, ref, device, vid, b.n ? 1 : 0).run();
  return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': '*' } });
}
async function statsAdmin(env, b) {
  if (!env.DB) return json({ error: 'قاعدة البيانات غير مربوطة' }, 503);
  await statsSchema(env);
  const days = Math.min(90, Math.max(1, +b.days || 7)), now = Date.now();
  const from = uaeDay(now - (days - 1) * 86400e3), prevFrom = uaeDay(now - (2 * days - 1) * 86400e3);
  const q = (sql, ...a) => env.DB.prepare(sql).bind(...a).all().then(r => r.results);
  const [daily, countries, pages, refs, devices, tot, prev] = await Promise.all([
    q('SELECT day, COUNT(*) views, COUNT(DISTINCT vid) visitors FROM hits WHERE day>=? GROUP BY day ORDER BY day', from),
    q('SELECT country, COUNT(*) views, COUNT(DISTINCT vid) visitors FROM hits WHERE day>=? GROUP BY country ORDER BY visitors DESC LIMIT 25', from),
    q('SELECT path, COUNT(*) views FROM hits WHERE day>=? GROUP BY path ORDER BY views DESC LIMIT 15', from),
    q("SELECT CASE WHEN ref='' THEN 'مباشر' ELSE ref END ref, COUNT(*) views FROM hits WHERE day>=? GROUP BY 1 ORDER BY views DESC LIMIT 12", from),
    q('SELECT device, COUNT(DISTINCT vid) visitors FROM hits WHERE day>=? GROUP BY device', from),
    q('SELECT COUNT(*) views, COUNT(DISTINCT vid || day) visitors, SUM(newv) newv FROM hits WHERE day>=?', from),
    q('SELECT COUNT(*) views, COUNT(DISTINCT vid || day) visitors FROM hits WHERE day>=? AND day<?', prevFrom, from)
  ]);
  const live = await q('SELECT COUNT(DISTINCT vid) n FROM hits WHERE at>?', now - 5 * 60e3);
  // تنظيف: نحتفظ بآخر 400 يوم فقط
  if (Math.random() < 0.05) await env.DB.prepare('DELETE FROM hits WHERE day<?').bind(uaeDay(now - 400 * 86400e3)).run();
  return json({ days, from, total: tot[0], prev: prev[0], live: live[0].n, daily, countries, pages, refs, devices });
}
async function socialDone(KV, home, email, g, cookie, path) {
  let u = JSON.parse((await KV.get('u:' + email)) || 'null');
  if (!u) { const salt = b64u(crypto.getRandomValues(new Uint8Array(16))); u = { name: String(g.name || email.split('@')[0]).slice(0, 40), salt, hash: b64u(crypto.getRandomValues(new Uint8Array(32))), favs: [], preds: {}, at: new Date().toISOString(), via: g.provider }; }
  u[g.provider] = String(g.sub || ''); if (g.photo && !u.photo) u.gphoto = String(g.photo).slice(0, 400);
  await KV.put('u:' + email, JSON.stringify(u));
  const token = b64u(crypto.getRandomValues(new Uint8Array(24))), code = b64u(crypto.getRandomValues(new Uint8Array(18)));
  await KV.put('s:' + token, email, { expirationTtl: 7776000 });
  await KV.put('gc:' + code, token, { expirationTtl: 120 });
  return new Response(null, { status: 302, headers: { Location: home + '#glogin=' + code, 'Set-Cookie': `${cookie}=; Path=${path}; Max-Age=0; HttpOnly; Secure; SameSite=Lax`, 'Cache-Control': 'no-store' } });
}
async function accounts(request, url, env, ctx) {
  const KV = env.ARTICLES, p = url.pathname, body = request.method === 'POST' ? await request.json().catch(() => ({})) : {};
  const clean = x => String(x || '').trim().toLowerCase().slice(0, 120);
  if (p === '/auth/register' && request.method === 'POST') {
    const email = clean(body.email), pw = String(body.password || ''), name = String(body.name || '').trim().slice(0, 40);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'البريد الإلكتروني غير صحيح' }, 400);
    if (pw.length < 6) return json({ error: 'كلمة المرور 6 أحرف على الأقل' }, 400);
    if (await KV.get('u:' + email)) return json({ error: 'هذا البريد مسجّل مسبقاً، سجّل الدخول' }, 409);
    const salt = b64u(crypto.getRandomValues(new Uint8Array(16)));
    const u = { name: name || email.split('@')[0], salt, hash: await pwHash(pw, salt), favs: Array.isArray(body.favs) ? body.favs.slice(0, 20) : [], preds: body.preds && typeof body.preds === 'object' ? body.preds : {}, at: new Date().toISOString() };
    await KV.put('u:' + email, JSON.stringify(u));
    const token = b64u(crypto.getRandomValues(new Uint8Array(24)));
    await KV.put('s:' + token, email, { expirationTtl: 7776000 });
    return json({ token, name: u.name, email, favs: u.favs, preds: u.preds });
  }
  if (p === '/auth/login' && request.method === 'POST') {
    const email = clean(body.email), u = JSON.parse((await KV.get('u:' + email)) || 'null');
    if (!u || (await pwHash(String(body.password || ''), u.salt)) !== u.hash) return json({ error: 'البريد أو كلمة المرور غير صحيحة' }, 401);
    const token = b64u(crypto.getRandomValues(new Uint8Array(24)));
    await KV.put('s:' + token, email, { expirationTtl: 7776000 });
    return json({ token, name: u.name, email, favs: u.favs || [], preds: u.preds || {} });
  }
  // الدخول بحساب جوجل (OAuth). المعرّف والسر في إعدادات Cloudflare فقط: GOOGLE_CLIENT_ID و GOOGLE_CLIENT_SECRET
  if (p === '/auth/google' || p === '/auth/google/callback') {
    const home = url.origin + '/', back = m => Response.redirect(home + '#glogin-error=' + encodeURIComponent(m), 302);
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return back('الدخول بجوجل غير مفعّل بعد');
    const redirect = url.origin + '/auth/google/callback';
    if (p === '/auth/google') {
      const st = await oaState(env);
      const q = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: redirect, response_type: 'code', scope: 'openid email profile', state: st, prompt: 'select_account' });
      return new Response(null, { status: 302, headers: { Location: 'https://accounts.google.com/o/oauth2/v2/auth?' + q, 'Set-Cookie': `az_gs=${st}; Path=/auth/google; Max-Age=600; HttpOnly; Secure; SameSite=Lax`, 'Cache-Control': 'no-store' } });
    }
    const ck = ((request.headers.get('Cookie') || '').match(/(?:^|;\s*)az_gs=([\w.-]+)/) || [])[1];
    if (!(await oaValid(env, url.searchParams.get('state'), ck))) return back('انتهت صلاحية المحاولة، حاول مرة أخرى');
    if (!url.searchParams.get('code')) return back('لم يكتمل الدخول بجوجل');
    // الجوال قد يفتح رابط العودة مرتين (تطبيق جوجل + المتصفح): الرمز يُستخدم مرة واحدة، فنعيد النتيجة نفسها للطلب الثاني
    const ckey = 'oc:' + await sha(url.searchParams.get('code')), prev = await KV.get(ckey);
    if (prev) return Response.redirect(prev, 302);
    const tr = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code: url.searchParams.get('code'), client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: redirect, grant_type: 'authorization_code' }) }).then(r => r.json()).catch(() => ({}));
    let g = null; try { g = JSON.parse(new TextDecoder().decode(ub64u(String(tr.id_token || '').split('.')[1] || ''))); } catch (e) {}
    // الرمز وصل مباشرة من خادم جوجل عبر اتصال مشفّر؛ نتحقق من الجهة والمُصدر وتأكيد البريد
    if (!g || g.aud !== env.GOOGLE_CLIENT_ID || !/^(https:\/\/)?accounts\.google\.com$/.test(g.iss) || !g.email || g.email_verified === false || g.exp * 1000 < Date.now()) {
      await KV.put('auth:last', JSON.stringify({ at: new Date().toISOString(), p: 'google', err: tr.error || (g ? 'claims' : 'no_id_token'), d: String(tr.error_description || '').slice(0, 120) }), { expirationTtl: 86400 }).catch(() => {});
      return back('تعذّر التحقق من حساب جوجل');
    }
    const done = await socialDone(KV, home, clean(g.email), { name: g.name, photo: g.picture, provider: 'google', sub: g.sub }, 'az_gs', '/auth/google');
    const loc = done.headers.get('Location'); if (loc) await KV.put(ckey, loc, { expirationTtl: 120 }).catch(() => {});
    return done;
  }
  // الدخول بحساب فيسبوك (OAuth). المعرّف والسر في إعدادات Cloudflare فقط: FACEBOOK_APP_ID و FACEBOOK_APP_SECRET
  if (p === '/auth/facebook' || p === '/auth/facebook/callback') {
    const home = url.origin + '/', back = m => Response.redirect(home + '#glogin-error=' + encodeURIComponent(m), 302);
    if (!env.FACEBOOK_APP_ID || !env.FACEBOOK_APP_SECRET) return back('الدخول بفيسبوك غير مفعّل بعد');
    const redirect = url.origin + '/auth/facebook/callback', V = 'https://graph.facebook.com/v21.0';
    if (p === '/auth/facebook') {
      const st = await oaState(env);
      const q = new URLSearchParams({ client_id: env.FACEBOOK_APP_ID, redirect_uri: redirect, response_type: 'code', scope: 'public_profile,email', state: st });
      return new Response(null, { status: 302, headers: { Location: 'https://www.facebook.com/v21.0/dialog/oauth?' + q, 'Set-Cookie': `az_fs=${st}; Path=/auth/facebook; Max-Age=600; HttpOnly; Secure; SameSite=Lax`, 'Cache-Control': 'no-store' } });
    }
    const ck = ((request.headers.get('Cookie') || '').match(/(?:^|;\s*)az_fs=([\w.-]+)/) || [])[1];
    if (!(await oaValid(env, url.searchParams.get('state'), ck))) return back('انتهت صلاحية المحاولة، حاول مرة أخرى');
    if (!url.searchParams.get('code')) return back('لم يكتمل الدخول بفيسبوك');
    const fkey = 'oc:' + await sha(url.searchParams.get('code')), fprev = await KV.get(fkey);
    if (fprev) return Response.redirect(fprev, 302);
    const tk = await fetch(V + '/oauth/access_token?' + new URLSearchParams({ client_id: env.FACEBOOK_APP_ID, client_secret: env.FACEBOOK_APP_SECRET, redirect_uri: redirect, code: url.searchParams.get('code') })).then(r => r.json()).catch(() => ({}));
    if (!tk.access_token) return back('تعذّر التحقق من حساب فيسبوك');
    // نتأكد أن الرمز صادر لتطبيقنا نفسه قبل قراءة الملف
    const dbg = await fetch(V + '/debug_token?' + new URLSearchParams({ input_token: tk.access_token, access_token: env.FACEBOOK_APP_ID + '|' + env.FACEBOOK_APP_SECRET })).then(r => r.json()).catch(() => ({}));
    if (!dbg.data || !dbg.data.is_valid || String(dbg.data.app_id) !== String(env.FACEBOOK_APP_ID)) return back('تعذّر التحقق من حساب فيسبوك');
    const me = await fetch(V + '/me?' + new URLSearchParams({ fields: 'id,name,email,picture.type(large)', access_token: tk.access_token })).then(r => r.json()).catch(() => ({}));
    if (!me.id) return back('تعذّر قراءة حساب فيسبوك');
    // بعض حسابات فيسبوك مسجلة برقم هاتف بلا بريد: نربطها بمعرّف فيسبوك
    const email = me.email ? clean(me.email) : 'fb-' + String(me.id).replace(/\D/g, '') + '@facebook.azsport';
    const fdone = await socialDone(KV, home, email, { name: me.name, photo: me.picture && me.picture.data && me.picture.data.url, provider: 'facebook', sub: me.id }, 'az_fs', '/auth/facebook');
    const floc = fdone.headers.get('Location'); if (floc) await KV.put(fkey, floc, { expirationTtl: 120 }).catch(() => {});
    return fdone;
  }
  // طلب حذف بيانات مستخدم فيسبوك (مطلوب من فيسبوك): نوضح طريقة الحذف ونستقبل الطلب
  if (p === '/auth/facebook/delete' && request.method === 'POST') {
    const code = b64u(crypto.getRandomValues(new Uint8Array(9)));
    return json({ url: url.origin + '/privacy#delete', confirmation_code: code });
  }
  if (p === '/auth/google/claim' && request.method === 'POST') {
    const c = String(body.code || ''); if (!/^[\w-]{16,40}$/.test(c)) return json({ error: 'رمز غير صالح' }, 400);
    const token = await KV.get('gc:' + c); if (!token) return json({ error: 'انتهت صلاحية الدخول، حاول مرة أخرى' }, 410);
    await KV.delete('gc:' + c);
    const email = await KV.get('s:' + token), u = email && JSON.parse((await KV.get('u:' + email)) || 'null');
    if (!u) return json({ error: 'تعذّر الدخول' }, 401);
    return json({ token, name: u.name, email, favs: u.favs || [], preds: u.preds || {}, onboarded: !!u.onboarded });
  }
  if (p === '/auth/google/status') return json({ enabled: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET), facebook: Boolean(env.FACEBOOK_APP_ID && env.FACEBOOK_APP_SECRET), last: url.searchParams.has('diag') ? JSON.parse((await KV.get('auth:last')) || 'null') : undefined }, 200, url.searchParams.has('diag') ? 0 : 300);
  if (p === '/auth/logout' && request.method === 'POST') {
    const a = await authUser(request, KV); if (a) await KV.delete('s:' + a.token);
    return json({ ok: true });
  }
  if (p === '/me' && request.method === 'GET') {
    const a = await authUser(request, KV); if (!a) return json({ error: 'سجّل الدخول' }, 401);
    return json({ name: a.u.name, email: a.email, favs: a.u.favs || [], preds: a.u.preds || {}, photo: a.u.photo || null, club: a.u.club || null, leagues: a.u.leagues || [], onboarded: !!a.u.onboarded });
  }
  if (p === '/me/sync' && request.method === 'POST') {
    const a = await authUser(request, KV); if (!a) return json({ error: 'سجّل الدخول' }, 401);
    if (Array.isArray(body.favs)) a.u.favs = body.favs.slice(0, 20).map(t => ({ id: +t.id, name: String(t.name || '').slice(0, 60), ar: String(t.ar || '').slice(0, 60), logo: String(t.logo || '').slice(0, 200) })).filter(t => t.id);
    if (body.preds && typeof body.preds === 'object') { const k = Object.keys(body.preds).slice(-300); a.u.preds = {}; k.forEach(x => { a.u.preds[x] = body.preds[x]; }); }
    // الملف الشخصي: الاسم، الصورة (صغيرة)، الفريق الذي يشجّعه، الدوريات المتابَعة
    if (typeof body.name === 'string' && body.name.trim()) a.u.name = body.name.trim().slice(0, 40);
    if (typeof body.photo === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(body.photo) && body.photo.length < 60000) a.u.photo = body.photo;
    if (body.photo === null) delete a.u.photo;
    if (body.club && +body.club.id) a.u.club = { id: +body.club.id, name: String(body.club.name || '').slice(0, 60), ar: String(body.club.ar || '').slice(0, 60) };
    if (body.club === null) delete a.u.club;
    if (Array.isArray(body.leagues)) a.u.leagues = body.leagues.map(Number).filter(Boolean).slice(0, 30);
    if (body.onboarded) a.u.onboarded = true;
    await KV.put('u:' + a.email, JSON.stringify(a.u));
    return json({ ok: true });
  }
  if (p === '/push/key') return json({ key: (await vapidKeys(KV)).pub }, 200, 3600);
  if (p === '/push/recent') return json({ events: JSON.parse((await KV.get('precent')) || '[]') }, 200, 0);
  if (p === '/push/sub' && request.method === 'POST') {
    const sub = body.subscription, teams = (Array.isArray(body.teams) ? body.teams : []).map(Number).filter(Boolean).slice(0, 20);
    if (!sub || !/^https:\/\//.test(sub.endpoint || '')) return json({ error: 'اشتراك غير صالح' }, 400);
    const sid = await sha(sub.endpoint), old = JSON.parse((await KV.get('psub:' + sid)) || '[]');
    const lite = { endpoint: sub.endpoint };
    const add = teams.filter(t => !old.includes(t)), rem = old.filter(t => !teams.includes(t));
    for (const t of add) { const L = JSON.parse((await KV.get('ps:t:' + t)) || '[]').filter(x => x.endpoint !== sub.endpoint); L.push(lite); await KV.put('ps:t:' + t, JSON.stringify(L.slice(-2000))); }
    for (const t of rem) { const L = JSON.parse((await KV.get('ps:t:' + t)) || '[]').filter(x => x.endpoint !== sub.endpoint); await KV.put('ps:t:' + t, JSON.stringify(L)); }
    if (add.length || rem.length) await KV.put('psub:' + sid, JSON.stringify(teams));
    if (add.length) { const all = new Set(JSON.parse((await KV.get('ps:all')) || '[]')); const n = all.size; add.forEach(t => all.add(t)); if (all.size !== n) await KV.put('ps:all', JSON.stringify([...all])); }
    return json({ ok: true, teams: teams.length });
  }
  return json({ error: 'غير موجود' }, 404);
}
// كل دقيقة: نقارن نتائج المباريات الحية بآخر لقطة (في ذاكرة Cloudflare المؤقتة، بلا كتابات KV) ونرسل إشعاراً لمتابعي الفريقين عند كل هدف
async function goalWatch(env, ctx) {
  const KV = env.ARTICLES; if (!KV) return;
  const followed = new Set(JSON.parse((await KV.get('ps:all')) || '[]')); if (!followed.size) return;   // لا مشتركين = لا عمل
  let lv = await tifo('all/live.json').catch(() => null);
  if (env.API_FOOTBALL_KEY && (!lv || !lv.generated || Date.now() - Date.parse(lv.generated) > 9e5)) {
    // تيفو متوقف: نأخذ المباشر من API-Football ونربطه بمباريات تيفو (أرقام الفرق المتابَعة) بالمطابقة الذكية
    const a = await new Promise(z => setTimeout(z, 15e3)).then(() => afLiveNow(env)).catch(() => null), td = await fetchTifoDay(today()).catch(() => null);
    if (a && a.matches && td && td.matches) {
      const L = JSON.parse(JSON.stringify(td.matches)); fuzzyOverlay(L, a.matches, true);
      lv = { matches: L.filter(m => m.status === 'IN_PLAY' || m.status === 'PAUSED').map(m => ({ id: m.id.replace(/^tf/, ''), home: [m.home.tid, m.home.name, m.score.home], away: [m.away.tid, m.away.name, m.score.away] })) };
    }
  }
  if (!lv || !lv.matches) return;
  const mine = lv.matches.filter(m => m.home && m.home[2] != null && (followed.has(+m.home[0]) || followed.has(+m.away[0])));
  const prev = JSON.parse((await KV.get('gsnap')) || '{}'), snap = {}, events = [];
  for (const m of mine) {
    const sc = m.home[2] + '-' + (m.away[2] ?? 0); snap[m.id] = sc;
    const tot = s => String(s).split('-').reduce((a, b) => a + +b, 0);
    if (prev[m.id] != null && prev[m.id] !== sc && tot(sc) > tot(prev[m.id]))
      events.push({ id: m.id, teams: [+m.home[0], +m.away[0]], text: `هدف! ${m.home[1]} ${m.home[2]} - ${m.away[2] ?? 0} ${m.away[1]}`, url: '/match?id=tf' + m.id, at: Date.now() });
  }
  if (JSON.stringify(snap) !== JSON.stringify(prev)) await KV.put('gsnap', JSON.stringify(snap), { expirationTtl: 86400 });   // كتابة فقط عند التغيير
  if (!events.length) return;
  const rec = JSON.parse((await KV.get('precent')) || '[]');
  await KV.put('precent', JSON.stringify(events.concat(rec).slice(0, 30)), { expirationTtl: 172800 });
  const v = await vapidKeys(KV), sent = new Set();
  for (const ev of events) for (const t of ev.teams) {
    const L = JSON.parse((await KV.get('ps:t:' + t)) || '[]');
    for (const sub of L) { if (sent.has(sub.endpoint)) continue; sent.add(sub.endpoint); await sendPush(sub, v).catch(() => 0); }
  }
}

/* ---------- (ن) تجهيز الصفحات من الخادم ---------- */
const hx = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// (س) تهيئة محركات البحث (المرحلة 1، طلب محمد 7 ديسمبر): صفحة لكل نادٍ وبطولة بعنوان ووصف ونص حقيقي يقرؤه جوجل مباشرة
async function seoNames(env, ctx) {
  const nm = await cached('nm', 'all', 86400, fetchNames, ctx).catch(() => null);
  if (nm && nm.teams && Object.keys(nm.teams).length > 50) {
    if (env.ARTICLES && !(await env.ARTICLES.get('seo:nm:fresh'))) { ctx.waitUntil(env.ARTICLES.put('seo:nm', JSON.stringify(nm.teams)).then(() => env.ARTICLES.put('seo:nm:fresh', '1', { expirationTtl: 86400 })).catch(() => null)); }
    return nm.teams;
  }
  return (env.ARTICLES && await env.ARTICLES.get('seo:nm', 'json').catch(() => null)) || {};   // تيفو متوقف: آخر نسخة محفوظة
}
async function seoComps(env, ctx) {
  const M = await classMaps().catch(() => null);
  if (M && M.comp && M.comp.length) { if (env.ARTICLES && !(await env.ARTICLES.get('seo:cm:fresh'))) ctx.waitUntil(env.ARTICLES.put('seo:cm', JSON.stringify({ comp: M.comp, team: M.team })).then(() => env.ARTICLES.put('seo:cm:fresh', '1', { expirationTtl: 86400 })).catch(() => null)); return M; }
  return (env.ARTICLES && await env.ARTICLES.get('seo:cm', 'json').catch(() => null)) || { comp: [], team: {} };
}
function seoDay(iso) { return new Date(iso).toLocaleDateString('ar', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Riyadh' }); }
async function seoNews(env, pred, n) {
  const idx = env.ARTICLES ? JSON.parse((await env.ARTICLES.get('index')) || '[]') : [];
  return idx.filter(a => !RETRACTED.includes(a.id) && pred(a)).slice(0, n || 6);
}
function seoNewsHtml(L, h) {
  return L.length ? '<section class="box"><h2>' + hx(h) + '</h2><ul>' + L.map(a => '<li><a href="/news?az=' + encodeURIComponent(a.id) + '">' + hx(a.title) + '</a></li>').join('') + '</ul></section>' : '';
}
async function seoTeam(env, ctx, id) {
  const T = await seoNames(env, ctx), nmT = T[id];
  const t = await cached('tt', id, 21600, () => fetchTifoTeam(id), ctx).catch(() => null);
  const ar = (t && !t.error && t.name_ar) || (nmT && nmT[1]); if (!ar) return null;
  const en = (t && !t.error && t.name) || (nmT && nmT[0]) || '';
  const M = await seoComps(env, ctx), lc = (t && !t.error && t.primary_comp) || (M.team || {})[id], lname = ((M.comp || []).find(c => c[0] == lc) || [])[1] || '';
  const tn = x => (x && (x.name_ar || (T[x.id] || [])[1] || x.name)) || '';
  const past = (t && !t.error && t.past) || [], next = (t && !t.error && t.next) || [];
  const res = past.filter(m => m.score && m.score.home != null).slice(0, 5), nx = next[0];
  const st = lc ? await cached('ts', String(lc), 1800, () => fetchTifoStandings(lc), ctx).catch(() => null) : null;
  const row = st && st.groups && st.groups.flatMap(g => g.rows || []).find(r => r.team && r.team.id == id);
  const news = await seoNews(env, a => (a.tags || []).some(x => x.kind === 'team' && String(x.id) === String(id)), 8);
  const last = res[0];
  const desc = `أخبار ${ar} اليوم، نتائج مباريات ${ar} ومواعيد مبارياته القادمة${lname ? '، وترتيبه في ' + lname : ''}، واللاعبون والإحصائيات` + (row ? ` — المركز ${row.rank} برصيد ${nPts(row.pts)}` : '') + (last ? `. آخر نتيجة: ${tn(last.home)} ${last.score.home}-${last.score.away} ${tn(last.away)}` : '') + '.';
  let body = '<section class="box"><h2>' + hx(ar) + ': الأخبار والنتائج والمباريات</h2><p>' + hx(`ملف ${ar}${en ? ' (' + en + ')' : ''} على AZ SPORT: آخر الأخبار، النتائج، مواعيد المباريات القادمة${lname ? '، والترتيب في ' + lname : ''}، وتشكيلة اللاعبين وأرقامهم.`) + '</p>' +
    (row ? '<p>' + hx(`يحتل ${ar} المركز ${row.rank}${lname ? ' في ' + lname : ''} برصيد ${nPts(row.pts)} من ${nGames(row.p)} (فاز ${row.w} وتعادل ${row.d} وخسر ${row.l}).`) + '</p>' : '') + '</section>';
  if (res.length) body += '<section class="box"><h2>نتائج مباريات ' + hx(ar) + ' الأخيرة</h2><ul>' + res.map(m => '<li>' + hx(`${tn(m.home)} ${m.score.home}-${m.score.away} ${tn(m.away)} — ${seoDay(m.kickoff)}`) + (m.id ? ' · <a href="/match?id=tf' + m.id + '">تفاصيل المباراة</a>' : '') + '</li>').join('') + '</ul></section>';
  if (next.length) body += '<section class="box"><h2>مباريات ' + hx(ar) + ' القادمة</h2><ul>' + next.slice(0, 5).map(m => '<li>' + hx(`${tn(m.home)} ضد ${tn(m.away)} — ${seoDay(m.kickoff)}`) + '</li>').join('') + '</ul></section>';
  body += seoNewsHtml(news, 'آخر أخبار ' + ar);
  if (lc && lname) body += '<p><a href="/competition?tifo=' + lc + '">' + hx(lname + ': الترتيب والنتائج والهدافون') + '</a></p>';
  const ld = { '@context': 'https://schema.org', '@type': 'SportsTeam', name: ar, alternateName: en || undefined, sport: 'كرة القدم', url: 'https://azsport.net/team?tid=' + id, logo: (t && t.logo) || (nmT && nmT[2]) || undefined, memberOf: lname ? { '@type': 'SportsOrganization', name: lname } : undefined };
  return { meta: { title: `${ar}: أخبار ${ar} اليوم ونتائج المباريات والترتيب — AZ SPORT`, desc, image: (t && t.logo) || (nmT && nmT[2]) || null }, body, ld };
}
async function seoComp(env, ctx, id) {
  const M = await seoComps(env, ctx), c = (M.comp || []).find(x => x[0] == id); if (!c) return null;
  const name = c[1], T = await seoNames(env, ctx);
  const st = await cached('ts', String(id), 1800, () => fetchTifoStandings(id), ctx).catch(() => null);
  const rows = st && !st.error && st.groups && st.groups[0] ? st.groups[0].rows || [] : [];
  const tn = x => (x && (x.name_ar || (T[x.id] || [])[1] || x.name)) || '';
  const fx = await fxCached(id, ctx).catch(() => null);
  const all = (fx && fx.matches) || [], now = Date.now();
  const done = all.filter(m => m.status === 'finished' && m.score && Date.parse(m.kickoff_utc) < now).sort((a, b) => Date.parse(b.kickoff_utc) - Date.parse(a.kickoff_utc)).slice(0, 8);
  const up = all.filter(m => m.status === 'scheduled' && Date.parse(m.kickoff_utc) > now).sort((a, b) => Date.parse(a.kickoff_utc) - Date.parse(b.kickoff_utc)).slice(0, 8);
  const news = await seoNews(env, a => (a.tags || []).some(x => x.kind === 'comp' && x.id == id), 8);
  const desc = `نتائج ${name} اليوم، ترتيب ${name}، الهدافون، مواعيد مباريات ${name} القادمة وآخر الأخبار` + (rows[0] ? ` — المتصدر ${tn(rows[0].team)} برصيد ${nPts(rows[0].pts)}` : '') + '.';
  let body = '<section class="box"><h2>' + hx(name) + ': النتائج والترتيب والمباريات</h2><p>' + hx(`كل ما يخص ${name} على AZ SPORT: نتائج المباريات لحظة بلحظة، جدول الترتيب، قائمة الهدافين، مواعيد المباريات القادمة، وآخر الأخبار.`) + '</p></section>';
  if (rows.length) body += '<section class="box"><h2>ترتيب ' + hx(name) + '</h2><ol>' + rows.slice(0, 20).map(r => '<li><a href="/team?tid=' + r.team.id + '">' + hx(tn(r.team)) + '</a> — ' + hx(`${nPts(r.pts)} من ${nGames(r.p)}`) + '</li>').join('') + '</ol></section>';
  if (done.length) body += '<section class="box"><h2>آخر نتائج ' + hx(name) + '</h2><ul>' + done.map(m => '<li>' + hx(`${tn(m.home)} ${m.score.home}-${m.score.away} ${tn(m.away)} — ${seoDay(m.kickoff_utc)}`) + '</li>').join('') + '</ul></section>';
  if (up.length) body += '<section class="box"><h2>مباريات ' + hx(name) + ' القادمة</h2><ul>' + up.map(m => '<li>' + hx(`${tn(m.home)} ضد ${tn(m.away)} — ${seoDay(m.kickoff_utc)}`) + '</li>').join('') + '</ul></section>';
  body += seoNewsHtml(news, 'آخر أخبار ' + name);
  const ld = { '@context': 'https://schema.org', '@type': 'SportsOrganization', name, sport: 'كرة القدم', url: 'https://azsport.net/competition?tifo=' + id };
  return { meta: { title: `${name}: النتائج والترتيب والهدافون ومباريات اليوم — AZ SPORT`, desc, image: null }, body, ld };
}
// (س) صفحات «نتائج مباريات اليوم/أمس» و«مباريات الغد» وأرشيف كل يوم: /results و/results/yesterday و/results/tomorrow و/results/YYYY-MM-DD
const SEO_RANK = [/أبطال أوروبا/, /إنجلترا الممتاز|الإنجليزي الممتاز/, /^دوري إسبانيا$|الإسباني الممتاز|لاليغا/, /إيطاليا الممتاز|الإيطالي الممتاز/, /^دوري ألمانيا$|ألمانيا الممتاز|الألماني الممتاز|بوندسليغا/, /^دوري فرنسا$|الفرنسي الممتاز/,
  /روشن|السعودي للمحترفين|السعودية للمحترفين|^دوري السعودية$/, /^دوري مصر|المصري الممتاز/, /أبطال آسيا|أبطال أفريقيا|الكونفدرالية|كأس العرب|كأس العالم|الدوري الأوروبي|دوري المؤتمر|كأس الملك|كأس مصر|كأس الإمارات|كأس الأمير/,
  /الإمارات|الإماراتي|قطر|القطري|^دوري المغرب$|المغربي|الجزائر|الجزائري|تونس|التونسي|العراق|العراقي|الأردن|الأردني|الكويت|البحرين|عمان|العُماني|السعودية/, /كأس إنجلترا|كأس إيطاليا|كأس ألمانيا|كأس فرنسا|كأس إسبانيا|ملك إسبانيا|البرتغالي الممتاز|هولندا الممتاز|التركي الممتاز/];
const SEO_LOW = /تحت \d+|الدرجة|الشباب|سيدات|للسيدات|النسائي|الرديف|الإقليمي/;
function seoRank(c) { const i = SEO_RANK.findIndex(r => r.test(c)); return (i < 0 ? 50 : i) + (SEO_LOW.test(c) ? 30 : 0); }
const SEO_TOP = { test: c => seoRank(c) < 11 };
async function resultsPage(request, env, ctx, url) {
  if (url.pathname.endsWith('.html')) return Response.redirect(url.origin + '/results', 301);
  const seg = url.pathname.replace(/^\/results\/?/, '').replace(/\/$/, ''), t = today();
  const kind = seg === 'yesterday' ? 'y' : seg === 'tomorrow' ? 'm' : /^\d{4}-\d{2}-\d{2}$/.test(seg) ? 'd' : 't';
  const day = kind === 'y' ? shift(t, -1) : kind === 'm' ? shift(t, 1) : kind === 'd' ? seg : t;
  if (kind === 'd' && (day > shift(t, 14) || day < '2025-07-01')) return new Response('غير موجود', { status: 404 });
  const shell = await env.ASSETS.fetch(new Request(url.origin + '/results', { headers: request.headers }));
  if (shell.status !== 200) return shell;
  const d = await (await matches(day, env, ctx)).json().catch(() => null), L = (d && d.matches) || [];
  const dl = new Date(day + 'T12:00:00Z').toLocaleDateString('ar', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const past = day < t, fut = day > t;
  const H = kind === 't' ? 'نتائج مباريات اليوم' : kind === 'y' ? 'نتائج مباريات أمس' : kind === 'm' ? 'مباريات الغد' : (fut ? 'مباريات ' : 'نتائج مباريات ') + dl;
  const title = (kind === 'd' ? H : H + ' ' + dl) + (fut ? ': المواعيد وجدول المباريات' : kind === 't' ? ' مباشر' : '') + ' — AZ SPORT';
  const fin = L.filter(m => m.status === 'FINISHED' || m.status === 'AWARDED'), live = L.filter(m => m.status === 'IN_PLAY' || m.status === 'PAUSED');
  const groups = {};
  for (const m of L) { const c = (m.competition && m.competition.name) || 'بطولات أخرى'; (groups[c] = groups[c] || []).push(m); }
  const order = Object.keys(groups).sort((a, b) => seoRank(a) - seoRank(b) || groups[b].length - groups[a].length);
  const tm = iso => new Date(iso).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Riyadh' });
  const stx = m => m.status === 'FINISHED' ? 'انتهت' : m.status === 'AWARDED' ? 'قرار إداري' : m.status === 'IN_PLAY' ? (m.minute ? m.minute + "'" : 'مباشر') : m.status === 'PAUSED' ? 'استراحة' : m.status === 'POSTPONED' ? 'مؤجلة' : m.status === 'CANCELLED' ? 'ملغاة' : m.status === 'SUSPENDED' ? 'معلّقة' : tm(m.utcDate);
  const sc = m => m.score && m.score.home != null ? m.score.home + ' - ' + m.score.away : '×';
  const big = order.filter(c => SEO_TOP.test(c)).slice(0, 4);
  const desc = (fut || kind === 'm' ? `جدول مباريات ${kind === 'm' ? 'الغد' : dl} ومواعيدها بتوقيت مكة: ` : `نتائج مباريات ${kind === 't' ? 'اليوم' : kind === 'y' ? 'أمس' : dl} لحظة بلحظة: `) + nGames(L.length) + (fin.length && !fut ? `، منها ${nGames(fin.length)} انتهت` : '') + (live.length ? ` و${nGames(live.length)} جارية الآن` : '') + (big.length ? ' في ' + big.join(' و') + ' وغيرها' : '') + '.';
  const nav = '<p class="res-nav" style="display:flex;gap:10px;flex-wrap:wrap"><a class="chip" href="/results/' + shift(day, -1) + '">‹ ' + hx(new Date(shift(day, -1) + 'T12:00:00Z').toLocaleDateString('ar', { day: 'numeric', month: 'long', timeZone: 'UTC' })) + '</a><a class="chip" href="/results/yesterday">نتائج أمس</a><a class="chip" href="/results">نتائج اليوم</a><a class="chip" href="/results/tomorrow">مباريات الغد</a><a class="chip" href="/live">المباشر الآن</a><a class="chip" href="/results/' + shift(day, 1) + '">' + hx(new Date(shift(day, 1) + 'T12:00:00Z').toLocaleDateString('ar', { day: 'numeric', month: 'long', timeZone: 'UTC' })) + ' ›</a></p>';
  let body = '<h1 style="font-size:26px;margin:0">' + hx(kind === 'd' ? H : H + ' — ' + dl) + '</h1><p class="muted">' + hx(desc) + ' الأوقات بتوقيت مكة المكرمة.</p>' + nav;
  if (!L.length) body += '<p class="muted" style="padding:18px">لا توجد مباريات مسجلة لهذا اليوم بعد.</p>';
  for (const c of order.slice(0, 120)) {
    body += '<section class="box" style="padding:12px 14px"><h2 style="font-size:17px;margin:0 0 8px">' + hx(c) + '</h2>' + groups[c].slice(0, 40).map(m =>
      '<div class="mrow" style="display:flex;gap:8px;align-items:center;padding:6px 0;border-top:1px solid var(--bd,rgba(127,127,127,.2))"><small class="muted" style="min-width:58px">' + hx(stx(m)) + '</small><a href="/match?id=' + encodeURIComponent(m.id) + '" style="flex:1;display:flex;gap:8px;justify-content:center;color:inherit;text-decoration:none"><span style="flex:1;text-align:left">' + hx((m.home && m.home.name) || '') + '</span><b class="ltr" style="min-width:52px;text-align:center">' + hx(sc(m)) + '</b><span style="flex:1;text-align:right">' + hx((m.away && m.away.name) || '') + '</span></a></div>').join('') + '</section>';
  }
  const canon = 'https://azsport.net/results' + (kind === 't' ? '' : '/' + (kind === 'd' ? day : seg));
  const ld = { '@context': 'https://schema.org', '@type': 'ItemList', name: H + (kind === 'd' ? '' : ' ' + dl), itemListElement: L.filter(m => SEO_TOP.test((m.competition && m.competition.name) || '')).slice(0, 40).map((m, i) => ({ '@type': 'ListItem', position: i + 1, name: ((m.home && m.home.name) || '') + ' ضد ' + ((m.away && m.away.name) || ''), url: 'https://azsport.net/match?id=' + encodeURIComponent(m.id)})) };
  const tags = `<meta property="og:title" content="${hx(title)}"><meta property="og:description" content="${hx(desc)}"><meta property="og:url" content="${hx(canon)}"><meta property="og:type" content="website"><meta name="twitter:card" content="summary_large_image"><script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`;
  const out = new HTMLRewriter()
    .on('title', { element(e) { e.setInnerContent(title); } })
    .on('meta[name="description"]', { element(e) { e.setAttribute('content', desc); } })
    .on('link[rel="canonical"]', { element(e) { e.setAttribute('href', canon); } })
    .on('meta[property="og:title"], meta[property="og:description"], meta[property="og:url"], meta[property="og:type"]', { element(e) { e.remove(); } })
    .on('head', { element(e) { e.append(tags, { html: true }); } })
    .on('#res', { element(e) { e.setInnerContent(body, { html: true }); } })
    .on('#crumb', { element(e) { e.setInnerContent(H); } })
    .transform(shell);
  const h = new Headers(out.headers); h.set('Cache-Control', 'public, max-age=' + (kind === 't' || day >= t ? 60 : 3600)); h.delete('ETag');
  return new Response(out.body, { status: 200, headers: h });
}
async function ssr(request, env, ctx, url) {
  const res = await env.ASSETS.fetch(request);
  if (res.status !== 200 || !/text\/html/.test(res.headers.get('content-type') || '')) return res;
  const keep = new URLSearchParams(); ['az', 'id', 'tid', 'tifo'].forEach(k => { if (url.searchParams.get(k)) keep.set(k, url.searchParams.get(k)); });
  const page = url.pathname.replace(/^\/|\.html$/g, ''), canon = 'https://azsport.net' + url.pathname.replace(/\.html$/, '') + (keep.toString() ? '?' + keep : '');
  let meta = null, body = null, target = null, ld = null;
  const sceneOf = async id => { if (!id) return null; const d = await cached('scn', String(id), 2592000, async () => { const nm = await cached('nm', 'all', 86400, fetchNames, ctx), t = (nm.teams || {})[id]; return t ? clubScene(t[0]) : { image: null }; }, ctx).catch(() => null); return d && d.image; };
  if (page === 'news' && url.searchParams.get('az') && env.ARTICLES) {
    const a = RETRACTED.includes(url.searchParams.get('az')) ? null : JSON.parse((await env.ARTICLES.get('a:' + url.searchParams.get('az'))) || 'null');
    if (a) {
      const c = a.card || {}, img = a.image || await sceneOf((c.home && c.home.id) || (c.team && c.team.id) || c.lead);
      meta = { title: a.title + ' — AZ SPORT', desc: a.summary || a.title, image: img, type: 'article', time: a.at };
      body = '<article class="article ssr"><span class="tag">' + hx(a.category) + '</span><h1>' + hx(a.title) + '</h1>' + (a.summary ? '<p class="lede">' + hx(a.summary) + '</p>' : '') +
        '<div class="article-body">' + String(a.body || '').split(/\n{2,}/).map(p => /^##\s*/.test(p.trim()) ? '<h3>' + hx(p.trim().split('\n')[0].replace(/^##\s*/, '')) + '</h3>' + hx(p.trim().split('\n').slice(1).join(' ')) : '<p>' + hx(p) + '</p>').join('') + '</div></article>';
      target = '#newsAll';
    }
  } else if (page === 'match' && /^tf\d+$/.test(url.searchParams.get('id') || '')) {
    const m = await (await tifoMatch(url.searchParams.get('id').slice(2), ctx, env)).json().catch(() => null);
    if (m && m.home) {
      const H = m.home.name_ar || m.home.name, A = m.away.name_ar || m.away.name, sc = m.score && m.score.home != null ? m.score.home + ' - ' + m.score.away : '';
      const st = m.status === 'live' ? 'مباشر' : m.status === 'ht' ? 'استراحة' : m.status === 'finished' || m.status === 'awarded' ? 'انتهت' : m.status === 'postponed' ? 'مؤجلة' : m.status === 'cancelled' ? 'ملغاة' : m.status === 'suspended' ? 'معلّقة' : Date.now() > Date.parse(m.kickoff) + 108e5 ? 'انتهت · النتيجة غير متوفرة' : 'لم تبدأ';
      meta = { title: H + (sc ? ' ' + sc + ' ' : ' × ') + A + ' — AZ SPORT', desc: (m.compName || '') + ' · ' + st + (sc ? ' · النتيجة ' + sc : '') + ' · الأحداث والإحصائيات والتشكيلة والتعليق دقيقة بدقيقة', image: await sceneOf(m.home.id) };
      body = '<div class="ssr"><h1 style="font-size:22px;text-align:center">' + hx(H) + ' <span class="ltr">' + hx(sc || '×') + '</span> ' + hx(A) + '</h1><p class="muted" style="text-align:center">' + hx(m.compName || '') + ' · ' + st + '</p>' +
        ((m.events || []).filter(e => /goal/.test(e.type)).map(e => '<p>⚽ ' + hx(e.minute) + "' " + hx((e.player && e.player.name) || '') + '</p>').join('')) + '</div>';
      target = '.hero';
    }
  } else if (page === 'live') {
    const d = await (await matches(today(), env, ctx)).json().catch(() => null);
    // بعد منتصف الليل بتوقيت مكة تبقى مباريات الأمس الجارية في ملف الأمس، فنضمّها
    const pd = new Date(Date.now() + TZ_OFFSET_H * 3600e3).getUTCHours() < 4 ? await (await matches(shift(today(), -1), env, ctx)).json().catch(() => null) : null;
    const L = (((pd && pd.matches) || []).concat((d && d.matches) || [])).filter((m, i, a) => (m.status === 'IN_PLAY' || m.status === 'PAUSED') && a.findIndex(x => x.id === m.id) === i);
    meta = { title: 'المباشر الآن' + (L.length ? ' (' + (L.length === 1 ? 'مباراة واحدة' : L.length === 2 ? 'مباراتان' : L.length + (L.length <= 10 ? ' مباريات' : ' مباراة')) + ')' : '') + ' — AZ SPORT', desc: L.length ? L.slice(0, 6).map(m => m.home.name + ' ' + m.score.home + '-' + m.score.away + ' ' + m.away.name).join(' · ') : 'كل مباريات كرة القدم الجارية الآن بالنتائج المباشرة' };
    body = L.length ? L.map(m => '<div class="mrow"><span>' + hx(m.minute ? m.minute + "'" : 'مباشر') + '</span><span>' + hx(m.home.name) + '</span><b class="ltr">' + hx(m.score.home) + ' - ' + hx(m.score.away) + '</b><span>' + hx(m.away.name) + '</span><small class="muted">' + hx(m.competition.name || '') + '</small></div>').join('') : '<p class="muted" style="padding:18px">لا توجد مباريات مباشرة الآن.</p>';
    target = '#groups';
  } else if (page === 'player' && /^\d+$/.test(url.searchParams.get('id') || '')) {
    const id = url.searchParams.get('id');
    const p = await cached('py', id, 21600, () => fetchPlayer(id), ctx).catch(() => null);
    if (p && p.name) {
      const PN = (await playerNamesAr(env)).map || {}, n = PN[id] || p.name;
      const nm = await cached('nm', 'all', 86400, fetchNames, ctx).catch(() => ({})), tn = ((nm.teams || {})[p.team] || [])[1] || '';
      const ph = await cached('pph', id, 2592000, async () => { const w = await cached('wdp2', encodeURIComponent(p.name.toLowerCase() + '|' + (p.dob || '')), 2592000, () => wdPlayerByName(p.name, p.dob || ''), ctx); return { image: (w && w.image) || null }; }, ctx).catch(() => null);
      const news = await seoNews(env, a => (a.tags || []).some(x => x.kind === 'player' && String(x.id) === String(id)), 6);
      meta = { title: `${n}: أخبار ${n} وأهدافه وإحصائياته${tn ? ' مع ' + tn : ''} — AZ SPORT`, desc: `${n}${tn ? ' لاعب ' + tn : ''}: ${p.goals ? nGoals(p.goals) : 'دون أهداف'} و${p.assists ? nAst(p.assists) : 'دون صناعة'} في ${p.minutes || 0} دقيقة هذا الموسم، مع آخر مبارياته وأخباره ومسيرته وألقابه.`, image: ph && ph.image };
      body = '<div class="ssr"><h1>' + hx(n) + '</h1><p class="muted">' + hx((tn ? tn + ' · ' : '') + nGoals(p.goals || 0) + ' و' + nAst(p.assists || 0) + ' هذا الموسم') + '</p>' + (p.team && tn ? '<p><a href="/team?tid=' + p.team + '">' + hx('أخبار ' + tn + ' ونتائجه') + '</a></p>' : '') + seoNewsHtml(news, 'آخر أخبار ' + n) + '</div>';
      ld = { '@context': 'https://schema.org', '@type': 'Person', name: n, alternateName: p.name !== n ? p.name : undefined, birthDate: p.dob || undefined, jobTitle: 'لاعب كرة قدم', image: (ph && ph.image) || undefined, affiliation: tn ? { '@type': 'SportsTeam', name: tn, url: 'https://azsport.net/team?tid=' + p.team } : undefined, url: 'https://azsport.net/player?id=' + id };
      target = '#pHead';
    }
  } else if (page === 'team' && /^\d+$/.test(url.searchParams.get('tid') || '')) {
    const r = await seoTeam(env, ctx, url.searchParams.get('tid'));
    if (r) { meta = r.meta; body = r.body; target = '#ov'; ld = r.ld; }
  } else if (page === 'competition' && /^\d+$/.test(url.searchParams.get('tifo') || '')) {
    const r = await seoComp(env, ctx, +url.searchParams.get('tifo'));
    if (r) { meta = r.meta; body = r.body; target = '#compMain'; ld = r.ld; }
  }
  if (!meta) return res;
  const img = meta.image || 'https://azsport.net/assets/img/og.jpg';
  const tags = `<meta property="og:title" content="${hx(meta.title)}"><meta property="og:description" content="${hx(meta.desc)}"><meta property="og:image" content="${hx(img)}"><meta property="og:url" content="${hx(canon)}"><meta property="og:type" content="${meta.type || 'website'}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${hx(meta.title)}"><meta name="twitter:description" content="${hx(meta.desc)}"><meta name="twitter:image" content="${hx(img)}">` + (meta.time ? `<meta property="article:published_time" content="${hx(meta.time)}">` : '') + (ld ? '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, '\\u003c') + '</script>' : '');
  let seenDesc = false;
  let rw = new HTMLRewriter()
    .on('title', { element(e) { e.setInnerContent(meta.title); } })
    .on('meta[name="description"]', { element(e) { seenDesc = true; e.setAttribute('content', meta.desc); } })
    .on('meta[property="og:image"]', { element(e) { e.remove(); } })
    .on('meta[property="og:title"], meta[property="og:description"], meta[property="og:url"], meta[property="og:type"]', { element(e) { e.remove(); } })
    .on('link[rel="canonical"]', { element(e) { e.setAttribute('href', canon); } })
    .on('head', { element(e) { e.append(tags, { html: true }); e.onEndTag(t => { if (!seenDesc) t.before(`<meta name="description" content="${hx(meta.desc)}">`, { html: true }); }); } });
  if (body && target) rw = rw.on(target, { element(e) { e.setInnerContent(body, { html: true }); } });
  const out = rw.transform(res);
  const h = new Headers(out.headers); h.set('Cache-Control', 'public, max-age=60'); h.delete('ETag');
  return new Response(out.body, { status: 200, headers: h });
}

function namePolicy(s) {
  return String(s).replace(/(^|[^\u0600-\u06FF])(?:الكيان الإسرائيلي المحتل|إسرائيل|اسرائيل)(?![\u0600-\u06FF])/g, '$1الكيان الإسرائيلي المحتل').replace(/\bIsrael\b/g, 'Israeli occupation entity')
  // الصفة («الدوري الإسرائيلي»، «الاحتلال الإسرائيلي») تحمل الاسم أيضاً
  .replace(/(^|[^\u0600-\u06FF])الاحتلال ال[إا]سرائيلي(?![\u0600-\u06FF])/g, '$1الكيان الإسرائيلي المحتل')
  .replace(/(^|[^\u0600-\u06FF])(?<!الكيان )ال[إا]سرائيلي(ة)?(?![\u0600-\u06FF])/g, '$1في الكيان الإسرائيلي المحتل')
  .replace(COMP_RE, (m, q1, v, q2) => q1 + COMP_FIX[v] + q2)
  .replace(womenRe(), (m, q1, c, q2) => q1 + 'منتخب ' + c + ' النسائي' + q2)
  .replace(youthRe(), (m, q1, c, n, w, q2) => q1 + 'منتخب ' + c + ' تحت ' + n + (w ? ' للسيدات' : '') + q2);
}
// أسماء البطولات: كل اسم يوضّح المستوى (الممتاز / الدرجة الثانية / الثالثة...) — نستبدل القيمة كاملة فقط (لا نلمس النصوص)
const COMP_FIX = {
  'الدوري الأرميني': 'الدوري الأرميني الممتاز', 'الدوري السلوفيني': 'الدوري السلوفيني الممتاز', 'الدوري الغواتيمالي': 'الدوري الغواتيمالي الممتاز', 'الدوري الكوستاريكي': 'الدوري الكوستاريكي الممتاز', 'الدوري النيوزيلندي': 'الدوري النيوزيلندي الممتاز', 'دوري هندوراس': 'الدوري الهندوراسي الممتاز', 'الدوري الأرميني - الدرجة الأولى': 'الدوري الأرميني - الدرجة الثانية',
  'الدوري الأنجليزي الممتاز': 'الدوري الإنجليزي الممتاز', 'الدوري الإنجليزي': 'الدوري الإنجليزي الممتاز',
  'دوري البطولة الإنجليزية ( تشامبيونشيب )': 'الدوري الإنجليزي - الدرجة الثانية (تشامبيونشيب)', 'دوري البطولة الإنجليزية': 'الدوري الإنجليزي - الدرجة الثانية (تشامبيونشيب)',
  'الدوري الأنجليزي لسن تحت 21 سنة': 'الدوري الإنجليزي تحت 21 سنة',
  'الدوري الإسباني': 'الدوري الإسباني الممتاز (لاليغا)', 'الدوري الاسباني - الدرجة الثانية': 'الدوري الإسباني - الدرجة الثانية', 'الدوري الاسباني - الدرجة الثالثة': 'الدوري الإسباني - الدرجة الثالثة', 'الدوري الاسباني - الدرجة الرابعة': 'الدوري الإسباني - الدرجة الرابعة', 'الدرجة الثانية الإسبانية': 'الدوري الإسباني - الدرجة الثانية',
  'الدوري الإيطالي': 'الدوري الإيطالي الممتاز (سيري آ)', 'الدوري الأيطالي - الدرجة الثانية': 'الدوري الإيطالي - الدرجة الثانية (سيري ب)', 'الدوري الأيطالي - الدرجة الثالثة': 'الدوري الإيطالي - الدرجة الثالثة', 'الدرجة الثانية الإيطالية': 'الدوري الإيطالي - الدرجة الثانية (سيري ب)',
  'الدوري الألماني': 'الدوري الألماني الممتاز (بوندسليغا)', 'الدوري الألماني الدرجة الثالثة': 'الدوري الألماني - الدرجة الثالثة', 'الدرجة الثانية الألمانية': 'الدوري الألماني - الدرجة الثانية',
  'الدوري الفرنسي': 'الدوري الفرنسي الممتاز (ليغ 1)', 'الدرجة الثانية الفرنسية': 'الدوري الفرنسي - الدرجة الثانية',
  'الدوري الهولندي': 'الدوري الهولندي الممتاز (إيرديفيزي)', 'الدوري الهولندي - الدرجة الأولى': 'الدوري الهولندي - الدرجة الثانية',
  'الدوري البرتغالي': 'الدوري البرتغالي الممتاز', 'الدوري الدنماركي- الدرجة الأولى': 'الدوري الدنماركي - الدرجة الثانية', 'الدوري النمساوي - الدرجة الأولى': 'الدوري النمساوي - الدرجة الثانية',
  'الدوري اليوناني': 'الدوري اليوناني الممتاز', 'الدوري اليوناني الدرجة الأولى': 'الدوري اليوناني - الدرجة الثانية',
  'الدوري التايلندي - الدرجة الأولى': 'الدوري التايلندي - الدرجة الثانية', 'الدوري الكوري الجنوبي-الدرجة الأولي': 'الدوري الكوري الجنوبي الممتاز', 'الدوري الكوري الدرجة الثانية': 'الدوري الكوري الجنوبي - الدرجة الثانية',
  'الدوري الياباني - الدرجة الثالثه': 'الدوري الياباني - الدرجة الثالثة', 'الدوري التشيلي الدرجة الأولى': 'الدوري التشيلي الممتاز', 'الدوري التشيلي الدرجة الثانية': 'الدوري التشيلي - الدرجة الثانية',
  'الدوري البولندي الدرجة الأولى': 'الدوري البولندي - الدرجة الثانية', 'الدوري البولندي الدرجة الثانية': 'الدوري البولندي - الدرجة الثالثة',
  'الدوري الروسي الدرجة الأولى': 'الدوري الروسي - الدرجة الثانية', 'الدوري التشيكي الدرجة الثانية': 'الدوري التشيكي - الدرجة الثانية', 'الدوري البلجيكي الدرجة الثانية': 'الدوري البلجيكي - الدرجة الثانية',
  'الدوري البلغاري الدرجة الثانية': 'الدوري البلغاري - الدرجة الثانية', 'الدوري المكسيكي الدرجة الثانية': 'الدوري المكسيكي - الدرجة الثانية',
  'دوري أبطال افريقيا': 'دوري أبطال أفريقيا', 'كأس أسكتلندا ( سيدات )': 'كأس أسكتلندا (سيدات)', 'كاس أليونان': 'كأس اليونان'
};
const COMP_RE = new RegExp('([">])(' + Object.keys(COMP_FIX).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(["<])', 'g');
// المنتخبات النسائية والسنية: «البرازيل (سيدات)» ← «منتخب البرازيل النسائي»
let CN_ALT = null;
function countryAlt() {
  if (CN_ALT) return CN_ALT;
  const set = new Set(['الولايات المتحدة', 'إنجلترا', 'اسكتلندا', 'أسكتلندا', 'ويلز', 'أيرلندا الشمالية', 'كوريا الجنوبية', 'كوريا الشمالية', 'جمهورية أيرلندا', 'الكونغو الديمقراطية', 'ساحل العاج', 'كوت ديفوار', 'الإمارات', 'السعودية', 'تايوان', 'الصين تايبيه', 'هونغ كونغ', 'هايتي', 'كوستاريكا', 'جامايكا', 'ترينيداد وتوباغو', 'بنما', 'التشيك', 'البوسنة والهرسك']);
  try { const dn = new Intl.DisplayNames(['ar'], { type: 'region' }), A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'; for (const a of A) for (const b of A) { const n = dn.of(a + b); if (n && n !== a + b && !/[A-Za-z]/.test(n)) set.add(n); } } catch (e) {}
  return (CN_ALT = [...set].sort((x, y) => y.length - x.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'));
}
let W_RE = null, Y_RE = null;
function womenRe() { return W_RE || (W_RE = new RegExp('([">])(' + countryAlt() + ') ?\\( ?سيدات ?\\)(["<])', 'g')); }
function youthRe() { return Y_RE || (Y_RE = new RegExp('([">])(' + countryAlt() + ') تحت (\\d{2})( ?\\( ?سيدات ?\\))?(["<])', 'g')); }
function json(obj, status = 200, maxAge = 0) {
  const h = { 'Content-Type': 'application/json; charset=utf-8' };
  if (maxAge) h['Cache-Control'] = `public, max-age=${maxAge}`;
  return cors(new Response(JSON.stringify(obj), { status, headers: h }));
}
function cors(res) {
  const r = new Response(res.body, res);
  r.headers.set('Access-Control-Allow-Origin', '*');
  r.headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  r.headers.set('Access-Control-Allow-Headers', 'Content-Type, X-Admin, X-Fan-Device, Authorization');
  return r;
}


/* =====================================================================
   الأقسام التحريرية: توزيع تلقائي حسب نوع المحتوى (لا حسب الأداة)، ومحرر مسؤول يراجع بعد النشر
   ===================================================================== */
const DESKS_DEF = [
  { id: 'intl', name: 'محمد العمري', title: 'محرر الأخبار الدولية', desk: 'الأخبار الدولية', scope: 'أخبار الأندية الأوروبية والعالمية والتصريحات', person: true, active: true },
  { id: 'analysis', name: 'إسماعيل خطار', title: 'محرر التحليل والإحصائيات', desk: 'التحليل والإحصائيات', scope: 'التحليل الفني والإحصائيات وأداء اللاعبين', person: true, active: true },
  { id: 'arab', name: 'أحمد النجار', title: 'محرر الكرة العربية', desk: 'الكرة العربية', scope: 'أخبار الأندية والبطولات العربية', person: true, active: true },
  { id: 'national', name: 'سامر الحسن', title: 'محرر المنتخبات', desk: 'المنتخبات', scope: 'المنتخبات الوطنية والتصفيات والبطولات الدولية', person: true, active: true },
  { id: 'transfers', name: 'قسم سوق الانتقالات', title: 'قسم تحريري', desk: 'سوق الانتقالات', scope: 'الانتقالات والصفقات والشائعات', person: false, active: true },
  { id: 'reports', name: 'فريق تقارير AZ SPORT', title: 'فريق التقارير', desk: 'التقارير', scope: 'التقارير الخاصة والمعاينات والمراجعات', person: false, active: true },
  { id: 'newsroom', name: 'غرفة أخبار AZ SPORT', title: 'القسم المركزي', desk: 'غرفة الأخبار', scope: 'الأخبار العاجلة والتحديثات المهمة', person: false, active: true },
  { id: 'encyclopedia', name: 'قسم موسوعة AZ SPORT', title: 'القسم التاريخي', desk: 'الموسوعة', scope: 'تاريخ البطولات والأندية واللاعبين والإنجازات', person: false, active: true }
];
const ARAB_COMPS = new Set([536, 519, 538, 535, 530, 544, 516, 10721, 529, 524]);
async function desksCfg(KV) {
  const o = KV ? JSON.parse((await KV.get('desks:cfg')) || '{}') : {};
  return DESKS_DEF.map(d => ({ ...d, ...(o[d.id] || {}), id: d.id }));
}
function deskInfo(D, id) { const d = D.find(x => x.id === id) || D.find(x => x.id === 'newsroom'); return d && { id: d.id, name: d.name, title: d.title, desk: d.desk, person: d.person }; }
// قاعدة التوزيع: نوع المحتوى ← القسم
function assignDesk(a) {
  const cat = a.category || '', tags = a.tags || [], comp = (a.card && a.card.comp) || '';
  if (a.kind === 'encyclopedia') return 'encyclopedia';
  if (a.kind === 'report') return a.reportKind === 'player' ? 'analysis' : 'reports';
  if (/انتقالات/.test(cat)) return 'transfers';
  if (/أرقام وتحليلات|ملخص الجولة|تحليل/.test(cat)) return 'analysis';
  if (/تقارير المباريات|معاينات/.test(cat)) return 'reports';
  const hasClub = tags.some(t => t.kind === 'team'), hasNat = tags.some(t => t.kind === 'national');
  if (/منتخبات/.test(cat) || (hasNat && !hasClub)) return 'national';
  if (/العرب|الكرة العربية/.test(cat) || AR_LEAGUES.test(comp) || tags.some(t => t.kind === 'comp' && ARAB_COMPS.has(+t.id))) return 'arab';
  if (/رسمي|عاجل/.test(cat)) return 'newsroom';
  return 'intl';
}
async function desksPublic(url, env) {
  const KV = env.ARTICLES, D = await desksCfg(KV);
  const news = JSON.parse((await KV.get('index')) || '[]'), reps = JSON.parse((await KV.get('rp:index')) || '[]').filter(r => r.status === 'published');
  const items = news.filter(a => a.desk).map(a => ({ type: 'news', desk: a.desk, title: a.title, url: 'news?az=' + encodeURIComponent(a.id), at: a.at, category: a.category }))
    .concat(reps.filter(r => r.desk).map(r => ({ type: 'report', desk: r.desk, title: r.title, url: '/reports/' + encodeURIComponent(r.slug), at: r.at, category: r.kind === 'player' ? 'تقرير لاعب' : 'تقرير مباراة' })))
    .sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const d = url.searchParams.get('d');
  if (url.pathname === '/desk') {
    const info = D.find(x => x.id === d); if (!info) return json({ error: 'غير موجود' }, 404);
    const L = items.filter(x => x.desk === d);
    return json({ desk: info, total: L.length, items: L.slice(0, 100) }, 200, 120);
  }
  return json({ desks: D.filter(x => x.active).map(x => { const L = items.filter(i => i.desk === x.id); return { ...x, count: L.length, latest: L.slice(0, 3) }; }) }, 200, 120);
}

/* =====================================================================
   تقارير AZ SPORT — تقارير المباريات واللاعبين (الكتابة عبر Gemini من الخادم فقط،
   والحقائق من مزود البيانات). التخزين: KV بمفاتيح rp:
   ===================================================================== */
const RP_DEF = { matchPerDay: 6, playerPerDay: 2, comps: [42, 47, 87, 55, 54, 53, 536, 519, 538, 535, 530, 73, 10216, 524, 529], auto: true, autoPublish: true, grounding: true, picks: [], dailyCap: 45 };
const RP_W = { 42: 12, 47: 10, 87: 9, 55: 8, 54: 8, 53: 7, 536: 8, 73: 6, 10216: 5, 519: 6, 538: 5, 535: 5, 530: 5, 524: 6, 529: 6 };
const GEM_MODELS = ['gemini-3.8-flash', 'gemini-2.5-flash', 'gemini-flash-latest', 'gemini-flash-lite-latest'];
const gemKey = env => env.GEMINI_API_KEY || env.azsport || env.AZSPORT || '';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const uaeDay = (t = Date.now()) => new Date(t + 4 * 3600e3).toISOString().slice(0, 10);
const NOCTX = { waitUntil: () => {} };
async function rpCfg(KV) { return { ...RP_DEF, ...JSON.parse((await KV.get('rp:cfg')) || '{}') }; }
async function rpIndex(KV) { return JSON.parse((await KV.get('rp:index')) || '[]'); }
async function rpLog(KV, kind, msg) {
  const L = JSON.parse((await KV.get('rp:log')) || '[]'); L.unshift({ at: new Date().toISOString(), kind, msg: String(msg).slice(0, 300) });
  await KV.put('rp:log', JSON.stringify(L.slice(0, 40)));
}
function slugify(s) { return String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60); }

// خدمة Gemini: مهلة، إعادة محاولة متدرجة، حد يومي، تنفيذ متسلسل (قفل بسيط)
async function gemini(env, KV, prompt, o = {}) {
  const key = o.key || gemKey(env); if (!key) throw new Error('مفتاح Gemini غير مضاف');
  const cap = o.cap || (await rpCfg(KV)).dailyCap, uk = o.capKey || 'rp:use:' + uaeDay(), used = +((await KV.get(uk)) || 0);
  if (used >= cap) throw new Error('تم بلوغ الحد اليومي للتوليد');
  const body = { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: o.temp ?? 0.55, maxOutputTokens: 8192 } };
  if (o.sys) body.systemInstruction = { parts: [{ text: o.sys }] };
  if (o.search) body.tools = [{ google_search: {} }];
  if (o.json) body.generationConfig.responseMimeType = 'application/json';
  let last; const errs = [];
  for (const model of (o.models || GEM_MODELS)) {
    for (let i = 0; i < 3; i++) {
      try {
        const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 100000);
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body), signal: ctl.signal });
        clearTimeout(tm);
        const j = await r.json().catch(() => ({}));
        if (r.status === 429 || r.status >= 500) { last = new Error('Gemini ' + r.status + (j.error && j.error.message ? ': ' + String(j.error.message).slice(0, 120) : '')); errs.push(model + ' ' + r.status); if (r.status === 429 && i >= 1) break; await sleep(2500 * (i + 1) * (i + 1)); continue; }
        if (!r.ok) { last = new Error('Gemini ' + r.status + ': ' + String((j.error && j.error.message) || '').slice(0, 140)); errs.push(model + ' ' + r.status); break; }
        await KV.put(uk, String(used + 1), { expirationTtl: 172800 });
        const c = (j.candidates || [])[0] || {}, text = ((c.content && c.content.parts) || []).filter(p => !p.thought).map(p => p.text || '').join('').trim();
        if (!text) { last = new Error('ردّ فارغ من Gemini'); continue; }
        const sources = ((c.groundingMetadata && c.groundingMetadata.groundingChunks) || []).map(x => x.web).filter(Boolean).map(w => ({ title: String(w.title || '').slice(0, 80), url: w.uri }));
        return { text, sources, model };
      } catch (e) { last = e.name === 'AbortError' ? new Error('انتهت مهلة Gemini') : e; }
    }
  }
  throw new Error('تعذر التوليد (' + [...new Set(errs)].join('، ') + ')' + (last ? ' — ' + last.message.slice(0, 90) : ''));
}
// تحويل أي قيمة (نص/قائمة/كائن) إلى نص مقروء، مع تسمية الفريقين بدل home/away
function rpFlat(v, H, A) {
  if (v == null) return '';
  if (typeof v === 'string' || typeof v === 'number') return String(v).replace(/\*\*|__/g, '').replace(/^[ \t]*[*\-•][ \t]+/gm, '• ').replace(/^#+\s*/gm, '').replace(/بحسب بحث الأخبار|وفقاً لبحث الأخبار|حسب بحث الأخبار/g, 'بحسب التقارير الصحفية');
  if (Array.isArray(v)) return v.map(x => rpFlat(x, H, A)).filter(Boolean).join('\n');
  const lab = { home: H || 'الفريق الأول', away: A || 'الفريق الثاني', home_team: H, away_team: A };
  return Object.entries(v).map(([k, x]) => { const t = rpFlat(x, H, A); return t ? (lab[k] || (/[\u0600-\u06FF]/.test(k) ? k : '')) ? (lab[k] || k) + ': ' + t : t : ''; }).filter(Boolean).join('\n');
}
function rpDedupe(list) { const seen = new Set(); return list.filter(s => { const k = (s.title || s.url || '').toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }); }
function gjson(t) {
  t = String(t || '').replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
  try { return JSON.parse(t); } catch (e) { const a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch (e2) {} } }
  return null;
}
const RP_SYS = `أنت كاتب تقارير رياضية محترف في منصة AZ SPORT العربية. تكتب بالعربية الفصحى الحديثة بأسلوب صحفي رصين وجذاب، بجمل واضحة وغير مكررة.
قواعد صارمة:
- استخدم فقط الحقائق والأرقام المعطاة لك. لا تخترع نتيجة أو إصابة أو تشكيلة أو إحصائية أو تصريحاً أو اسماً.
- ميّز بوضوح بين الحقيقة والتحليل: التحليل يُكتب بصيغة تحليلية ("يبدو"، "قد"، "يُتوقع").
- المعلومات القادمة من "بحث الأخبار" تُنسب لمصدرها ("بحسب ...")، وإن لم تتوفر اكتب "غير متوفر حتى الآن".
- لا تذكر الذكاء الاصطناعي ولا Gemini ولا أنك نموذج. استخدم كلمة "غداً" لا "بكرة".
- كل تقرير مختلف في زاويته وصياغته عن غيره؛ لا قوالب مكررة.
- أعد JSON صالحاً فقط دون أي نص خارجه.`;

/* ---------- بيانات المباراة من المزود ---------- */
async function rpMatchData(id, env) {
  const m = await tifo('match/' + id + '.json');
  const PN = (await playerNamesAr(env)).map || {}, pn = p => (p && (PN[p.id] || p.name)) || '';
  const comp = m.comp, st = await cached('ts', String(comp), 1800, () => fetchTifoStandings(comp), NOCTX).catch(() => null);
  const rows = ((st && st.groups) || []).flatMap(g => g.rows || []);
  const fx = await fxCached(comp, NOCTX).catch(() => null);
  const pl = await cached('pl', String(comp), 21600, () => fetchPlayers(String(comp)), NOCTX).catch(() => null);
  const side = t => {
    const row = rows.find(r => r.team && r.team.id === t.id);
    const form = ((fx && fx.matches) || []).filter(x => x.status === 'finished' && x.id !== m.id && (x.home.id === t.id || x.away.id === t.id)).slice(-5).map(x => {
      const home = x.home.id === t.id, my = home ? x.score.home : x.score.away, op = home ? x.score.away : x.score.home;
      return { opp: (home ? x.away.name_ar || x.away.name : x.home.name_ar || x.home.name), oppLogo: (home ? x.away : x.home).logo, ha: home ? 'H' : 'A', score: my + '-' + op, res: my > op ? 'W' : my < op ? 'L' : 'D', date: x.kickoff_utc };
    });
    const keyp = [];
    for (const [k, lab] of [['goals', 'أهداف'], ['assists', 'صناعة']]) for (const r of (((pl && pl.lists) || {})[k] || []).filter(r => r.team && r.team.id === t.id).slice(0, 2))
      if (!keyp.some(x => x.id === r.id)) keyp.push({ id: r.id, name: PN[r.id] || r.name, stat: lab, value: r.value });
    return { id: t.id, name: t.name_ar || t.name, en: t.name, logo: t.logo, rank: row ? row.rank : null, pts: row ? row.pts : null, played: row ? row.p : null, w: row && row.w, d: row && row.d, l: row && row.l, gf: row && row.gf, ga: row && row.ga, form, keyPlayers: keyp.slice(0, 3) };
  };
  const H = side(m.home), A = side(m.away);
  const wp = (m.winprob_prematch || m.winprob || {}).p;
  const data = {
    matchId: m.id, comp, compName: m.comp_name_ar || '', round: m.round_ar || '', kickoff: m.kickoff_utc, status: m.status,
    venue: m.venue ? (m.venue.name_ar || m.venue.name_en || '') + (m.venue.city ? '، ' + m.venue.city : '') : '', referee: m.referee ? m.referee.name : '',
    home: H, away: A, winprob: wp ? wp.map(x => Math.round(x * 100)) : null,
    h2h: m.h2h ? { summary: m.h2h.summary || null, matches: (m.h2h.matches || []).filter(x => x.score).slice(0, 5).map(x => ({ h: x.home.name_ar || x.home.name, a: x.away.name_ar || x.away.name, s: x.score.home + '-' + x.score.away, d: x.kickoff_utc || x.date || '' })) } : null
  };
  return { m, data, PN, pn };
}
function rpFactsText(d) {
  const L = [], f = s => s.form.map(x => `${x.res === 'W' ? 'فوز' : x.res === 'L' ? 'خسارة' : 'تعادل'} ${x.score} أمام ${x.opp}`).join('، ');
  L.push(`المباراة: ${d.home.name} ضد ${d.away.name} — ${d.compName}${d.round ? ' — ' + d.round : ''}`);
  L.push(`الموعد: ${new Date(d.kickoff).toLocaleString('ar', { timeZone: 'Asia/Dubai', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} بتوقيت الإمارات`);
  if (d.venue) L.push(`الملعب: ${d.venue}`); if (d.referee) L.push(`الحكم: ${d.referee}`);
  for (const s of [d.home, d.away]) {
    if (s.rank) L.push(`${s.name}: المركز ${rankAr(s.rank)} برصيد ${s.pts} نقطة من ${nGames(s.played)} (${s.w} فوز، ${s.d} تعادل، ${s.l} خسارة، له ${s.gf} وعليه ${s.ga})`);
    if (s.form.length) L.push(`آخر نتائج ${s.name}: ${f(s)}`);
    if (s.keyPlayers.length) L.push(`أبرز لاعبي ${s.name} هذا الموسم: ` + s.keyPlayers.map(p => `${p.name} (${p.value} ${p.stat})`).join('، '));
  }
  if (d.h2h && d.h2h.summary) L.push(`المواجهات المباشرة: فوز ${d.home.name} ${d.h2h.summary.home_wins || 0}، تعادل ${d.h2h.summary.draws || 0}، فوز ${d.away.name} ${d.h2h.summary.away_wins || 0}`);
  for (const x of (d.h2h && d.h2h.matches) || []) L.push(`مواجهة سابقة: ${x.h} ${x.s} ${x.a}`);
  if (d.winprob) L.push(`نموذج احتمالات البيانات: فوز ${d.home.name} ${d.winprob[0]}%، تعادل ${d.winprob[1]}%، فوز ${d.away.name} ${d.winprob[2]}%`);
  return L.join('\n');
}
// التحقق من البحث: كل لاعب مذكور يجب أن ينتمي فعلاً لقائمة فريقه في بيانات المزود
async function rpRoster(comp) {
  const pl = await cached('rpcp', String(comp), 21600, async () => { const d = await tifo(`comp/${comp}/players.json`); const o = {}; for (const [id, p] of Object.entries(d.players || {})) o[id] = [p.name, p.team]; return { p: o }; }, NOCTX).catch(() => ({ p: {} }));
  return pl.p || {};
}
function rpMatchName(n, roster) {
  const k = nkey(n), last = nkey(String(n).trim().split(/\s+/).pop());
  if (k.length < 3) return null;
  let hit = null;
  for (const [id, [nm, team]] of Object.entries(roster)) { const rk = nkey(nm), rl = nkey(String(nm).split(/\s+/).pop()); if (rk === k || rk.includes(k) || (last.length > 3 && rl === last)) { if (hit && hit.team !== team) return { ambiguous: true }; hit = { id: +id, name: nm, team }; } }
  return hit;
}
async function rpValidateResearch(text, data) {
  const roster = await rpRoster(data.comp), out = [], line = k => ((String(text).match(new RegExp('^\\s*' + k + '\\s*:\\s*(.+)$', 'mi')) || [])[1] || '').trim();
  const src = t => ((t.match(/\[([^\]]+)\]/) || [])[1] || '').trim();
  for (const [k, side, other] of [['ABS_HOME', data.home, data.away], ['ABS_AWAY', data.away, data.home]]) {
    const v = line(k); if (!v || /^NONE/i.test(v)) continue;
    const ok = v.split(';').map(x => x.trim()).filter(Boolean).filter(x => { const nm = x.replace(/\(.*?\)|\[.*?\]/g, '').trim(), h = rpMatchName(nm, roster); return h && !h.ambiguous && h.team === side.id; });
    if (ok.length) out.push(`غيابات ${side.name} الموثقة: ` + ok.join('؛ '));
  }
  for (const [k, side] of [['LINEUP_HOME', data.home], ['LINEUP_AWAY', data.away]]) {
    const v = line(k); if (!v || /^NONE/i.test(v)) continue;
    const names = v.replace(/\[.*?\]/g, '').split(',').map(x => x.trim()).filter(Boolean);
    const good = names.filter(nm => { const h = rpMatchName(nm, roster); return h && !h.ambiguous && h.team === side.id; });
    const bad = names.filter(nm => { const h = rpMatchName(nm, roster); return h && !h.ambiguous && h.team !== side.id; });
    if (names.length >= 10 && good.length >= 9 && !bad.length) out.push(`التشكيلة المتوقعة لـ${side.name} (غير رسمية) [${src(v) || 'مصدر صحفي'}]: ` + names.join('، '));
  }
  const qt = line('QUOTE'); if (qt && !/^NONE/i.test(qt)) out.push('تصريح: ' + qt);
  return out.join('\n');
}
async function rpImage(name, ctx) {
  const d = await cached('scn', 'rp-' + encodeURIComponent(name), 2592000, () => clubScene(name), ctx || NOCTX).catch(() => null);
  return d && d.image ? { image: d.image, credit: 'Wikimedia Commons' + (d.stadium ? ' — ' + d.stadium : '') } : { image: null, credit: '' };
}
async function rpVenueImage(name, ctx) {
  const d = await cached('scn', 'vn-' + encodeURIComponent(name), 2592000, async () => {
    const rows = await sparql(`SELECT ?img ?vLabel WHERE { SERVICE wikibase:mwapi { bd:serviceParam wikibase:api "EntitySearch"; wikibase:endpoint "www.wikidata.org"; mwapi:search "${esq(name)}"; mwapi:language "en". ?v wikibase:apiOutputItem mwapi:item. } ?v wdt:P31/wdt:P279* wd:Q1076486; wdt:P18 ?img. SERVICE wikibase:label { bd:serviceParam wikibase:language "ar,en". } } LIMIT 1`).catch(() => []);
    if (!rows.length) return { image: null };
    const file = decodeURIComponent(rows[0].img.value.split('/').pop());
    return { image: 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(file) + '?width=900', stadium: rows[0].vLabel ? rows[0].vLabel.value : null };
  }, ctx || NOCTX).catch(() => null);
  return d && d.image ? { image: d.image, credit: 'Wikimedia Commons' + (d.stadium ? ' — ' + d.stadium : '') } : { image: null, credit: '' };
}
function rpVerify(r) {
  const issues = [], txt = JSON.stringify(r.sections || []);
  if (r.kind === 'match') { if (!r.data || !r.data.home || !r.data.away || !r.data.home.id || !r.data.away.id) issues.push('بيانات الفريقين ناقصة'); if (!r.data || !Date.parse(r.data.kickoff)) issues.push('موعد المباراة غير مؤكد'); }
  if (r.kind === 'player' && (!r.data || !r.data.player || !r.data.player.id)) issues.push('معرّف اللاعب غير مؤكد');
  if (!r.title || r.title.length < 12) issues.push('العنوان ضعيف');
  if (/الذكاء الاصطناعي|Gemini|نموذج لغوي|كنموذج/.test(txt + r.title)) issues.push('إشارة لأداة الكتابة');
  if (/\[object Object\]|undefined|null\b/.test(txt)) issues.push('نص غير مكتمل');
  if ((r.sections || []).filter(s => s.body && s.body.length > 40).length < 4) issues.push('المحتوى قصير');
  return { ok: !issues.length, issues, at: new Date().toISOString() };
}
async function rpSave(KV, r) {
  if (!r.desk) r.desk = assignDesk({ kind: 'report', reportKind: r.kind });
  r.verify = rpVerify(r);
  if (!r.verify.ok && r.status === 'published' && !r.manual) r.status = 'draft';
  await KV.put('rp:' + r.slug, JSON.stringify(r));
  const idx0 = await rpIndex(KV), was = idx0.find(x => x.slug === r.slug), idx = idx0.filter(x => x.slug !== r.slug);
  if (r.status === 'published' && (!was || was.status !== 'published')) await indexNow(['https://azsport.net/reports/' + encodeURIComponent(r.slug)]).catch(() => null);
  idx.unshift({ slug: r.slug, kind: r.kind, phase: r.phase, title: r.title, summary: r.summary, image: r.image, status: r.status, at: r.at, updated: r.updated, matchId: r.data && r.data.matchId || null,
    playerId: r.data && r.data.player && r.data.player.id || null, players: r.players || [], teams: r.teams || [], comp: r.data && r.data.comp || null, compName: r.data && (r.data.compName || (r.data.match && r.data.match.comp)) || '',
    tn: r.kind === 'match' ? [{ id: r.data.home.id, name: r.data.home.name }, { id: r.data.away.id, name: r.data.away.name }] : r.data && r.data.player ? [{ id: r.data.player.team, name: r.data.player.teamName }] : [],
    pn: r.kind === 'player' && r.data.player ? { id: r.data.player.id, name: r.data.player.name } : null, kickoff: r.data && r.data.kickoff || null, importance: r.importance || 0, verifyOk: r.verify.ok, desk: r.desk, ...(r.pinned ? { pinned: true } : {}) });
  idx.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const pins = idx.filter(x => x.pinned);   // التقارير المثبّتة (مراجع اللاعبين) لا تسقط من الفهرس
  await KV.put('rp:index', JSON.stringify(idx.filter(x => !x.pinned).slice(0, 600 - pins.length).concat(pins).sort((a, b) => String(b.at).localeCompare(String(a.at)))));
  if (r.kind === 'match' && r.data && r.data.matchId) await KV.put('rp:m:' + r.data.matchId, r.slug);
  return r;
}

/* ---------- تقرير ما قبل المباراة ---------- */
async function rpMatchPreview(env, KV, matchId, importance, manual) {
  const cfg = await rpCfg(KV);
  const exist = await KV.get('rp:m:' + matchId); if (exist && !manual) return { skipped: 'موجود', slug: exist };
  const { m: rawM, data } = await rpMatchData(matchId, env);
  const facts = rpFactsText(data);
  let research = '', sources = [];
  if (cfg.grounding) {
    const q = `Search the latest reliable football news about the match ${data.home.en} vs ${data.away.en} (${data.kickoff.slice(0, 10)}).
Answer ONLY in this exact line format, using players' English names as written by the sources, and the source website name in brackets:
ABS_HOME: Player (injury/suspension) [source]; Player (...) [source]   — or NONE
ABS_AWAY: ...   — or NONE
LINEUP_HOME: 11 player names separated by commas [source]   — or NONE
LINEUP_AWAY: ...   — or NONE
QUOTE: one important pre-match coach quote translated to Arabic [source]   — or NONE
Only confirmed reports. Never guess. If unsure write NONE.`;
    try {
      const g = await gemini(env, KV, q, { search: true, temp: 0.1 }); sources = g.sources.slice(0, 8);
      research = await rpValidateResearch(g.text, data);
    } catch (e) { await rpLog(KV, 'warn', 'بحث الأخبار: ' + e.message); }
  }
  const prompt = `اكتب تقرير ما قبل المباراة (معاينة) لـ AZ SPORT.
بيانات مؤكدة من مزود البيانات:
${facts}

بحث الأخبار (معلومات خارجية تُنسب لمصدرها، وقد تكون غير متوفرة):
${research || 'لا توجد معلومات موثقة عن الغيابات أو التشكيلة — اكتب: غير متوفر حتى الآن.'}
(اكتب أسماء اللاعبين بالعربية، وانسب كل معلومة لاسم موقع المصدر المذكور بين القوسين، ولا تضف أي غياب أو لاعب غير مذكور أعلاه.)

أعد JSON بهذه الحقول بالضبط:
{"title":"عنوان صحفي جذاب ودقيق (8-14 كلمة) يذكر الفريقين","seo_title":"عنوان لمحركات البحث أقل من 65 حرفاً","meta_description":"وصف 140-160 حرفاً","summary":"سطران يلخصان المواجهة",
"intro":"مقدمة احترافية 3-4 جمل","importance":"فقرة عن أهمية المواجهة وموقعها في الموسم",
"form_analysis":"قراءة لترتيب الفريقين ونتائجهما الأخيرة بالأرقام المعطاة","h2h_note":"فقرة قصيرة عن المواجهات المباشرة أو فارغة إن لم تتوفر",
"key_players":"فقرة عن أبرز اللاعبين اعتماداً على الأرقام المعطاة","absences":"الغيابات المؤكدة منسوبة لمصادرها أو: غير متوفر حتى الآن",
"lineups":"التشكيلة المتوقعة لكل فريق منسوبة لمصدرها مع التنبيه أنها غير رسمية، أو: غير متوفرة حتى الآن",
"tactical_home":"تحليل فني لأسلوب الفريق الأول","tactical_away":"تحليل فني لأسلوب الفريق الثاني","strengths_weaknesses":"نقاط القوة والضعف للفريقين",
"keys":["مفتاح فوز 1","مفتاح فوز 2","مفتاح فوز 3"],"prediction":"توقع تحليلي متزن مع نتيجة مرجحة وتبريرها، مستفيداً من نموذج الاحتمالات إن وجد"}`;
  const g = await gemini(env, KV, prompt, { sys: RP_SYS, json: true });
  const o = gjson(g.text); if (!o || !o.title) throw new Error('تعذر قراءة نص التقرير');
  const T = v => rpFlat(v, data.home.name, data.away.name).trim().slice(0, 3000);
  const sections = [
    { key: 'intro', h: 'مقدمة', type: 'analysis', body: T(o.intro) },
    { key: 'importance', h: 'أهمية المواجهة', type: 'analysis', body: T(o.importance) },
    { key: 'card', h: 'موعد المباراة والملعب', type: 'data' },
    { key: 'form', h: 'الفريقان قبل اللقاء', type: 'data', body: T(o.form_analysis) },
    { key: 'h2h', h: 'المواجهات المباشرة', type: 'data', body: T(o.h2h_note) },
    { key: 'players', h: 'أبرز اللاعبين', type: 'data', body: T(o.key_players) },
    { key: 'absences', h: 'الغيابات المؤكدة', type: 'sourced', body: T(o.absences) || 'غير متوفر حتى الآن.' },
    { key: 'lineups', h: 'التشكيلة المتوقعة (غير رسمية)', type: 'sourced', body: T(o.lineups) || 'غير متوفرة حتى الآن.' },
    { key: 'tactics', h: 'التحليل الفني', type: 'analysis', body: T(o.tactical_home) + '\n\n' + T(o.tactical_away) },
    { key: 'sw', h: 'نقاط القوة والضعف', type: 'analysis', body: T(o.strengths_weaknesses) },
    { key: 'keys', h: 'مفاتيح الفوز', type: 'analysis', list: (Array.isArray(o.keys) ? o.keys : []).slice(0, 5).map(T) },
    { key: 'prediction', h: 'التوقع التحليلي', type: 'analysis', body: T(o.prediction) }
  ];
  // صورة الغلاف: ملعب المضيف ← ملعب الضيف ← ملعب المباراة نفسه (صور ويكيميديا المرخّصة فقط، بلا أشخاص)
  let img = await rpImage(data.home.en);
  if (!img.image) img = await rpImage(data.away.en);
  if (!img.image && rawM && rawM.venue && rawM.venue.name_en) img = await rpVenueImage(rawM.venue.name_en);
  const now = new Date().toISOString(), day = data.kickoff.slice(0, 10);
  let slug = slugify(data.home.en) + '-vs-' + slugify(data.away.en) + '-' + day;
  const prev = exist ? JSON.parse((await KV.get('rp:' + exist)) || 'null') : null;
  if (prev) slug = prev.slug;
  const r = {
    slug, kind: 'match', phase: 'preview', title: T(o.title).slice(0, 160), seoTitle: T(o.seo_title).slice(0, 90), metaDesc: T(o.meta_description).slice(0, 200), summary: T(o.summary).slice(0, 400),
    sections, data, image: img.image, imageCredit: img.credit, sources: rpDedupe([{ title: 'بيانات المباراة والإحصائيات: tifo.elyoxe.com', url: 'https://tifo.elyoxe.com' }].concat(sources)),
    teams: [data.home.id, data.away.id], players: [].concat(data.home.keyPlayers, data.away.keyPlayers).map(p => p.id), importance: importance || 0,
    status: cfg.autoPublish || manual ? 'published' : 'review', at: prev ? prev.at : now, updated: now, checkedAt: now, model: g.model,
    history: ((prev && prev.history) || []).concat([{ at: now, what: prev ? 'إعادة توليد التقرير' : 'نشر تقرير ما قبل المباراة' }])
  };
  return rpSave(KV, r);
}

/* ---------- التقرير النهائي بعد صافرة النهاية ---------- */
async function rpMatchFinal(env, KV, slug) {
  const r = JSON.parse((await KV.get('rp:' + slug)) || 'null'); if (!r || r.kind !== 'match') return { skipped: 'غير موجود' };
  const m = await tifo('match/' + r.data.matchId + '.json');
  if (m.status !== 'finished' && m.status !== 'awarded') return { skipped: 'لم تنته' };
  const PN = (await playerNamesAr(env)).map || {}, pn = p => (p && (PN[p.id] || p.name)) || '';
  const facts = factsFromMatch(m, PN);
  const prompt = `انتهت المباراة. اكتب التقرير النهائي لـ AZ SPORT اعتماداً على هذه البيانات المؤكدة فقط:
${facts}

وللسياق، هذه كانت معاينة ما قبل المباراة (لا تكررها):
${(r.sections.find(s => s.key === 'prediction') || {}).body || ''}

أعد JSON: {"title":"عنوان نهائي جذاب يذكر النتيجة","seo_title":"أقل من 65 حرفاً","meta_description":"140-160 حرفاً","summary":"سطران",
"recap":"ملخص الأحداث بترتيبها الزمني","performance":"تحليل أداء الفريقين بالأرقام المتاحة","stars":"أبرز اللاعبين في المباراة","turning":"أهم ما حدث ونقاط التحول","prediction_check":"جملة تقارن التوقع السابق بما حدث"}`;
  const g = await gemini(env, KV, prompt, { sys: RP_SYS, json: true });
  const o = gjson(g.text); if (!o || !o.title) throw new Error('تعذر قراءة التقرير النهائي');
  const T = v => rpFlat(v, m.home.name_ar || m.home.name, m.away.name_ar || m.away.name).trim().slice(0, 3000), now = new Date().toISOString();
  const ev = (m.events || []).map(e => ({ min: e.minute + (e.added ? '+' + e.added : ''), type: e.type, team: e.team, player: pn(e.player), pid: e.player && e.player.id, assist: e.assist ? pn(e.assist) : '' }));
  const stats = []; const K = { BallPossesion: 'الاستحواذ %', expected_goals: 'الأهداف المتوقعة', total_shots: 'التسديدات', ShotsOnTarget: 'على المرمى', big_chance: 'فرص محققة', corners: 'الركنيات', fouls: 'الأخطاء' };
  for (const gr of m.stats || []) for (const it of gr.items || []) if (K[it.key] && !stats.some(s => s.k === K[it.key])) stats.push({ k: K[it.key], h: it.home, a: it.away });
  r.final = { score: m.score, ht: m.halftime_score, events: ev, stats, at: now,
    sections: [{ key: 'recap', h: 'ملخص الأحداث', type: 'data', body: T(o.recap) }, { key: 'performance', h: 'تحليل الأداء', type: 'analysis', body: T(o.performance) },
      { key: 'stars', h: 'أبرز اللاعبين', type: 'analysis', body: T(o.stars) }, { key: 'turning', h: 'أهم ما حدث في المواجهة', type: 'analysis', body: T(o.turning) }, { key: 'pcheck', h: 'التوقع والواقع', type: 'analysis', body: T(o.prediction_check) }] };
  r.preTitle = r.preTitle || r.title; r.title = T(o.title).slice(0, 160); r.seoTitle = T(o.seo_title).slice(0, 90); r.metaDesc = T(o.meta_description).slice(0, 200); r.summary = T(o.summary).slice(0, 400);
  r.phase = 'final'; r.updated = now; r.checkedAt = now; r.data.status = m.status;
  r.players = [...new Set((r.players || []).concat(ev.map(e => e.pid).filter(Boolean)))].slice(0, 40);
  r.history = (r.history || []).concat([{ at: now, what: 'تحويل التقرير إلى تقرير نهائي بعد صافرة النهاية' }]);
  return rpSave(KV, r);
}

/* ---------- تقرير اللاعب ---------- */
async function rpPlayerCandidates(env, cfg) {
  const now = Date.now(), out = [], ARAB = ARAB_SET;
  for (const c of cfg.comps.slice(0, 9)) {
    const fx = await fxCached(c, NOCTX).catch(() => null);
    for (const x of ((fx && fx.matches) || []).filter(x => x.status === 'finished' && now - Date.parse(x.kickoff_utc) < 40 * 3600e3 && now - Date.parse(x.kickoff_utc) > 2.5 * 3600e3)) {
      const m = await cached('rpm', String(x.id), 86400, () => tifo('match/' + x.id + '.json'), NOCTX).catch(() => null); if (!m) continue;
      const g = {}, a = {};
      for (const e of m.events || []) { if (/goal/.test(e.type) && e.type !== 'own_goal' && e.player) g[e.player.id] = (g[e.player.id] || 0) + 1; if (e.assist) a[e.assist.id] = (a[e.assist.id] || 0) + 1; }
      for (const k of ['home', 'away']) for (const p of ((m.lineups && m.lineups[k] && [].concat(m.lineups[k].starters || [], m.lineups[k].subs || [])) || [])) {
        const rt = +p.rating || 0, gg = g[p.id] || 0, aa = a[p.id] || 0, arab = ARAB.has(nkey(p.name));
        const score = rt * 2 + gg * 4 + aa * 2.5 + (arab ? 4 : 0) + (RP_W[c] || 4) / 2;
        if (rt >= 8 || gg >= 2 || (arab && (gg || aa || rt >= 7.4))) out.push({ id: p.id, name: p.name, team: m[k].id, teamName: m[k].name_ar || m[k].name, matchId: m.id, comp: c, rating: rt, goals: gg, assists: aa, arab, score });
      }
    }
  }
  return out.sort((a, b) => b.score - a.score);
}
async function rpPlayerReport(env, KV, cand, manual) {
  const cfg = await rpCfg(KV), PN = (await playerNamesAr(env)).map || {};
  const p = await fetchPlayer(String(cand.id));
  if (!p || !p.name) throw new Error('بيانات اللاعب غير متاحة');
  const nm = await cached('nm', 'all', 86400, fetchNames, NOCTX).catch(() => ({ teams: {} })), tn = id => ((nm.teams || {})[id] || [])[1] || '';
  const name = PN[p.id] || p.name, team = tn(p.team) || cand.teamName || '';
  const wd = await cached('wdp2', encodeURIComponent(p.name.toLowerCase() + '|' + (p.dob || '')), 2592000, () => wdPlayerByName(p.name, p.dob || ''), NOCTX).catch(() => null);
  let match = null;
  if (cand.matchId) {
    const m = await cached('rpm', String(cand.matchId), 86400, () => tifo('match/' + cand.matchId + '.json'), NOCTX).catch(() => null);
    if (m) match = { id: m.id, home: m.home.name_ar || m.home.name, away: m.away.name_ar || m.away.name, score: m.score ? m.score.home + '-' + m.score.away : '', comp: m.comp_name_ar || '', rating: cand.rating || null, goals: cand.goals || 0, assists: cand.assists || 0, date: m.kickoff_utc };
  }
  const age = p.dob ? Math.floor((Date.now() - Date.parse(p.dob)) / 31557600000) : null;
  // الأرقام من سجل مبارياته الفعلي (كل البطولات) + أرقامه في الدوري من قوائم البطولة
  const log = (p.matches || []).filter(x => x.minutes > 0), rated = log.filter(x => x.rating);
  const agg = { n: log.length, goals: log.reduce((a, x) => a + (x.goals || 0), 0), assists: log.reduce((a, x) => a + (x.assists || 0), 0), minutes: log.reduce((a, x) => a + (x.minutes || 0), 0), rating: rated.length ? +(rated.reduce((a, x) => a + x.rating, 0) / rated.length).toFixed(2) : null };
  const CM = await classMaps().catch(() => ({ team: {} })), lc = CM.team && CM.team[p.team];
  let league = null;
  if (lc) { const pl = await cached('pl', String(lc), 21600, () => fetchPlayers(String(lc)), NOCTX).catch(() => null); const f = k => ((((pl && pl.lists) || {})[k]) || []).find(r => r.id === p.id); const g = f('goals'), a = f('assists'); if (g || a) league = { comp: lc, goals: g ? g.value : null, assists: a ? a.value : null, matches: (g || a).matches, minutes: (g || a).minutes }; }
  const recent = log.slice(0, 5).map(x => ({ id: x.match, date: x.date, opp: tn(x.opp) || '', res: x.for > x.against ? 'W' : x.for < x.against ? 'L' : 'D', score: x.for + '-' + x.against, goals: x.goals || 0, assists: x.assists || 0, rating: x.rating || null, minutes: x.minutes }));
  const L = [`اللاعب: ${name}${team ? ' — لاعب ' + team : ''}${age ? '، ' + age + ' عاماً' : ''}${wd && wd.nationality ? '، الجنسية: ' + wd.nationality : ''}${p.position ? '، المركز: ' + p.position : ''}`,
    `آخر ${agg.n} مباريات في كل البطولات: ${agg.goals} أهداف، ${agg.assists} تمريرات حاسمة، ${agg.minutes} دقيقة${agg.rating ? '، متوسط التقييم ' + agg.rating : ''}`];
  if (league) L.push(`في الدوري هذا الموسم: ${league.goals != null ? league.goals + ' أهداف' : ''}${league.assists != null ? '، ' + league.assists + ' تمريرات حاسمة' : ''} في ${league.matches} مباراة (${league.minutes} دقيقة)`);
  L.push('آخر مبارياته: ' + recent.map(x => `ضد ${x.opp} (${x.res === 'W' ? 'فوز' : x.res === 'L' ? 'خسارة' : 'تعادل'} ${x.score})${x.goals ? ' سجل ' + x.goals : ''}${x.assists ? ' وصنع ' + x.assists : ''}${x.rating ? ' تقييم ' + x.rating : ''}`).join('، '));
  if (match) L.push(`آخر مباراة: ${match.home} ${match.score} ${match.away} (${match.comp}) — سجل ${match.goals} وصنع ${match.assists}${match.rating ? ' وتقييمه ' + match.rating : ''}`);
  const ctxF = await contextFacts(env, [{ kind: 'team', id: p.team }], PN).catch(() => []);
  let research = '', sources = [];
  if (cfg.grounding) {
    try { const g = await gemini(env, KV, `ابحث في أخبار آخر 7 أيام الموثوقة عن لاعب كرة القدم ${p.name} (${team}). اكتب بالعربية نقاطاً قصيرة فقط عن: إصابة مؤكدة، عودة من إصابة، انتقال موثوق، تصريح مهم — مع اسم المصدر لكل نقطة. إن لم تجد شيئاً مؤكداً اكتب: لا جديد مؤكد.`, { search: true, temp: 0.2 }); research = g.text.slice(0, 2000); sources = g.sources.slice(0, 6); } catch (e) { await rpLog(KV, 'warn', 'بحث اللاعب: ' + e.message); }
  }
  const prompt = `اكتب تقرير لاعب لـ AZ SPORT بزاوية واضحة (أداء لافت، تطور المستوى، تأثير تكتيكي...).
بيانات مؤكدة:
${L.join('\n')}
${ctxF.join('\n')}

بحث الأخبار (يُنسب لمصدره):
${research || 'لا يوجد'}

أعد JSON: {"title":"عنوان جذاب دقيق","seo_title":"أقل من 65 حرفاً","meta_description":"140-160 حرفاً","summary":"سطران","angle":"زاوية التقرير بكلمتين",
"intro":"مقدمة 3 جمل","performance":"أداؤه في آخر مباراة أو الأخيرة بالأرقام المعطاة","season":"قراءة أرقامه في آخر مبارياته وفي الدوري (استخدم الأرقام كما هي ونسبتها الصحيحة)","tactical":"تأثيره التكتيكي ودوره في الفريق (تحليل)","news":"المستجدات المؤكدة منسوبة لمصادرها أو فارغ","outlook":"خلاصة وما ينتظره"}`;
  const g = await gemini(env, KV, prompt, { sys: RP_SYS, json: true });
  const o = gjson(g.text); if (!o || !o.title) throw new Error('تعذر قراءة تقرير اللاعب');
  const T = v => rpFlat(v).trim().slice(0, 3000), now = new Date().toISOString();
  const sections = [{ key: 'intro', h: 'مقدمة', type: 'analysis', body: T(o.intro) }, { key: 'pstats', h: 'لغة الأرقام', type: 'data', body: T(o.season) },
    { key: 'perf', h: 'الأداء الأخير', type: 'data', body: T(o.performance) }, { key: 'tactical', h: 'التأثير التكتيكي', type: 'analysis', body: T(o.tactical) }];
  if (T(o.news) && !/لا جديد/.test(o.news)) sections.push({ key: 'news', h: 'المستجدات', type: 'sourced', body: T(o.news) });
  sections.push({ key: 'outlook', h: 'الخلاصة', type: 'analysis', body: T(o.outlook) });
  const r = { slug: slugify(p.name) + '-' + slugify(o.angle ? 'report' : 'report') + '-' + uaeDay(), kind: 'player', phase: 'player', title: T(o.title).slice(0, 160), seoTitle: T(o.seo_title).slice(0, 90), metaDesc: T(o.meta_description).slice(0, 200), summary: T(o.summary).slice(0, 400),
    sections, data: { player: { id: p.id, name, en: p.name, team: p.team, teamName: team, position: p.position, age, nationality: wd && wd.nationality || '', agg, league, recent }, match, comp: cand.comp || lc || null },
    image: wd && wd.image ? String(wd.image).replace(/\?width=\d+/, '?width=960') : null, imageCredit: wd && wd.image ? 'Wikimedia Commons' : '', sources: [{ title: 'إحصائيات اللاعب: tifo.elyoxe.com', url: 'https://tifo.elyoxe.com' }, { title: 'المعلومات الشخصية: Wikidata', url: 'https://www.wikidata.org' }].concat(rpDedupe(sources)),
    teams: [p.team].filter(Boolean), players: [p.id], importance: cand.score || 0, status: cfg.autoPublish || manual ? 'published' : 'review', at: now, updated: now, checkedAt: now, model: g.model, history: [{ at: now, what: 'نشر تقرير اللاعب' }] };
  if (await KV.get('rp:' + r.slug)) r.slug += '-' + Date.now().toString(36).slice(-4);
  await KV.put('rp:p:' + p.id, r.slug, { expirationTtl: 6 * 86400 });
  return rpSave(KV, r);
}

/* ---------- اختيار مباريات اليوم ---------- */
/* مسح المباريات على دفعات صغيرة: كل دورة تقرأ 4 بطولات فقط (طلبان لكل بطولة) وتحفظ الخلاصة في المخزن،
   حتى لا تتجاوز الدورة حد الطلبات الفرعية (كان المسح الكامل يستهلك الحد قبل كتابة أي تقرير). */
async function rpScan(KV, cfg, per = 4) {
  const S = JSON.parse((await KV.get('rp:scan')) || '{"c":{},"i":0,"pc":[],"seen":[]}'), now = Date.now();
  const comps = cfg.comps, out = { comps: [], matches: 0 };
  for (let k = 0; k < Math.min(per, comps.length); k++) {
    const c = comps[(S.i + k) % comps.length];
    try {
      const fx = await tifo(`comp/${c}/fixtures.json`);
      const st = await tifo(`comp/${c}/standings.json`).catch(() => null);
      const rank = {}; ((st && st.groups) || []).forEach(g => (g.rows || []).forEach(r => { if (r.team) rank[r.team.id] = r.rank; }));
      const ms = (fx.matches || []).filter(m => { const t = Date.parse(m.kickoff_utc); return t > now - 44 * 3600e3 && t < now + 40 * 3600e3; })
        .map(m => ({ id: m.id, k: m.kickoff_utc, s: m.status, h: m.home.id, a: m.away.id, hn: m.home.name_ar || m.home.name, an: m.away.name_ar || m.away.name, rh: rank[m.home.id] || 0, ra: rank[m.away.id] || 0 }));
      S.c[c] = { at: now, ms }; out.comps.push(c); out.matches += ms.length;
    } catch (e) { out.err = (out.err || '') + c + ':' + e.message + ' '; }
  }
  S.i = (S.i + per) % Math.max(1, comps.length);
  // مرشحو تقارير اللاعبين: نقرأ حتى 3 مباريات منتهية جديدة في كل دورة
  let budget = 3; const seen = new Set(S.seen || []);
  for (const [c, v] of Object.entries(S.c)) for (const m of v.ms) {
    if (budget <= 0) break; const t = Date.parse(m.k);
    if (m.s !== 'finished' || seen.has(m.id) || now - t > 40 * 3600e3 || now - t < 2.5 * 3600e3) continue;
    budget--; seen.add(m.id);
    const d = await tifo('match/' + m.id + '.json').catch(() => null); if (!d) continue;
    const g = {}, a = {};
    for (const e of d.events || []) { if (/goal/.test(e.type) && e.type !== 'own_goal' && e.player) g[e.player.id] = (g[e.player.id] || 0) + 1; if (e.assist) a[e.assist.id] = (a[e.assist.id] || 0) + 1; }
    for (const side of ['home', 'away']) for (const p of ((d.lineups && d.lineups[side] && [].concat(d.lineups[side].starters || [], d.lineups[side].subs || [])) || [])) {
      const rt = +p.rating || 0, gg = g[p.id] || 0, aa = a[p.id] || 0, arab = ARAB_SET.has(nkey(p.name));
      if (rt >= 8 || gg >= 2 || (arab && (gg || aa || rt >= 7.4))) S.pc.push({ id: p.id, name: p.name, team: d[side].id, teamName: d[side].name_ar || d[side].name, matchId: d.id, comp: +c, rating: rt, goals: gg, assists: aa, arab, at: t, score: rt * 2 + gg * 4 + aa * 2.5 + (arab ? 4 : 0) + (RP_W[c] || 4) / 2 });
    }
  }
  S.seen = [...seen].slice(-300); S.pc = S.pc.filter(x => now - x.at < 44 * 3600e3).slice(-80);
  await KV.put('rp:scan', JSON.stringify(S));
  return out;
}
async function rpCandidates(env, cfg) {
  const S = JSON.parse((await env.ARTICLES.get('rp:scan')) || '{"c":{}}'), now = Date.now(), out = [], isDerby = (a, b) => DERBIES.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  for (const c of cfg.comps) for (const m of ((S.c[c] || {}).ms || [])) {
    const t = Date.parse(m.k); if (!(t > now + 15 * 60e3 && t < now + 30 * 3600e3) || m.s !== 'scheduled') continue;
    const rh = m.rh || 14, ra = m.ra || 14;
    out.push({ id: m.id, comp: c, kickoff: m.k, home: m.hn, away: m.an, score: (RP_W[c] || 4) + (isDerby(m.h, m.a) ? 14 : 0) + Math.max(0, 12 - rh) + Math.max(0, 12 - ra) });
  }
  for (const id of cfg.picks || []) { const i = out.findIndex(x => String(x.id) === String(id)); if (i >= 0) out[i].score += 1000; }
  return out.sort((a, b) => b.score - a.score);
}
async function rpPlayerCandidatesKV(KV) {
  const S = JSON.parse((await KV.get('rp:scan')) || '{"pc":[]}');
  return (S.pc || []).slice().sort((a, b) => b.score - a.score);
}

// الدورة المجدولة (كل ساعة): تقرير معاينة واحد على الأكثر + تقرير نهائي + تقرير لاعب عند الحاجة
async function reportsCron(env, ctx, force) {
  const KV = env.ARTICLES; if (!KV) return { error: 'لا يوجد مخزن' };
  if (!gemKey(env)) return { skipped: 'مفتاح Gemini غير مضاف' };
  if (!(await dbLock(env, 'rp', 600))) return { skipped: 'دورة أخرى قيد التشغيل' };
  const cfg = await rpCfg(KV), done = [];
  try {
    if (!cfg.auto && !force) return { skipped: 'التوليد المجدول متوقف' };
    const scan = await rpScan(KV, cfg).catch(e => ({ err: e.message }));
    const idx = await rpIndex(KV), day = uaeDay();
    let job = false; // مهمة ثقيلة واحدة فقط في كل دورة (نهائي ← معاينة ← لاعب)
    // 1) التقرير النهائي لمباراة انتهت
    for (const x of idx.filter(x => x.kind === 'match' && x.phase === 'preview' && x.kickoff && Date.now() - Date.parse(x.kickoff) > 2.2 * 3600e3 && Date.now() - Date.parse(x.kickoff) < 4 * 86400e3).slice(0, 1)) {
      job = true;
      try { const r = await rpMatchFinal(env, KV, x.slug); done.push({ final: x.slug, r: r.skipped || 'ok' }); } catch (e) { await rpLog(KV, 'error', 'نهائي ' + x.slug + ': ' + e.message); }
    }
    // 2) معاينة أهم مباراة قادمة (حتى الحد اليومي)
    const cands = job ? [] : await rpCandidates(env, cfg);
    if (!job) {
      const madeToday = idx.filter(x => x.kind === 'match' && x.kickoff && uaeDay(Date.parse(x.kickoff)) === day).length;
      for (const c of cands) {
        if (uaeDay(Date.parse(c.kickoff)) === day && madeToday >= cfg.matchPerDay && c.score < 1000) continue;
        if (c.score < 16) continue;
        if (await KV.get('rp:m:' + c.id)) continue;
        job = true;
        try { const r = await rpMatchPreview(env, KV, c.id, c.score); done.push({ preview: r.slug, status: r.status }); } catch (e) { await rpLog(KV, 'error', 'معاينة ' + c.home + ' × ' + c.away + ': ' + e.message); }
        break;
      }
    }
    // 3) تقرير لاعب
    if (!job) {
      const pToday = idx.filter(x => x.kind === 'player' && uaeDay(Date.parse(x.at)) === day).length;
      if (pToday < cfg.playerPerDay) for (const c of await rpPlayerCandidatesKV(KV)) {
        if (await KV.get('rp:p:' + c.id)) continue; job = true;
        try { const r = await rpPlayerReport(env, KV, c); done.push({ player: r.slug }); } catch (e) { await rpLog(KV, 'error', 'لاعب ' + c.name + ': ' + e.message); }
        break;
      }
    }
    if (scan.err) await rpLog(KV, 'error', 'المسح: ' + scan.err);
    if (!done.length) await rpLog(KV, 'idle', 'مسح ' + (scan.comps || []).length + ' بطولات، ' + cands.length + ' مباراة مرشحة — لا مهمة جديدة الآن');
    if (done.length) await rpLog(KV, 'run', JSON.stringify(done).slice(0, 280));
    return { ok: true, done };
  } catch (e) { await rpLog(KV, 'error', 'الدورة: ' + e.message); return { error: e.message }; }
  finally { await dbUnlock(env, 'rp'); }
}

/* ---------- واجهات عامة ---------- */
async function reportsPublic(url, env) {
  const KV = env.ARTICLES; if (!KV) return json({ reports: [] });
  if (url.pathname === '/report') {
    const s = (url.searchParams.get('slug') || '').slice(0, 120);
    const r = JSON.parse((await KV.get('rp:' + s)) || 'null');
    if (!r || r.status !== 'published') return json({ error: 'غير موجود' }, 404);
    delete r.model; delete r.manual; r.deskInfo = deskInfo(await desksCfg(KV), r.desk);
    const idx = (await rpIndex(KV)).filter(x => x.status === 'published' && x.slug !== r.slug);
    r.related = idx.filter(x => x.teams.some(t => r.teams.includes(t)) || (x.comp && x.comp === (r.data && r.data.comp))).slice(0, 4).map(x => ({ slug: x.slug, title: x.title, image: x.image, kind: x.kind, at: x.at }));
    return json(r, 200, 60);
  }
  const P = k => url.searchParams.get(k) || '';
  let L = (await rpIndex(KV)).filter(x => x.status === 'published');
  if (P('pinned') === '1') L = L.filter(x => x.pinned).sort((a, b) => (b.importance || 0) - (a.importance || 0));
  if (P('kind')) L = L.filter(x => x.kind === P('kind'));
  if (P('comp')) L = L.filter(x => String(x.comp) === P('comp'));
  if (P('team')) L = L.filter(x => (x.teams || []).map(String).includes(P('team')));
  if (P('player')) L = L.filter(x => (x.players || []).map(String).includes(P('player')) || String(x.playerId) === P('player'));
  if (P('match')) L = L.filter(x => String(x.matchId) === P('match'));
  if (P('date')) L = L.filter(x => uaeDay(Date.parse(x.kickoff || x.at)) === P('date'));
  if (P('q')) { const q = arN(P('q')); L = L.filter(x => arN(x.title + ' ' + x.summary + ' ' + x.compName).includes(q)); }
  if (P('sort') === 'importance') L = L.slice().sort((a, b) => (b.importance || 0) - (a.importance || 0));
  if (P('pin') === '1') L = L.filter(x => x.pinned).concat(L.filter(x => !x.pinned));   // صفحة التقارير: المثبّت أولاً
  const lim = Math.min(200, +P('limit') || 60);
  return json({ reports: L.slice(0, lim).map(x => { const y = { ...x }; delete y.verifyOk; delete y.status; return y; }), total: L.length }, 200, 60);
}

/* ---------- لوحة إدارة التقارير ---------- */
async function reportsAdmin(request, url, env, ctx) {
  const KV = env.ARTICLES, b = request.method === 'POST' ? await request.json().catch(() => ({})) : {}, p = url.pathname.replace('/admin/rp/', '');
  const S = v => String(v == null ? '' : v).replace(/<[^>]*>/g, '').trim();
  if (p === 'list') {
    const idx = await rpIndex(KV), day = uaeDay(), cfg = await rpCfg(KV);
    const count = f => idx.filter(f).length;
    let provider = 'متصل';
    try { await cached('rp-ping', day, 600, () => tifo('index.json').then(() => ({ ok: 1 })), ctx); } catch (e) { provider = 'غير متاح'; }
    const log = JSON.parse((await KV.get('rp:log')) || '[]');
    return json({ stats: { today: count(x => uaeDay(Date.parse(x.at)) === day), total: idx.length, match: count(x => x.kind === 'match'), player: count(x => x.kind === 'player'),
      drafts: count(x => x.status === 'draft'), published: count(x => x.status === 'published'), review: count(x => x.status === 'review' || !x.verifyOk), errors: log.filter(l => l.kind === 'error' && uaeDay(Date.parse(l.at)) === day).length,
      gemini: gemKey(env) ? 'المفتاح مضاف' : 'المفتاح غير مضاف', usage: +((await KV.get('rp:use:' + day)) || 0), provider }, cfg, log: log.slice(0, 20), list: idx.slice(0, 150),
      candidates: (await rpCandidates(env, cfg).catch(() => [])).slice(0, 25), players: await rpPlayerPool(env).catch(() => []) });
  }
  if (p === 'get') { const r = JSON.parse((await KV.get('rp:' + S(b.slug))) || 'null'); return r ? json(r) : json({ error: 'غير موجود' }, 404); }
  if (p === 'status') {
    const r = JSON.parse((await KV.get('rp:' + S(b.slug))) || 'null'); if (!r) return json({ error: 'غير موجود' }, 404);
    if (!['published', 'draft', 'archived', 'review'].includes(b.status)) return json({ error: 'حالة غير صحيحة' }, 400);
    r.status = b.status; r.manual = true; r.updated = new Date().toISOString(); r.history = (r.history || []).concat([{ at: r.updated, what: 'تغيير الحالة إلى ' + b.status }]);
    return json(await rpSave(KV, r));
  }
  if (p === 'save') {
    const r = JSON.parse((await KV.get('rp:' + S(b.slug))) || 'null'); if (!r) return json({ error: 'غير موجود' }, 404);
    if (b.title) r.title = S(b.title).slice(0, 160); if (b.summary != null) r.summary = S(b.summary).slice(0, 400);
    for (const s of [].concat(r.sections || [], (r.final && r.final.sections) || [])) if (b.sections && b.sections[s.key] != null) { if (s.list) s.list = S(b.sections[s.key]).split('\n').map(x => x.trim()).filter(Boolean).slice(0, 6); else s.body = S(b.sections[s.key]).slice(0, 4000); }
    r.manual = true; r.updated = new Date().toISOString(); r.history = (r.history || []).concat([{ at: r.updated, what: 'تعديل يدوي من المحرر' }]);
    return json(await rpSave(KV, r));
  }
  if (p === 'cfg') {
    const c = await rpCfg(KV), n = (v, a, z) => Math.max(a, Math.min(z, +v || 0));
    if (b.matchPerDay != null) c.matchPerDay = n(b.matchPerDay, 0, 10); if (b.playerPerDay != null) c.playerPerDay = n(b.playerPerDay, 0, 3);
    if (b.dailyCap != null) c.dailyCap = n(b.dailyCap, 5, 200);
    for (const k of ['auto', 'autoPublish', 'grounding']) if (b[k] != null) c[k] = !!b[k];
    if (Array.isArray(b.comps)) c.comps = b.comps.map(Number).filter(Boolean).slice(0, 30);
    if (Array.isArray(b.picks)) c.picks = b.picks.map(String).filter(x => /^\d+$/.test(x)).slice(0, 15);
    await KV.put('rp:cfg', JSON.stringify(c)); return json(c);
  }
  if (p === 'test') {
    try { const g = await gemini(env, KV, 'أجب بكلمة واحدة: جاهز', { temp: 0 }); return json({ ok: true, model: g.model, reply: g.text.slice(0, 40) }); } catch (e) { return json({ ok: false, error: e.message }, 502); }
  }
  if (p === 'gen') {
    try {
      if (b.match && /^\d+$/.test(String(b.match))) return json(await rpMatchPreview(env, KV, String(b.match), 50, true));
      if (b.player && /^\d+$/.test(String(b.player))) return json(await rpPlayerReport(env, KV, { id: +b.player, score: 30 }, true));
      if (b.final) return json(await rpMatchFinal(env, KV, S(b.final)));
      return json({ error: 'اختر مباراة أو لاعباً' }, 400);
    } catch (e) { await rpLog(KV, 'error', 'توليد يدوي: ' + e.message); return json({ error: e.message }, 502); }
  }
  if (p === 'regen') {
    const r = JSON.parse((await KV.get('rp:' + S(b.slug))) || 'null'); if (!r) return json({ error: 'غير موجود' }, 404);
    try {
      if (r.kind === 'match' && r.phase === 'final') return json(await rpMatchFinal(env, KV, r.slug));
      if (r.kind === 'match') return json(await rpMatchPreview(env, KV, String(r.data.matchId), r.importance, true));
      await KV.delete('rp:p:' + r.data.player.id); const n = await rpPlayerReport(env, KV, { id: r.data.player.id, matchId: r.data.match && r.data.match.id, score: r.importance }, true);
      r.status = 'archived'; await rpSave(KV, r); return json(n);
    } catch (e) { return json({ error: e.message }, 502); }
  }
  if (p === 'run') return json(await reportsCron(env, ctx, true));
  return json({ error: 'غير معروف' }, 404);
}

async function rpPlayerPool(env) {
  const PN = (await playerNamesAr(env)).map || {}, seen = {}, out = [];
  for (const c of [47, 87, 55, 54, 53, 536, 42]) {
    const pl = await cached('pl', String(c), 21600, () => fetchPlayers(String(c)), NOCTX).catch(() => null); if (!pl) continue;
    for (const r of [].concat(pl.lists.goals || [], pl.lists.assists || [], pl.rated || [])) if (r.id && !seen[r.id]) { seen[r.id] = 1; out.push({ id: r.id, name: PN[r.id] || r.name, en: r.name, team: (r.team && (r.team.name_ar || r.team.name)) || '' }); }
  }
  return out;
}
/* ---------- صفحة التقرير من الخادم (SEO) ---------- */
// (س) «أساطير ونجوم الكرة العالمية» /reports/stars: مرجع تقارير اللاعبين المثبّتة، بقائمة مُعدّة من الخادم لمحركات البحث
async function starsSSR(request, env, url) {
  const page = await env.ASSETS.fetch(new Request(url.origin + '/stars', request));
  if (page.status !== 200) return page;
  const L = (env.ARTICLES ? JSON.parse((await env.ARTICLES.get('rp:index')) || '[]') : []).filter(x => x.status === 'published' && x.pinned).sort((a, b) => (b.importance || 0) - (a.importance || 0));
  const canon = 'https://azsport.net/reports/stars';
  const ld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'أساطير ونجوم الكرة العالمية', url: canon, inLanguage: 'ar', description: 'مرجع AZ SPORT لأرقام أساطير ونجوم كرة القدم العالمية: كل الأهداف والتمريرات الحاسمة والألقاب والأرقام القياسية، محدّثة باستمرار.',
    mainEntity: { '@type': 'ItemList', numberOfItems: L.length, itemListElement: L.map((x, i) => ({ '@type': 'ListItem', position: i + 1, url: 'https://azsport.net/reports/' + encodeURIComponent(x.slug), name: x.title })) },
    breadcrumb: { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'الرئيسية', item: 'https://azsport.net/' }, { '@type': 'ListItem', position: 2, name: 'تقارير AZ SPORT', item: 'https://azsport.net/reports' }, { '@type': 'ListItem', position: 3, name: 'أساطير ونجوم الكرة العالمية', item: canon }] } };
  const body = '<ul class="st-ssr">' + L.map(x => '<li><a href="/reports/' + hx(encodeURIComponent(x.slug)) + '">' + hx(x.title) + '</a><p>' + hx(x.summary || '') + '</p></li>').join('') + '</ul>';
  const out = new HTMLRewriter().on('head', { element(e) { e.append('<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, '\\u003c') + '</script>', { html: true }); } })
    .on('#stGrid', { element(e) { e.setInnerContent(body, { html: true }); } }).transform(page);
  const h = new Headers(out.headers); h.set('Cache-Control', 'public, max-age=300'); h.delete('ETag');
  return new Response(out.body, { status: 200, headers: h });
}
async function reportSSR(request, env, url) {
  const slug = decodeURIComponent(url.pathname.replace(/^\/reports\/?/, '')).replace(/\/$/, '').slice(0, 120);
  if (slug === 'stars') return starsSSR(request, env, url);
  const page = await env.ASSETS.fetch(new Request(url.origin + (slug ? '/report' : '/reports'), request));
  if (!slug || page.status !== 200) return page;
  const r = env.ARTICLES ? JSON.parse((await env.ARTICLES.get('rp:' + slug)) || 'null') : null;
  if (!r || r.status !== 'published') return new Response(await page.text(), { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex' } });
  const canon = 'https://azsport.net/reports/' + r.slug, img = r.image || 'https://azsport.net/assets/img/og.jpg', title = rpSeoTitle(r), desc = r.metaDesc || r.summary || r.title;
  const ld = { '@context': 'https://schema.org', '@type': 'NewsArticle', headline: r.title, description: desc, image: [img], datePublished: r.at, dateModified: r.updated, mainEntityOfPage: canon, inLanguage: 'ar',
    author: { '@type': 'Organization', name: 'AZ SPORT', url: 'https://azsport.net' }, publisher: { '@type': 'Organization', name: 'AZ SPORT', logo: { '@type': 'ImageObject', url: 'https://azsport.net/assets/img/logo-wide.png' } } };
  if (r.kind === 'match' && r.data.venue) {   // (س) Search Console: «location» حقل إلزامي للحدث، فلا حدث بلا ملعب معروف؛ ومعه الحقول الاختيارية السبعة
    const hT = { '@type': 'SportsTeam', name: r.data.home.name, logo: r.data.home.logo || undefined }, aT = { '@type': 'SportsTeam', name: r.data.away.name, logo: r.data.away.logo || undefined };
    const end = r.data.kickoff ? new Date(Date.parse(r.data.kickoff) + 2 * 3600e3).toISOString() : undefined;
    ld.about = { '@type': 'SportsEvent', name: r.data.home.name + ' ضد ' + r.data.away.name, sport: 'كرة القدم', startDate: r.data.kickoff, endDate: end, eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      location: { '@type': 'Place', name: r.data.venue, address: r.data.venue }, homeTeam: hT, awayTeam: aT, performer: [hT, aT], description: desc, image: img,
      organizer: r.data.compName ? { '@type': 'SportsOrganization', name: r.data.compName } : undefined, url: canon };
  }
  const secs = [].concat((r.final && r.final.sections) || [], r.sections || []);
  const body = '<article class="rp-ssr"><h1>' + hx(r.title) + '</h1><p class="lede">' + hx(r.summary) + '</p>' + secs.map(s => '<h2>' + hx(s.h) + '</h2>' + (s.list ? '<ul>' + s.list.map(x => '<li>' + hx(x) + '</li>').join('') + '</ul>' : s.body ? s.body.split(/\n{2,}/).map(t => '<p>' + hx(t) + '</p>').join('') : '')).join('') + '</article>';
  const tags = `<meta name="description" content="${hx(desc)}"><link rel="canonical" href="${hx(canon)}"><meta property="og:title" content="${hx(title)}"><meta property="og:description" content="${hx(desc)}"><meta property="og:image" content="${hx(img)}"><meta property="og:url" content="${hx(canon)}"><meta property="og:type" content="article"><meta property="article:published_time" content="${hx(r.at)}"><meta property="article:modified_time" content="${hx(r.updated)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${hx(title)}"><meta name="twitter:description" content="${hx(desc)}"><meta name="twitter:image" content="${hx(img)}"><script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`;
  const out = new HTMLRewriter().on('title', { element(e) { e.setInnerContent(title); } }).on('head', { element(e) { e.append(tags, { html: true }); } })
    .on('#rpMain', { element(e) { e.setInnerContent(body, { html: true }); } }).transform(page);
  const h = new Headers(out.headers); h.set('Cache-Control', 'public, max-age=60'); h.delete('ETag');
  return new Response(out.body, { status: 200, headers: h });
}


/* =====================================================================
   توقعات الجماهير (fans.html)
   - تصويت زوار AZ SPORT: 1 (فوز المضيف) / X (تعادل) / 2 (فوز الضيف)، صوت واحد لكل جهاز أو حساب في كل مباراة،
     يُغلق عند صافرة البداية، وحد أعلى للأصوات من نفس الشبكة.
   - المؤشر الخارجي: نسب التوقع الإحصائي من API-Football (مرجع موثّق ومرخّص لدينا)، ويُعرض منفصلاً وباسم مصدره.
   ===================================================================== */
const FAN_ELITE = [1, 4, 6, 7, 2, 3, 39, 140, 135, 78, 61, 307, 233];
const FAN_TF = { 77: 1, 50: 4, 289: 6, 290: 7, 42: 2, 73: 3, 47: 39, 87: 140, 55: 135, 54: 78, 53: 61, 536: 307, 519: 233 };
let FAN_INIT = false;
async function fanDb(env) {
  if (!env.DB) throw new Error('قاعدة البيانات غير متاحة');
  if (!FAN_INIT) {
    await env.DB.batch([
      env.DB.prepare('CREATE TABLE IF NOT EXISTS fan_votes (mid TEXT, voter TEXT, pick TEXT, ip TEXT, reg INTEGER, ts INTEGER, PRIMARY KEY (mid, voter))'),
      env.DB.prepare('CREATE INDEX IF NOT EXISTS fan_votes_ip ON fan_votes(mid, ip)')
    ]);
    FAN_INIT = true;
  }
  return env.DB;
}
function fanLeague(c) { if (!c) return null; if (c.tifo != null) return FAN_TF[c.tifo] || null; return c.id != null && /^AF/.test(c.code || 'AF') ? c.id : null; }
async function fanDay(date, env, ctx) {
  const r = await matches(date, env, ctx); const d = await r.json().catch(() => ({}));
  const list = (d.matches || []).filter(m => FAN_ELITE.includes(fanLeague(m.competition)));
  list.forEach(m => { m._af = fanLeague(m.competition); m._date = date; });
  return list.sort((a, b) => FAN_ELITE.indexOf(a._af) - FAN_ELITE.indexOf(b._af) || (a.utcDate < b.utcDate ? -1 : 1)).slice(0, 14);
}
async function fanVoter(request, env) {
  const au = env.ARTICLES ? await authUser(request, env.ARTICLES).catch(() => null) : null;
  if (au) return { id: 'u:' + await sha('fan|' + au.email), reg: 1 };
  const dv = request.headers.get('X-Fan-Device') || '';
  return /^[a-f0-9-]{20,40}$/i.test(dv) ? { id: 'd:' + dv.toLowerCase(), reg: 0 } : null;
}
// رقم المباراة عند API-Football: مباشر إن كان المصدر API-Football، وإلا بالمطابقة مع قائمة اليوم المحفوظة
async function fanAfId(m, env) {
  if (/^af\d+$/.test(String(m.id))) return String(m.id).slice(2);
  if (!env.ARTICLES) return null;
  const k = await env.ARTICLES.get('afday:' + m._date, { type: 'json', cacheTtl: 300 }).catch(() => null);
  const cand = ((k && k.matches) || []).filter(c => (c.utcDate || '').slice(0, 16) === (m.utcDate || '').slice(0, 16) && c.competition && c.competition.id === m._af);
  if (cand.length === 1) return String(cand[0].id).replace(/^af/, '');
  const sc = c => Math.max(simSk(skAr(m.home.name), skEn(c.home.en || c.home.name)), simSk(skEn(m.home.en), skEn(c.home.en || c.home.name)));
  const best = cand.map(c => [sc(c), c]).sort((a, b) => b[0] - a[0])[0];
  return best && best[0] >= 0.6 ? String(best[1].id).replace(/^af/, '') : null;
}
async function fanExt(m, env, ctx) {
  if (!env.API_FOOTBALL_KEY) return null;
  const id = await fanAfId(m, env); if (!id) return null;
  const d = await cached('fanpred', id, 21600, async () => {
    const r = await afGet(env, '/predictions?fixture=' + id); const p = r[0] && r[0].predictions && r[0].predictions.percent;
    if (!p) return { none: true };
    const n = v => parseInt(String(v || '0'), 10) || 0;
    return { h: n(p.home), x: n(p.draw), a: n(p.away) };
  }, ctx);
  return d && !d.error && !d.none ? { h: d.h, x: d.x, a: d.a, src: 'API-Football', at: d.fetchedAt } : null;
}
async function fansList(request, url, env, ctx) {
  try {
    const t = today(), date = url.searchParams.get('date') || t;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ error: 'صيغة التاريخ غير صحيحة' }, 400);
    const db = await fanDb(env), list = await fanDay(date, env, ctx), vo = await fanVoter(request, env);
    const ids = list.map(m => String(m.id));
    const tally = {}, mine = {};
    if (ids.length) {
      const q = ids.map(() => '?').join(',');
      const rows = (await db.prepare(`SELECT mid, pick, COUNT(*) n FROM fan_votes WHERE mid IN (${q}) GROUP BY mid, pick`).bind(...ids).all()).results || [];
      rows.forEach(r => { (tally[r.mid] = tally[r.mid] || { 1: 0, X: 0, 2: 0 })[r.pick] = r.n; });
      if (vo) { const my = (await db.prepare(`SELECT mid, pick FROM fan_votes WHERE voter = ? AND mid IN (${q})`).bind(vo.id, ...ids).all()).results || []; my.forEach(r => { mine[r.mid] = r.pick; }); }
    }
    const ext = await Promise.all(list.map(m => fanExt(m, env, ctx).catch(() => null)));
    let crowdAll = {};
    try { const r = env.ASSETS ? await env.ASSETS.fetch(new Request(url.origin + '/data/fans-ext.json')) : null; if (r && r.ok) crowdAll = ((await r.json()) || {}).matches || {}; } catch (e) {}
    const out = list.map((m, i) => {
      const v = tally[m.id] || { 1: 0, X: 0, 2: 0 };
      return { id: m.id, utcDate: m.utcDate, status: m.status, minute: m.minute, competition: m.competition, home: m.home, away: m.away, score: m.score,
        open: m.status === 'SCHEDULED' && Date.parse(m.utcDate) > Date.now(), az: { 1: v[1], X: v.X, 2: v[2], n: v[1] + v.X + v[2] }, mine: mine[m.id] || null, ext: ext[i], crowd: crowdAll[m.id] ? { h: crowdAll[m.id].h, x: crowdAll[m.id].x, a: crowdAll[m.id].a, n: crowdAll[m.id].n, url: crowdAll[m.id].url, at: crowdAll[m.id].at, src: 'Sofascore' } : null };
    });
    return json({ date, matches: out, at: new Date().toISOString() });
  } catch (e) { return json({ error: 'تعذّر جلب التوقعات الآن' }, 500); }
}
async function fansVote(request, env, ctx) {
  try {
    const b = await request.json().catch(() => ({}));
    const mid = String(b.mid || ''), pick = String(b.pick || ''), date = String(b.date || '');
    if (!/^[\w-]{1,40}$/.test(mid) || !['1', 'X', '2'].includes(pick) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ error: 'طلب غير صالح' }, 400);
    const vo = await fanVoter(request, env); if (!vo) return json({ error: 'تعذّر التعرف على جهازك، حدّث الصفحة وحاول مجدداً' }, 400);
    const m = (await fanDay(date, env, ctx)).find(x => String(x.id) === mid);
    if (!m) return json({ error: 'المباراة غير متاحة للتصويت' }, 404);
    if (!(m.status === 'SCHEDULED' && Date.parse(m.utcDate) > Date.now())) return json({ error: 'أُغلق التصويت مع صافرة البداية' }, 409);
    const db = await fanDb(env), ip = await sha('fanip|' + (request.headers.get('CF-Connecting-IP') || 'x'));
    const prev = await db.prepare('SELECT pick FROM fan_votes WHERE mid = ? AND voter = ?').bind(mid, vo.id).first();
    if (!prev) {
      const c = await db.prepare('SELECT COUNT(*) n FROM fan_votes WHERE mid = ? AND ip = ?').bind(mid, ip).first();
      if (c && c.n >= 8) return json({ error: 'وصلت الأصوات من شبكتك للحد المسموح في هذه المباراة' }, 429);
    }
    await db.prepare('INSERT INTO fan_votes (mid, voter, pick, ip, reg, ts) VALUES (?,?,?,?,?,?) ON CONFLICT(mid, voter) DO UPDATE SET pick = excluded.pick, ts = excluded.ts').bind(mid, vo.id, pick, ip, vo.reg, Date.now()).run();
    const rows = (await db.prepare('SELECT pick, COUNT(*) n FROM fan_votes WHERE mid = ? GROUP BY pick').bind(mid).all()).results || [];
    const v = { 1: 0, X: 0, 2: 0 }; rows.forEach(r => { v[r.pick] = r.n; });
    return json({ ok: true, mine: pick, az: { 1: v[1], X: v.X, 2: v[2], n: v[1] + v.X + v[2] } });
  } catch (e) { return json({ error: 'تعذّر حفظ صوتك الآن' }, 500); }
}
