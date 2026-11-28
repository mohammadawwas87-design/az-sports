/**
 * AZ SPORTS — الخزنة الوسيطة (Cloudflare Worker)
 *
 * تسأل مزوّدي البيانات بنفسها، تحفظ الجواب مؤقتاً، وكل زوار الموقع يقرأون منها.
 * المفاتيح لا تُكتب هنا أبداً، بل توضع في Cloudflare كـ "Secret":
 *   API_FOOTBALL_KEY   ← المصدر الرئيسي (كل دوريات العالم، 100 طلب يومياً)
 *   FOOTBALL_DATA_KEY  ← اختياري: احتياطي + تحديث كل دقيقة للدوريات الكبرى
 *
 *   GET /matches?date=2026-11-28   → مباريات ذلك اليوم (بتوقيت مكة)
 *   GET /health                    → فحص أن الخزنة تعمل والمفاتيح موجودة
 */

const AF_BASE = 'https://v3.football.api-sports.io';
const FD_BASE = 'https://api.football-data.org/v4';
const TZ = 'Asia/Riyadh';          // اليوم يُحسب بتوقيت مكة (UTC+3)
const TZ_OFFSET_H = 3;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return cors(new Response(null, { status: 204 }));

    if (url.pathname === '/health') {
      return json({ ok: true, apiFootballKey: Boolean(env.API_FOOTBALL_KEY), footballDataKey: Boolean(env.FOOTBALL_DATA_KEY) });
    }

    if (url.pathname === '/matches') {
      const date = url.searchParams.get('date') || today();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ error: 'صيغة التاريخ غير صحيحة' }, 400);
      if (!env.API_FOOTBALL_KEY && !env.FOOTBALL_DATA_KEY) return json({ error: 'لا يوجد مفتاح في إعدادات Cloudflare' }, 500);
      return matches(date, env, ctx);
    }

    return json({ error: 'غير موجود' }, 404);
  }
};

/* ---------- التجميع ---------- */
async function matches(date, env, ctx) {
  const t = today();
  const [af, fd] = await Promise.all([
    env.API_FOOTBALL_KEY ? cached('af', date, ttlAF(date, t), () => fetchAF(date, env), ctx) : null,
    env.FOOTBALL_DATA_KEY ? cached('fd', date, ttlFD(date, t), () => fetchFD(date, env), ctx) : null
  ]);

  let list, source;
  if (af && af.matches) {
    list = af.matches; source = 'API-Football';
    if (fd && fd.matches && date === t) { overlay(list, fd.matches); source += ' + football-data.org'; }
  } else if (fd && fd.matches) {
    list = fd.matches; source = 'football-data.org';
  } else {
    return json({ error: 'تعذّر الوصول للمزوّدين', detail: (af && af.error) || (fd && fd.error) || '' }, 502);
  }

  return json({ date, fetchedAt: (af && af.fetchedAt) || fd.fetchedAt, source, matches: list }, 200, date === t ? 60 : 600);
}

// كل 100 طلب في اليوم: اليوم الحالي كل 20 دقيقة (72 طلباً كحد أقصى)، الأيام الأخرى نادراً
function ttlAF(date, t) { return date === t ? 1200 : date < t ? 43200 : 21600; }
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

async function fetchAF(date, env) {
  const res = await fetch(`${AF_BASE}/fixtures?date=${date}&timezone=${encodeURIComponent(TZ)}`, {
    headers: { 'x-apisports-key': env.API_FOOTBALL_KEY }
  });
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
      home: { name: x.teams.home.name, crest: x.teams.home.logo },
      away: { name: x.teams.away.name, crest: x.teams.away.logo },
      score: { home: x.goals.home, away: x.goals.away }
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
  for (const m of fdList) idx.set(m.utcDate.slice(0, 16) + '|' + word(m.home.name), m);
  for (const m of afList) {
    const f = idx.get(m.utcDate.slice(0, 16) + '|' + word(m.home.name));
    if (!f || f.score.home == null) continue;
    m.score = f.score; m.status = f.status; if (f.minute != null) m.minute = f.minute;
  }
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
function json(obj, status = 200, maxAge = 0) {
  const h = { 'Content-Type': 'application/json; charset=utf-8' };
  if (maxAge) h['Cache-Control'] = `public, max-age=${maxAge}`;
  return cors(new Response(JSON.stringify(obj), { status, headers: h }));
}
function cors(res) {
  const r = new Response(res.body, res);
  r.headers.set('Access-Control-Allow-Origin', '*');
  r.headers.set('Access-Control-Allow-Methods', 'GET, OPTIONS');
  return r;
}
