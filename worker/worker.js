/**
 * AZ SPORTS — الخزنة الوسيطة (Cloudflare Worker)
 *
 * تسأل مزوّد البيانات بنفسها، تحفظ الجواب مؤقتاً، وكل زوار الموقع يقرأون منها.
 * المفاتيح لا تُكتب هنا أبداً: توضع في Cloudflare كـ "Secret" باسم FOOTBALL_DATA_KEY.
 *
 * الاستخدام من الموقع:
 *   GET /matches?date=2026-11-28   → مباريات اليوم المطلوب (مع يوم قبله وبعده لتغطية فرق التوقيت)
 *   GET /health                    → فحص أن الخزنة تعمل وأن المفتاح موجود
 */

const FD_BASE = 'https://api.football-data.org/v4';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') return cors(new Response(null, { status: 204 }));

    if (url.pathname === '/health') {
      return json({ ok: true, footballDataKey: Boolean(env.FOOTBALL_DATA_KEY) });
    }

    if (url.pathname === '/matches') {
      const date = url.searchParams.get('date') || today();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ error: 'صيغة التاريخ غير صحيحة' }, 400);
      if (!env.FOOTBALL_DATA_KEY) return json({ error: 'المفتاح غير مضاف في إعدادات Cloudflare' }, 500);
      return cachedMatches(date, env, ctx);
    }

    return json({ error: 'غير موجود' }, 404);
  }
};

async function cachedMatches(date, env, ctx) {
  const cache = caches.default;
  const cacheKey = new Request('https://az-sports-cache/matches/' + date);
  const hit = await cache.match(cacheKey);
  if (hit) return cors(hit);

  const from = shift(date, -1), to = shift(date, 1);
  const res = await fetch(`${FD_BASE}/matches?dateFrom=${from}&dateTo=${to}`, {
    headers: { 'X-Auth-Token': env.FOOTBALL_DATA_KEY }
  });

  if (!res.ok) {
    const text = await res.text();
    return json({ error: 'المزوّد رفض الطلب', status: res.status, detail: text.slice(0, 300) }, 502);
  }

  const data = await res.json();
  const matches = (data.matches || []).map(m => ({
    id: m.id,
    utcDate: m.utcDate,
    status: m.status,
    minute: m.minute ?? null,
    competition: { code: m.competition?.code, name: m.competition?.name, emblem: m.competition?.emblem },
    home: { name: m.homeTeam?.name, short: m.homeTeam?.shortName, crest: m.homeTeam?.crest },
    away: { name: m.awayTeam?.name, short: m.awayTeam?.shortName, crest: m.awayTeam?.crest },
    score: { home: m.score?.fullTime?.home ?? null, away: m.score?.fullTime?.away ?? null }
  }));

  // مدة الحفظ: اليوم الحالي يتحدث كل دقيقة، الماضي كل ساعة، المستقبل كل نصف ساعة
  const t = today();
  const ttl = date === t ? 60 : date < t ? 3600 : 1800;
  const body = JSON.stringify({ date, fetchedAt: new Date().toISOString(), source: 'football-data.org', matches });
  const response = new Response(body, {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': `public, max-age=${ttl}` }
  });
  ctx.waitUntil(cache.put(cacheKey, response.clone()));
  return cors(response);
}

function today() { return new Date().toISOString().slice(0, 10); }
function shift(d, days) {
  const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + days); return x.toISOString().slice(0, 10);
}
function json(obj, status = 200) {
  return cors(new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } }));
}
function cors(res) {
  const r = new Response(res.body, res);
  r.headers.set('Access-Control-Allow-Origin', '*');
  r.headers.set('Access-Control-Allow-Methods', 'GET, OPTIONS');
  return r;
}
