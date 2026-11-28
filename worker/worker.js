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
 *   GET /health                   → فحص أن الخزنة تعمل والمفاتيح موجودة
 *
 * شرط تيفو: رابط ظاهر إلى tifo.elyoxe.com قرب بياناتهم، وعدم الطلب أسرع من كل 10 ثوانٍ.
 */

const AF_BASE = 'https://v3.football.api-sports.io';
const FD_BASE = 'https://api.football-data.org/v4';
const TSDB_BASE = 'https://www.thesportsdb.com/api/v1/json/123';  // المفتاح العام المجاني
const TIFO = 'https://tifo.elyoxe.com/v1';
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
      const d = await cached('pl', comp, 21600, () => fetchPlayers(comp), ctx);
      return d.error ? json(d, 502) : json(d, 200, 1800);
    }

    if (url.pathname === '/player') {
      const id = url.searchParams.get('id');
      if (!/^\d+$/.test(id || '')) return json({ error: 'رقم اللاعب غير صحيح' }, 400);
      const d = await cached('py', id, 21600, () => fetchPlayer(id), ctx);
      return d.error ? json(d, 502) : json(d, 200, 1800);
    }

    if (url.pathname === '/names') {
      const d = await cached('nm', 'all', 86400, fetchNames, ctx);
      return d.error ? json(d, 502) : json(d, 200, 43200);
    }

    return json({ error: 'غير موجود' }, 404);
  }
};

/* ---------- تيفو: الأخبار واللاعبون والأسماء العربية ---------- */
async function tifo(path) {
  const r = await fetch(`${TIFO}/${path}`, { headers: { 'User-Agent': 'AZ-SPORTS (+https://mohammadawwas87-design.github.io/az-sports/)' } });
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
    minutes: p.minutes, rating: p.rating, goals: p.goals, assists: p.assists, shots: p.shots, chances: p.chances_created, matches, credit: 'tifo.elyoxe.com' };
}

async function fetchNames() {
  const d = await tifo('teams.json');
  const teams = {};
  for (const [id, t] of Object.entries(d.teams || {})) if (t.name_ar && t.name && t.name !== 'TBC') teams[id] = [t.name, t.name_ar, t.logo];
  return { generated: d.generated, credit: 'tifo.elyoxe.com', teams };
}

/* ---------- صفحة المباراة (API-Football) ---------- */
async function matchDetails(id, env, ctx) {
  const cache = caches.default;
  const key = new Request('https://az-sports-cache/m/' + id);
  const hit = await cache.match(key);
  if (hit) return cors(new Response(hit.body, hit));
  const res = await fetch(`${AF_BASE}/fixtures?id=${id}&timezone=${encodeURIComponent(TZ)}`, { headers: { 'x-apisports-key': env.API_FOOTBALL_KEY } });
  if (!res.ok) return json({ error: 'API-Football ' + res.status }, 502);
  const raw = await res.json();
  const x = (raw.response || [])[0];
  if (!x) return json({ error: 'المباراة غير موجودة', detail: JSON.stringify(raw.errors || '').slice(0, 200) }, 404);
  const status = AF_STATUS[x.fixture.status?.short] || 'SCHEDULED';
  const data = {
    id: 'af' + x.fixture.id, utcDate: new Date(x.fixture.timestamp * 1000).toISOString(), status,
    minute: x.fixture.status?.elapsed ?? null, referee: x.fixture.referee, venue: x.fixture.venue,
    competition: { id: x.league.id, name: x.league.name, country: x.league.country, emblem: x.league.logo, round: x.league.round, season: x.league.season },
    home: { id: x.teams.home.id, name: x.teams.home.name, crest: x.teams.home.logo },
    away: { id: x.teams.away.id, name: x.teams.away.name, crest: x.teams.away.logo },
    score: { home: x.goals.home, away: x.goals.away, ht: x.score?.halftime },
    events: (x.events || []).map(e => ({ min: e.time?.elapsed, extra: e.time?.extra, team: e.team?.id, player: e.player?.name, assist: e.assist?.name, type: e.type, detail: e.detail })),
    lineups: (x.lineups || []).map(l => ({ team: l.team?.id, formation: l.formation, coach: l.coach?.name, start: (l.startXI || []).map(p => ({ n: p.player.number, name: p.player.name, pos: p.player.pos })), subs: (l.substitutes || []).map(p => ({ n: p.player.number, name: p.player.name })) })),
    stats: (x.statistics || []).map(t => ({ team: t.team?.id, items: Object.fromEntries((t.statistics || []).map(s => [s.type, s.value])) })),
    fetchedAt: new Date().toISOString()
  };
  // المنتهية تُحفظ أسبوعاً، الجارية 10 دقائق، القادمة 6 ساعات — حتى لا تُستنزف الـ100 طلب
  const ttl = status === 'FINISHED' || status === 'AWARDED' ? 604800 : status === 'IN_PLAY' || status === 'PAUSED' ? 600 : 21600;
  const out = new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': `public, max-age=${ttl}` } });
  ctx.waitUntil(cache.put(key, out.clone()));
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
  const res = await fetch(`${AF_BASE}/standings?league=${league}&season=${season}`, { headers: { 'x-apisports-key': env.API_FOOTBALL_KEY } });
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
  const res = await fetch(`${TSDB_BASE}/searchteams.php?t=${encodeURIComponent(name)}`);
  if (!res.ok) return { error: 'TheSportsDB ' + res.status };
  const d = await res.json();
  const t = (d.teams || []).find(x => x.strSport === 'Soccer') || (d.teams || [])[0];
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
  // الترتيب: API-Football ← تيفو (احتياطي مجاني بلا حدود، أسماء عربية) ← football-data
  const [af, fd] = await Promise.all([
    env.API_FOOTBALL_KEY ? cachedAF(date, t, env, ctx) : null,
    env.FOOTBALL_DATA_KEY ? cached('fd', date, ttlFD(date, t), () => fetchFD(date, env), ctx) : null
  ]);

  let list, source, base;
  if (af && af.matches) { base = af; list = af.matches; source = 'API-Football'; }
  else {
    const tf = await cached('tf', date, date === t ? 60 : date < t ? 3600 : 1800, () => fetchTifoDay(date), ctx);
    if (tf && tf.matches) { base = tf; list = tf.matches; source = 'تيفو'; }
    else if (fd && fd.matches) { base = fd; list = fd.matches; source = 'football-data.org'; }
    else return json({ error: 'تعذّر الوصول للمزوّدين', detail: (af && af.error) || '' }, 502);
  }
  if (fd && fd.matches && date === t && base !== fd) { overlay(list, fd.matches); source += ' + football-data.org'; }

  const out = { date, fetchedAt: base.fetchedAt, source, matches: list };
  if (af && af.error) out.apiFootballError = af.error;   // يظهر سبب تعطل API-Football إن وُجد
  return json(out, 200, date === t ? 60 : 600);
}

// API-Football مع "ذاكرة للفشل": إذا رفض (مثلاً انتهت الـ100 طلب) لا نعيد المحاولة قبل 30 دقيقة
async function cachedAF(date, t, env, ctx) {
  const cache = caches.default, failKey = new Request('https://az-sports-cache/af-fail');
  const failed = await cache.match(failKey);
  if (failed) return { error: (await failed.text()) + ' (إعادة المحاولة لاحقاً)' };
  const d = await cached('af', date, ttlAF(date, t), () => fetchAF(date, env), ctx);
  if (d.error) ctx.waitUntil(cache.put(failKey, new Response(d.error, { headers: { 'Cache-Control': 'public, max-age=1800' } })));
  return d;
}

/* ---------- تيفو: كل مباريات اليوم (FotMob + 365Scores للدوريات العربية) ---------- */
const TF_STATUS = { scheduled: 'SCHEDULED', live: 'IN_PLAY', finished: 'FINISHED', awarded: 'AWARDED', postponed: 'POSTPONED', cancelled: 'CANCELLED', canceled: 'CANCELLED', abandoned: 'CANCELLED', suspended: 'SUSPENDED' };
async function fetchTifoDay(date) {
  const d = await tifo('all/' + date.replace(/-/g, '') + '.json');
  const matches = [];
  for (const l of d.leagues || []) for (const m of l.matches || []) {
    const st = TF_STATUS[m.status] || 'SCHEDULED', started = st !== 'SCHEDULED' && st !== 'POSTPONED' && st !== 'CANCELLED';
    matches.push({
      id: 'tf' + m.id, utcDate: m.utc, status: st, minute: null,
      competition: { code: 'TF' + l.id, tifo: l.id, name: l.name_ar || l.name, country: l.cc },
      home: { name: m.home[1], tid: m.home[0] }, away: { name: m.away[1], tid: m.away[0] },
      score: { home: started ? m.home[2] ?? null : null, away: started ? m.away[2] ?? null : null }
    });
  }
  return { matches };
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
