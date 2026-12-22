/* تقارير AZ SPORT — القائمة، صفحة التقرير (قبل/أثناء/بعد المباراة)، وأقسام الرئيسية واللاعب والمباراة */
(function () {
  'use strict';
  var API = ((window.AZ_CONFIG && AZ_CONFIG.API_BASE) || '').replace(/\/$/, '');
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function get(p) { return fetch(API + p).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || r.status); return j; }); }); }
  function url(s) { return '/reports/' + encodeURIComponent(s); }
  function ago(iso) {
    if (window.AZTime) return AZTime.html(iso);
    var d =(Date.now() - Date.parse(iso)) / 60000; if (!(d >= 0)) return '';
    if (d < 60) return 'منذ ' + Math.max(1, Math.round(d)) + ' د';
    if (d < 1440) return 'منذ ' + Math.round(d / 60) + ' س';
    return new Date(iso).toLocaleDateString('ar', { day: 'numeric', month: 'long', timeZone: 'Asia/Dubai' });
  }
  function dt(iso, o) { return new Date(iso).toLocaleString('ar', Object.assign({ timeZone: 'Asia/Dubai' }, o || { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })); }
  function phase(x) {
    if (x.kind === 'player') return ['تقرير لاعب', 'pl'];
    if (x.phase === 'final') return ['التقرير النهائي', 'ft'];
    var k = Date.parse(x.kickoff || 0), n = Date.now();
    if (k && n >= k && n < k + 2.4 * 3600e3) return ['جارية الآن', 'lv'];
    return ['قبل المباراة', 'pre'];
  }
  function pic(src, alt, cls) {
    return src ? '<img class="' + (cls || 'rp-img') + '" src="' + esc(src) + '" alt="' + esc(alt || '') + '" loading="lazy" decoding="async" onerror="this.replaceWith(Object.assign(document.createElement(\'div\'),{className:\'' + (cls || 'rp-img') + ' rp-ph\'}))">' : '<div class="' + (cls || 'rp-img') + ' rp-ph" aria-hidden="true"></div>';
  }
  function card(x, big) {
    var ph = phase(x);
    return '<a class="rp-card' + (big ? ' big' : '') + '" href="' + url(x.slug) + '"><div class="rp-media">' + pic(x.image, '') + '<span class="rp-badge b-' + ph[1] + '">' + ph[0] + '</span></div>' +
      '<div class="rp-body"><small class="rp-comp">' + esc(x.compName || (x.kind === 'player' ? 'تقرير لاعب' : '')) + '</small><h3>' + esc(x.title) + '</h3>' +
      (big && x.summary ? '<p class="muted">' + esc(x.summary) + '</p>' : '') + '<small class="muted rp-meta">AZ SPORT · ' + ago(x.updated || x.at) + '</small></div></a>';
  }
  function empty(t) { return '<p class="muted rp-empty">' + esc(t) + '</p>'; }

  /* ---------- صفحة القسم ---------- */
  function list() {
    var ALL = [];
    get('/reports?limit=200&pin=1').then(function (d) {
      ALL = d.reports || [];
      // مراجع AZ SPORT المثبّتة (تقارير الأساطير بالأرقام) في أعلى الصفحة دائماً
      var pins = ALL.filter(function (x) { return x.pinned; }).sort(function (a, b) { return (b.importance || 0) - (a.importance || 0); });
      if (pins.length && $('rpTopBox') && !$('rpPinBox')) $('rpTopBox').insertAdjacentHTML('beforebegin', '<section id="rpPinBox" class="rp-pin" aria-labelledby="rpPinH"><div class="sec-h"><h2 id="rpPinH"><a href="/reports/stars">أساطير ونجوم الكرة العالمية</a></h2><a href="/reports/stars">كل النجوم بالأرقام ←</a></div><div class="rp-grid rp-top">' + pins.map(function (x, i) { return card(x, i < 2); }).join('') + '</div></section>');
      var comps = {}, teams = {}, players = {};
      ALL.forEach(function (x) { if (x.comp && x.compName) comps[x.comp] = x.compName; (x.tn || []).forEach(function (t) { if (t.id && t.name) teams[t.id] = t.name; }); if (x.pn) players[x.pn.id] = x.pn.name; });
      function fill(id, o) { var s = $(id); Object.keys(o).sort(function (a, b) { return o[a].localeCompare(o[b], 'ar'); }).forEach(function (k) { s.insertAdjacentHTML('beforeend', '<option value="' + esc(k) + '">' + esc(o[k]) + '</option>'); }); }
      fill('rpComp', comps); fill('rpTeam', teams); fill('rpPlayer', players);
      var top = ALL.filter(function (x) { return !x.pinned; }).slice(0, 40).sort(function (a, b) { return (b.importance || 0) - (a.importance || 0); }).slice(0, 3);
      if (top.length >= 3) { $('rpTopBox').hidden = false; $('rpTop').innerHTML = top.map(function (x) { return card(x); }).join(''); }
      var Q = new URLSearchParams(location.search); ['comp', 'team', 'player', 'kind'].forEach(function (k) { var el = $('rp' + k[0].toUpperCase() + k.slice(1)); if (Q.get(k) && el) el.value = Q.get(k); });
      draw();
    }).catch(function () { $('rpGrid').innerHTML = empty('تعذر تحميل التقارير الآن، حاول بعد قليل.'); });
    function norm(s) { return String(s || '').replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').toLowerCase(); }
    function draw() {
      var q = norm($('rpQ').value.trim()), k = $('rpKind').value, c = $('rpComp').value, t = $('rpTeam').value, p = $('rpPlayer').value, d = $('rpDate').value, s = $('rpSort').value;
      var L = ALL.filter(function (x) {
        if (k && x.kind !== k) return false; if (c && String(x.comp) !== c) return false;
        if (t && !(x.tn || []).some(function (y) { return String(y.id) === t; }) && !(x.teams || []).map(String).includes(t)) return false;
        if (p && !(x.players || []).map(String).includes(p) && String(x.playerId) !== p) return false;
        if (d && new Date(Date.parse(x.kickoff || x.at) + 4 * 3600e3).toISOString().slice(0, 10) !== d) return false;
        if (q && norm(x.title + ' ' + x.summary + ' ' + x.compName).indexOf(q) < 0) return false;
        return true;
      });
      if (s === 'imp') L = L.slice().sort(function (a, b) { return (b.importance || 0) - (a.importance || 0); });
      $('rpGrid').innerHTML = L.length ? L.map(function (x) { return card(x); }).join('') : empty(ALL.length ? 'لا توجد تقارير مطابقة لهذا البحث.' : 'أول التقارير في الطريق — تُنشر قبل أهم مباريات اليوم.');
    }
    ['rpQ', 'rpKind', 'rpComp', 'rpTeam', 'rpPlayer', 'rpDate', 'rpSort'].forEach(function (id) { $(id).addEventListener(id === 'rpQ' ? 'input' : 'change', draw); });
  }

  /* ---------- صفحة التقرير ---------- */
  var TAG = { data: ['بيانات مؤكدة', 'd'], sourced: ['من مصادر خارجية', 's'], analysis: ['تحليل تحريري', 'a'] };
  function paras(t) { return String(t || '').split(/\n{2,}|\n/).map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) { return '<p>' + esc(x) + '</p>'; }).join(''); }
  function teamLink(t) { return '<a href="team?tid=' + encodeURIComponent(t.id) + '&name=' + encodeURIComponent(t.en || t.name) + '">' + esc(t.name) + '</a>'; }
  function formChips(f) { return '<span class="rp-form">' + (f || []).map(function (x) { var c = { W: 'w', D: 'd', L: 'l' }[x.res], l = { W: 'ف', D: 'ت', L: 'خ' }[x.res]; return '<i class="f-' + c + '" title="' + esc((x.ha === 'H' ? 'أمام ' : 'ضد ') + x.opp + ' ' + x.score) + '">' + l + '</i>'; }).join('') + '</span>'; }
  function widget(s, r) {
    var D = r.data || {}, H = D.home, A = D.away;
    if (s.key === 'card' && H) return '<dl class="rp-dl"><div><dt>الموعد</dt><dd>' + esc(dt(D.kickoff)) + ' <small class="muted">(توقيت الإمارات)</small></dd></div>' +
      '<div><dt>البطولة</dt><dd><a href="competition?tifo=' + esc(D.comp) + '">' + esc(D.compName) + '</a>' + (D.round ? ' · ' + esc(D.round) : '') + '</dd></div>' +
      (D.venue ? '<div><dt>الملعب</dt><dd>' + esc(D.venue) + '</dd></div>' : '') + (D.referee ? '<div><dt>الحكم</dt><dd>' + esc(D.referee) + '</dd></div>' : '') + '</dl>';
    if (s.key === 'form' && H) return '<div class="rp-two">' + [H, A].map(function (t) {
      return '<div class="rp-side"><div class="rp-tm">' + pic(t.logo, t.name, 'rp-logo') + '<b>' + teamLink(t) + '</b></div>' +
        (t.rank ? '<div class="rp-kpis"><span><small>المركز</small><b>' + t.rank + '</b></span><span><small>النقاط</small><b>' + esc(t.pts) + '</b></span><span><small>له/عليه</small><b class="ltr">' + esc(t.gf) + ':' + esc(t.ga) + '</b></span></div>' : '') +
        (t.form && t.form.length ? '<div class="rp-fl"><small class="muted">آخر ' + t.form.length + ' مباريات</small>' + formChips(t.form) + '</div>' : '') + '</div>';
    }).join('') + '</div>';
    if (s.key === 'h2h' && D.h2h) {
      var S = D.h2h.summary;
      return (S ? '<div class="rp-h2h"><span><b>' + esc(S.home_wins || 0) + '</b><small>' + esc(H.name) + '</small></span><span><b>' + esc(S.draws || 0) + '</b><small>تعادل</small></span><span><b>' + esc(S.away_wins || 0) + '</b><small>' + esc(A.name) + '</small></span></div>' : '') +
        ((D.h2h.matches || []).length ? '<ul class="rp-list">' + D.h2h.matches.map(function (x) { return '<li>' + esc(x.h) + ' <b class="ltr">' + esc(x.s) + '</b> ' + esc(x.a) + (x.d ? ' <small class="muted">' + esc(new Date(x.d).getFullYear() || '') + '</small>' : '') + '</li>'; }).join('') + '</ul>' : '');
    }
    if (s.key === 'players' && H) return '<div class="rp-two">' + [H, A].map(function (t) { return '<div class="rp-side"><small class="muted">' + esc(t.name) + '</small>' + ((t.keyPlayers || []).length ? '<ul class="rp-list">' + t.keyPlayers.map(function (p) { return '<li><a href="player?id=' + esc(p.id) + '">' + esc(p.name) + '</a> <small class="muted">' + esc(p.value) + ' ' + esc(p.stat) + '</small></li>'; }).join('') + '</ul>' : '<p class="muted">غير متوفر</p>') + '</div>'; }).join('') + '</div>';
    if (s.key === 'pstats' && D.player) {
      var P = D.player, G = P.agg || {}, LG = P.league;
      return '<div class="rp-kpis big"><span><small>الأهداف</small><b>' + esc(G.goals) + '</b></span><span><small>التمريرات الحاسمة</small><b>' + esc(G.assists) + '</b></span><span><small>الدقائق</small><b>' + esc(G.minutes) + '</b></span>' + (G.rating ? '<span><small>متوسط التقييم</small><b>' + esc(G.rating) + '</b></span>' : '') + '</div>' +
        '<small class="muted" style="display:block;margin:-4px 0 10px">في آخر ' + esc(G.n) + ' مباريات بكل البطولات' + (LG ? ' · في الدوري: ' + (LG.goals != null ? esc(LG.goals) + ' أهداف' : '') + (LG.assists != null ? ' و' + esc(LG.assists) + ' تمريرات حاسمة' : '') + ' في ' + esc(LG.matches) + ' مباراة' : '') + ' · المصدر: tifo.elyoxe.com</small>';
    }
    if (s.key === 'perf' && D.player && (D.player.recent || []).length) return '<ul class="rp-recent">' + D.player.recent.map(function (x) { return '<li><a href="match?id=tf' + esc(x.id) + '"><i class="f-' + ({ W: 'w', D: 'd', L: 'l' }[x.res]) + '">' + ({ W: 'ف', D: 'ت', L: 'خ' }[x.res]) + '</i><span>ضد ' + esc(x.opp) + ' <b class="ltr">' + esc(x.score) + '</b></span><small class="muted">' + (x.goals ? '⚽ ' + esc(x.goals) + ' ' : '') + (x.assists ? '🅰 ' + esc(x.assists) + ' ' : '') + (x.rating ? '★ ' + esc(x.rating) : '') + '</small></a></li>'; }).join('') + '</ul>';
    return '';
  }
  // مؤثرات بصرية للفقرة (اختيارية): أيقونة، ملصق، بطاقات أرقام، أشرطة مقارنة، صورة من ويكيميديا كومنز مع ذكر صاحبها
  var ICO = {
    ball: '<circle cx="12" cy="12" r="9"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z"/><path d="M12 3v4M16 10l4.5-1.5M14.5 14.5l2.5 4M9.5 14.5l-2.5 4M8 10L3.5 8.5"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    shirt: '<path d="M8 3l-5 3 2 5 3-1v11h8V10l3 1 2-5-5-3c-.5 1.5-2 2.5-4 2.5S8.5 4.5 8 3z"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 13v4M8 21h8M9 17h6v4H9z"/>',
    boot: '<path d="M4 6h6l1 5 8 2a2 2 0 0 1 2 2v2H4z"/><path d="M4 17v2M9 17v2M14 17v2M19 17v2"/>',
    pass: '<circle cx="5" cy="17" r="2"/><circle cx="19" cy="7" r="2"/><path d="M7 16c4-1 8-4 10-8" stroke-dasharray="2 2"/><path d="M14 7h3v3"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    crown: '<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/>',
    scale: '<path d="M12 3v18M7 21h10M4 7h16M4 7l-2 6a3 3 0 0 0 6 0zM20 7l-2 6a3 3 0 0 0 6 0z"/>',
    list: '<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    book: '<path d="M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z"/>'
  };
  function ico(k) { return ICO[k] ? '<span class="rp-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ICO[k] + '</svg></span>' : ''; }
  function vizImg(m) {
    if (!m || !/^https:\/\/upload\.wikimedia\.org\//.test(m.src || '')) return '';
    return '<figure class="rp-fig"><img src="' + esc(m.src) + '" alt="' + esc(m.alt || '') + '" loading="lazy" decoding="async" onerror="this.closest(\'figure\').remove()">' +
      '<figcaption>' + (m.alt ? esc(m.alt) + ' · ' : '') + 'الصورة: ' + esc(m.credit || 'ويكيميديا كومنز') + '</figcaption></figure>';
  }
  function viz(s) {
    var h = '';
    if (s.tiles && s.tiles.length) h += '<div class="rp-tiles">' + s.tiles.map(function (x) { return '<div class="rp-tile"><b class="ltr" data-n="' + esc(x.v) + '">' + esc(x.v) + '</b><small>' + esc(x.l) + '</small></div>'; }).join('') + '</div>';
    if (s.bars && (s.bars.items || []).length) {
      var mx = Math.max.apply(null, s.bars.items.map(function (x) { return +x.v || 0; })) || 1;
      h += '<div class="rp-bars">' + (s.bars.title ? '<small class="muted">' + esc(s.bars.title) + '</small>' : '') + s.bars.items.map(function (x) {
        return '<div class="rp-bar"><span>' + esc(x.l) + '</span><i><em style="--w:' + Math.round((+x.v || 0) / mx * 100) + '%"></em></i><b class="ltr">' + esc(x.v) + '</b></div>'; }).join('') + '</div>';
    }
    if (s.chips && s.chips.length) h += '<div class="rp-chips">' + s.chips.map(function (x) { return '<span class="rp-chip">' + ico(x.i || 'trophy') + '<b class="ltr">' + esc(x.n) + '</b> ' + esc(x.l) + '</span>'; }).join('') + '</div>';
    return h;
  }
  function section(s, r) {
    var tg = TAG[s.type] || TAG.analysis;
    return '<section class="rp-sec' + (s.img ? ' has-fig' : '') + '" id="s-' + esc(s.key) + '">' + (s.badge ? '<span class="rp-sticker">' + esc(s.badge) + '</span>' : '') + '<h2>' + ico(s.icon) + esc(s.h) + ' <span class="rp-tag t-' + tg[1] + '">' + tg[0] + '</span></h2>' + widget(s, r) + viz(s) + vizImg(s.img) +
      (s.list ? '<ol class="rp-keys">' + s.list.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>' : paras(s.body)) + '</section>';
  }
  // عدّ الأرقام وتعبئة الأشرطة عند ظهورها على الشاشة
  function animate(root) {
    var els = [].slice.call(root.querySelectorAll('.rp-tile b[data-n], .rp-bars'));
    if (!els.length) return;
    var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    function run(el) {
      if (el.classList.contains('rp-bars')) { el.classList.add('on'); return; }
      var raw = el.getAttribute('data-n'), m = raw.match(/^([\d,.]+)(.*)$/); if (!m || still) return;
      var end = parseFloat(m[1].replace(/,/g, '')), dec = (m[1].split('.')[1] || '').length, t0 = null;
      function f(t) { if (!t0) t0 = t; var k = Math.min(1, (t - t0) / 1200), v = end * (1 - Math.pow(1 - k, 3)); el.textContent = (dec ? v.toFixed(dec) : Math.round(v).toLocaleString('en-US')) + m[2]; if (k < 1) requestAnimationFrame(f); else el.textContent = raw; }
      requestAnimationFrame(f);
    }
    if (!('IntersectionObserver' in window)) { els.forEach(function (e) { if (e.classList.contains('rp-bars')) e.classList.add('on'); }); return; }
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); run(e.target); } }); }, { threshold: .35 });
    els.forEach(function (e) { io.observe(e); });
  }
  var EVI = function (t) { return /own/.test(t) ? '⚽ (عكسي)' : /goal|pen/.test(t) && !/miss/.test(t) ? '⚽' : /red|second/.test(t) ? '🟥' : /yellow/.test(t) ? '🟨' : /sub/.test(t) ? '🔁' : /miss/.test(t) ? '✖' : '•'; };
  var SK = { BallPossesion: 'الاستحواذ %', expected_goals: 'الأهداف المتوقعة', total_shots: 'التسديدات', ShotsOnTarget: 'على المرمى', big_chance: 'فرص محققة', corners: 'الركنيات', fouls: 'الأخطاء' };
  // أسماء اللاعبين بالعربي: قاموسنا اليدوي أولاً ثم أسماء ويكي داتا
  var PN = {}; (function () { Promise.all([fetch('/assets/data/players-ar.json?v=202612220830').then(function (r) { return r.json(); }).catch(function () { return {}; }), fetch(API + '/pnames').then(function (r) { return r.json(); }).catch(function () { return {}; })]).then(function (x) { Object.keys(x[1] || {}).forEach(function (k) { PN[k] = x[1][k]; }); Object.keys(x[0] || {}).forEach(function (k) { PN[k] = x[0][k]; }); }); })();
  var EVT = { half: 'نهاية الشوط الأول', halftime: 'نهاية الشوط الأول', fulltime: 'نهاية المباراة', added_time: 'وقت بدل ضائع' };
  function liveBox(r, m) {
    var D = r.data, H = D.home, A = D.away, st = m ? m.status : (r.phase === 'final' ? 'finished' : 'scheduled');
    var live = st === 'live' || st === 'ht', done = st === 'finished' || st === 'awarded' || r.phase === 'final';
    var sc = m && m.score && (live || done) ? m.score : r.final && r.final.score;
    var mid = sc ? '<b class="rp-score ltr">' + esc(sc.away) + ' - ' + esc(sc.home) + '</b>' : '<b class="rp-vs">×</b>';
    var state = live ? '<span class="live"><i></i>' + (st === 'ht' ? 'استراحة' : 'مباشر ' + esc(m.minute ? m.minute + "'" : '')) + '</span>' : done ? '<span class="rp-badge b-ft">انتهت</span>' : '<span class="rp-badge b-pre" id="rpCd">' + esc(dt(D.kickoff, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })) + '</span>';
    var evs = (m && (live || done) ? (m.events || []).map(function (e) { return { min: e.minute + (e.added ? '+' + e.added : ''), type: e.type, team: e.team, player: e.player ? (PN[e.player.id] || e.player.name) : (EVT[e.type] ? EVT[e.type] + (e.type === 'added_time' && e.value ? ' +' + e.value : '') : ''), pid: e.player && e.player.id, sys: !e.player }; }).filter(function (e) { return e.player; }) : (r.final && r.final.events) || []);
    var stats = [];
    if (m && (live || done)) (m.stats || []).forEach(function (g) { (g.items || []).forEach(function (it) { if (SK[it.key] && !stats.some(function (s) { return s.k === SK[it.key]; })) stats.push({ k: SK[it.key], h: it.home, a: it.away }); }); });
    else if (r.final) stats = r.final.stats || [];
    return '<div class="rp-sb' + (live ? ' is-live' : '') + '"><div class="rp-sbt">' + pic(H.logo, H.name, 'rp-logo lg') + '<b>' + teamLink(H) + '</b></div><div class="rp-sbm">' + mid + state + '</div><div class="rp-sbt">' + pic(A.logo, A.name, 'rp-logo lg') + '<b>' + teamLink(A) + '</b></div></div>' +
      (evs.length ? '<ul class="rp-ev">' + evs.map(function (e) { return e.sys ? '<li class="sys"><small class="muted">' + esc(e.player) + '</small></li>' : '<li class="' + (e.team === 'away' ? 'aw' : 'hm') + '"><b class="ltr">' + esc(e.min) + "'</b> " + EVI(e.type || '') + ' ' + (e.pid ? '<a href="player?id=' + esc(e.pid) + '">' + esc(e.player || '') + '</a>' : esc(e.player || '')) + '</li>'; }).join('') + '</ul>' : '') +
      (stats.length ? '<div class="rp-stats">' + stats.map(function (s) { var h = parseFloat(s.h) || 0, a = parseFloat(s.a) || 0, p = h + a ? Math.round(h / (h + a) * 100) : 50; return '<div><span class="ltr">' + esc(s.h) + '</span><small>' + esc(s.k) + '</small><span class="ltr">' + esc(s.a) + '</span><i style="--p:' + p + '%"></i></div>'; }).join('') + '</div>' : '') +
      (live ? '<small class="muted rp-upd">تتحدث تلقائياً كل 30 ثانية · المصدر: مزود البيانات</small>' : '');
  }
  function one() {
    var slug = decodeURIComponent((location.pathname.split('/reports/')[1] || '').replace(/\/$/, ''));
    var box = $('rpMain'); if (!slug) { location.replace('/reports'); return; }
    get('/report?slug=' + encodeURIComponent(slug)).then(function (r) {
      var ph = phase(r), secs = [].concat((r.final && r.final.sections) || [], r.sections || []);
      if (r.final) secs = (r.final.sections || []).length && (r.sections || []).length ? r.final.sections.concat([{ key: 'pre', h: 'تقرير ما قبل المباراة', type: 'analysis', body: '' }]).concat(r.sections) : (r.final.sections || []).concat(r.sections || []);
      var links = [];
      (r.tn || []).forEach(function () {});
      if (r.kind === 'match') { links.push(teamLink(r.data.home), teamLink(r.data.away), '<a href="competition?tifo=' + esc(r.data.comp) + '">' + esc(r.data.compName) + '</a>', '<a href="match?id=' + (/^af/.test(String(r.data.matchId)) ? '' : 'tf') + esc(r.data.matchId) + '">صفحة المباراة</a>'); }
      if (r.pinned) links.push('<a href="/reports/stars">أساطير ونجوم الكرة العالمية</a>');
      else if (r.data.player) { links.push('<a href="player?id=' + esc(r.data.player.id) + '">صفحة ' + esc(r.data.player.name) + '</a>'); if (r.data.player.team) links.push('<a href="team?tid=' + esc(r.data.player.team) + '">' + esc(r.data.player.teamName) + '</a>'); }
      box.innerHTML = '<article class="rp-art"><div class="rp-hero">' + pic(r.image, r.title, 'rp-hero-img') + '<div class="rp-hero-in"><span class="rp-badge b-' + ph[1] + '">' + ph[0] + '</span><h1>' + esc(r.title) + '</h1>' +
'<small class="rp-by">' + (r.deskInfo ? (r.deskInfo.person ? 'المحرر المسؤول: ' : '') + '<a href="/desk.html?d=' + esc(r.deskInfo.id) + '" style="color:inherit;text-decoration:underline">' + esc(r.deskInfo.name) + '</a>' + (r.deskInfo.person ? ' — ' + esc(r.deskInfo.desk) : '') : 'صحفيو AZ SPORT') + ' · نُشر ' + esc(dt(r.at, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })) + (r.updated && r.updated !== r.at ? ' · آخر تحديث ' + ago(r.updated) : '') + '</small></div></div>' +
        (r.imageCredit ? '<small class="muted rp-credit">الصورة: ' + esc(r.imageCredit) + '</small>' : '') +
        (r.summary ? '<p class="rp-lede">' + esc(r.summary) + '</p>' : '') +
        (r.kind === 'match' ? '<div class="box rp-live" id="rpLive">' + liveBox(r, null) + '</div>' : '') +
        '<div class="rp-content">' + secs.map(function (s) { return s.key === 'pre' ? '<div class="rp-divider"><span>تقرير ما قبل المباراة</span></div>' : section(s, r); }).join('') +
        (r.deskInfo ? '<p class="ed-line"><span>' + (r.deskInfo.person ? 'المحرر المسؤول' : 'القسم المسؤول') + ':</span> <a href="/desk.html?d=' + esc(r.deskInfo.id) + '">' + esc(r.deskInfo.name) + '</a>' + (r.deskInfo.person ? ' — <small>' + esc(r.deskInfo.desk) + ' · AZ SPORT</small>' : '') + '</p>' : '<p class="sign">حرّره صحفيو AZ SPORT</p>') +
        '<section class="rp-sec rp-src"><h2>المصادر</h2><ul class="rp-list">' + (r.sources || []).map(function (s) { return '<li><a href="' + esc(s.url) + '" target="_blank" rel="noopener nofollow">' + esc(s.title || s.url) + '</a></li>'; }).join('') + '</ul><small class="muted">آخر تحقق من البيانات: ' + esc(dt(r.checkedAt || r.updated, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })) + ' · التوقعات والتحليل رأي تحريري وليست معلومات مؤكدة.</small></section>' +
        (links.length ? '<div class="rp-links">' + links.join('') + '</div>' : '') + '<div style="display:flex;justify-content:center;margin-top:14px">' + (window.AZ && AZ.shareBar ? AZ.shareBar(r.title, location.href) : '') + '</div></div></article>' +
        ((r.related || []).length ? '<section style="margin-top:22px"><div class="sec-h"><h2>تقارير مشابهة</h2><a href="reports">كل التقارير</a></div><div class="rp-grid">' + r.related.map(function (x) { return card(x); }).join('') + '</div></section>' : '');
      animate(box);
      if (r.kind === 'match') watch(r);
    }).catch(function () { box.innerHTML = '<div class="box" style="padding:28px;text-align:center"><h1 style="font-size:22px">التقرير غير متاح</h1><p class="muted">ربما نُقل أو أُلغي نشره.</p><a class="btn" href="reports">كل التقارير</a></div>'; });
  }
  function watch(r) {
    var k = Date.parse(r.data.kickoff), t = null;
    function tick() {
      get('/tmatch?id=' + r.data.matchId + '&t=' + Math.floor(Date.now() / 30000)).then(function (m) {
        var el = $('rpLive'); if (el) el.innerHTML = liveBox(r, m);
        if (m.status === 'live' || m.status === 'ht') t = setTimeout(tick, 30000);
        else if (m.status === 'scheduled' && k - Date.now() < 3 * 3600e3) t = setTimeout(tick, Math.max(30000, Math.min(k - Date.now(), 600000)));
      }).catch(function () { t = setTimeout(tick, 60000); });
    }
    if (r.phase !== 'final' && Date.now() > k - 3 * 3600e3) tick();
    else if (r.phase === 'final' && !(r.final && r.final.events)) tick();
  }

  // صفحة «أساطير ونجوم الكرة العالمية» (/reports/stars): كل التقارير المثبّتة، الأساطير أولاً
  function stars() {
    var el = $('stGrid'); if (!el) return;
    get('/reports?pinned=1&limit=200').then(function (d) {
      var L = d.reports || [];
      if (L.length) el.innerHTML = L.map(function (x, i) { return card(x, i < 2); }).join('');
    }).catch(function () { if (!el.querySelector('a')) el.innerHTML = empty('تعذر تحميل التقارير الآن، حاول بعد قليل.'); });
  }
  /* ---------- مقاطع للصفحات الأخرى ---------- */
  function home(id) {
    var el = $(id); if (!el) return;
    get('/reports?limit=3').then(function (d) { var L = d.reports || []; if (!L.length) return; el.hidden = false; el.querySelector('.rp-grid').innerHTML = L.map(function (x) { return card(x); }).join(''); }).catch(function () {});
  }
  function player(id, pid) {
    var el = $(id); if (!el || !pid) return;
    get('/reports?player=' + encodeURIComponent(pid) + '&limit=12').then(function (d) { var L = d.reports || []; if (!L.length) return; el.hidden = false; el.innerHTML = '<div class="sec-h" style="margin:0 0 12px"><h2 style="font-size:18px">تقارير اللاعب</h2><a href="reports?player=' + encodeURIComponent(pid) + '">الأرشيف</a></div><div class="rp-grid">' + L.slice(0, 6).map(function (x) { return card(x); }).join('') + '</div>'; }).catch(function () {});
  }
  function match(id, mid) {
    var el = $(id); if (!el || !mid) return;
    get('/reports?match=' + encodeURIComponent(String(mid).replace(/^tf/, ''))).then(function (d) { var x = (d.reports || [])[0]; if (!x) return; var ph = phase(x); el.hidden = false; el.innerHTML = '<a class="rp-banner" href="' + url(x.slug) + '"><span class="rp-badge b-' + ph[1] + '">تقرير AZ SPORT</span><b>' + esc(x.title) + '</b><span aria-hidden="true">←</span></a>'; }).catch(function () {});
  }
  window.AZReports = { list: list, one: one, stars: stars, home: home, player: player, match: match };
})();
