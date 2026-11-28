/* AZ SPORTS — ربط الصفحات بالبيانات الحقيقية
 *   صفحة المباراة  ← API-Football   (match.html?id=af123)
 *   صفحة البطولة   ← football-data  (competition.html?code=PL)
 *   ملف الفريق     ← TheSportsDB    (team.html?name=Arsenal)
 * إذا لم تتوفر البيانات، تبقى الصفحة على التصميم التجريبي. */
(function () {
  'use strict';
  var U = window.AZLive.util, esc = U.esc;
  function $(id) { return document.getElementById(id); }
  function q(k) { return new URLSearchParams(location.search).get(k); }
  function get(path) { return fetch(U.API + path).then(function (r) { return r.json(); }).then(function (d) { if (d.error) throw new Error(d.error); return d; }); }
  function img(src, s) { return src ? '<img src="' + esc(src) + '" alt="" width="' + s + '" height="' + s + '" loading="lazy" style="object-fit:contain;flex:none">' : ''; }
  function teamLink(t, extra) { return '<a href="team.html?name=' + encodeURIComponent(t.name) + '"' + (extra || '') + '>' + esc(U.ar(t)) + '</a>'; }
  function box(title, body) { return '<section class="box"><h2 style="font-size:18px;margin-bottom:12px">' + title + '</h2>' + body + '</section>'; }
  function note(t) { return '<p class="muted" style="margin:0">' + t + '</p>'; }

  /* ================= صفحة المباراة ================= */
  var EV = { Goal: ['هدف', 'ok'], Card: ['بطاقة', 'warn'], subst: ['تبديل', 'acc2'], Var: ['فار', 'acc'] };
  var EV_DETAIL = { 'Yellow Card': 'بطاقة صفراء', 'Red Card': 'بطاقة حمراء', 'Second Yellow card': 'إنذار ثانٍ', 'Normal Goal': 'هدف', 'Own Goal': 'هدف عكسي', Penalty: 'ركلة جزاء', 'Missed Penalty': 'جزاء ضائع' };
  var ST_AR = { 'Ball Possession': 'الاستحواذ', 'Total Shots': 'التسديدات', 'Shots on Goal': 'على المرمى', 'Corner Kicks': 'الركنيات', Fouls: 'الأخطاء', 'Yellow Cards': 'البطاقات الصفراء', 'Red Cards': 'البطاقات الحمراء', Offsides: 'التسلل', 'Goalkeeper Saves': 'تصديات الحارس', 'Total passes': 'التمريرات', 'Passes %': 'دقة التمرير', expected_goals: 'الأهداف المتوقعة' };

  function matchPage() {
    var id = q('id');
    if (!U.API || !id) return false;
    U.loadNames().then(function () { return get('/match?id=' + encodeURIComponent(id)); }).then(function (m) {
      var H = m.home, A = m.away, st = U.status(m), started = m.score.home != null;
      var title = U.ar(H) + ' × ' + U.ar(A);
      document.title = title + ' — AZ SPORTS';
      document.querySelector('nav[aria-label="مسار التنقل"] span:last-child').textContent = title;
      var when = new Date(m.utcDate);
      document.querySelector('.hero').innerHTML =
        '<div class="muted" style="display:flex;flex-wrap:wrap;gap:16px;justify-content:center;font-size:14px"><b style="color:var(--tx)">' + esc(U.compName(m.competition)) + '</b>' +
        '<span>' + when.toLocaleDateString('ar', { weekday: 'long', day: 'numeric', month: 'long' }) + '</span>' +
        (m.venue && m.venue.name ? '<span>' + esc(m.venue.name) + (m.venue.city ? '، ' + esc(m.venue.city) : '') + '</span>' : '') + '</div>' +
        '<div class="row"><div class="team">' + img(H.crest, 96) + '<h2 style="font-size:22px">' + teamLink(H) + '</h2><small class="muted">المضيف</small></div>' +
        '<div style="display:flex;flex-direction:column;align-items:center;gap:8px">' + (st[0] === 'live' ? '<span class="live"><i></i>' + st[1] + '</span>' : '<span class="muted">' + st[1] + '</span>') +
        '<b class="score big ltr">' + (started ? m.score.home + ' - ' + m.score.away : U.hm(m.utcDate)) + '</b></div>' +
        '<div class="team">' + img(A.crest, 96) + '<h2 style="font-size:22px">' + teamLink(A) + '</h2><small class="muted">الضيف</small></div></div>';

      function side(tid) { return tid === H.id ? U.ar(H) : U.ar(A); }
      var events = m.events.length ? m.events.map(function (e) {
        var k = EV[e.type] || [e.type, 'acc'], lbl = EV_DETAIL[e.detail] || k[0];
        return '<div class="card" style="display:flex;align-items:center;gap:12px;margin-bottom:6px"><b class="ltr muted" style="width:48px;text-align:center">' + e.min + (e.extra ? '+' + e.extra : '') + "'</b>" +
          '<span style="font-size:12px;font-weight:700;padding:3px 9px;border-radius:8px;border:1px solid var(--' + k[1] + ');color:var(--' + k[1] + ')">' + lbl + '</span>' +
          '<span><span class="ltr">' + esc(e.player || '') + '</span> <span class="muted">— ' + esc(side(e.team)) + '</span></span></div>';
      }).join('') : note('لا أحداث بعد.');

      var sH = (m.stats.find(function (s) { return s.team === H.id; }) || {}).items, sA = (m.stats.find(function (s) { return s.team === A.id; }) || {}).items;
      var stats = sH && sA ? '<div class="muted" style="display:flex;justify-content:space-between;font-size:13px"><span>' + esc(U.ar(H)) + '</span><span>' + esc(U.ar(A)) + '</span></div>' +
        Object.keys(ST_AR).filter(function (k) { return sH[k] != null || sA[k] != null; }).map(function (k) {
          var a = parseFloat(sH[k]) || 0, b = parseFloat(sA[k]) || 0, hv = a + b ? Math.round(a / (a + b) * 100) : 50;
          return '<div class="stat"><div class="l"><b>' + esc(sH[k] == null ? 0 : sH[k]) + '</b><span class="muted">' + ST_AR[k] + '</span><b>' + esc(sA[k] == null ? 0 : sA[k]) + '</b></div><div class="bars"><div><span style="width:' + hv + '%;background:var(--acc)"></span></div><div><span style="width:' + (100 - hv) + '%;background:var(--acc2)"></span></div></div></div>';
        }).join('') : note('تظهر الإحصائيات بعد انطلاق المباراة.');

      var lineup = m.lineups.length ? '<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px">' + m.lineups.map(function (l) {
        return '<div class="card"><b>' + esc(side(l.team)) + '</b> <span class="muted ltr">' + esc(l.formation || '') + '</span>' +
          (l.coach ? '<div class="muted" style="font-size:13px;margin:4px 0 8px">المدرب: <span class="ltr">' + esc(l.coach) + '</span></div>' : '') +
          l.start.map(function (p) { return '<div class="lrow" style="padding:6px 0"><b class="muted" style="width:28px">' + (p.n || '') + '</b><span class="ltr" style="flex:1;text-align:right">' + esc(p.name) + '</span></div>'; }).join('') +
          (l.subs.length ? '<div class="muted" style="font-size:12px;margin-top:8px">البدلاء: <span class="ltr">' + l.subs.map(function (p) { return esc(p.name); }).join('، ') + '</span></div>' : '') + '</div>';
      }).join('') + '</div>' : note('تُعرض التشكيلة الرسمية عند إعلانها، عادةً قبل المباراة بساعة.');

      var area = $('tabArea');
      var views = [box('الأحداث', events) + box('الإحصائيات', stats), box('الأحداث', events), box('الإحصائيات', stats), box('التشكيلة', lineup)];
      var tabsEl = $('tabs'), fresh = tabsEl.cloneNode(false); tabsEl.parentNode.replaceChild(fresh, tabsEl);
      AZ.tabs(fresh, ['نظرة عامة', 'الأحداث', 'الإحصائيات', 'التشكيلة'], function (i) { area.innerHTML = views[i]; });
      area.innerHTML = views[0];
      // الجانب: يعرض باقي الأسماء العربية في الاستطلاع
      var labels = document.querySelectorAll('#poll .poll span:first-of-type');
      if (labels.length === 3) { labels[0].textContent = 'فوز ' + U.ar(H); labels[2].textContent = 'فوز ' + U.ar(A); }
      var rl = $('rlH'); if (rl) rl.parentNode.style.display = 'none';
    }).catch(function () {
      $('tabArea').insertAdjacentHTML('afterbegin', '<p class="muted">تعذّر جلب تفاصيل هذه المباراة الآن، المعروض تصميم تجريبي.</p>');
    });
    return true;
  }

  /* ================= صفحة البطولة ================= */
  function competitionPage() {
    var league = q('league'), code = (q('code') || 'PL').toUpperCase(), main = $('compMain');
    if (!U.API) { main.innerHTML = box('الترتيب', note('تظهر البيانات بعد ربط الخزنة.')); return; }
    main.innerHTML = note('جارٍ التحميل…');
    U.loadNames().then(function () { return get(league ? '/standings?league=' + encodeURIComponent(league) : '/standings?code=' + code); }).then(function (d) {
      var name = U.compName(league ? d.competition : { code: code, name: d.competition.name });
      document.title = name + ' — AZ SPORTS';
      $('compTitle').innerHTML = img(d.competition.emblem, 48) + '<span>' + esc(name) + '</span>' + (d.season ? '<small class="muted">موسم ' + d.season + '/' + (+d.season + 1) + '</small>' : '');
      var tables = d.tables.map(function (t) {
        return (t.group ? '<h3 style="font-size:15px;margin:14px 0 8px">' + esc(t.group.replace('GROUP_', 'المجموعة ')) + '</h3>' : '') +
          '<div class="tbl-wrap"><table><thead><tr><th>المركز</th><th style="text-align:right">الفريق</th><th>لعب</th><th>فاز</th><th>تعادل</th><th>خسر</th><th>الفارق</th><th>النقاط</th></tr></thead><tbody>' +
          t.rows.map(function (r) {
            return '<tr><td><span class="pos">' + r.pos + '</span></td><td class="t"><span style="display:flex;align-items:center;gap:8px">' + img(r.team.crest, 22) + teamLink(r.team) + '</span></td><td>' + r.p + '</td><td>' + r.w + '</td><td>' + r.d + '</td><td>' + r.l + '</td><td class="ltr">' + (r.gd > 0 ? '+' : '') + r.gd + '</td><td><b>' + r.pts + '</b></td></tr>';
          }).join('') + '</tbody></table></div>';
      }).join('') || note('لا يوجد جدول ترتيب لهذه البطولة حالياً.');
      var scorers = d.scorers.length ? d.scorers.map(function (s, i) {
        return '<div class="lrow"><b class="muted" style="width:28px">' + (i + 1) + '</b>' + img(s.team.crest, 22) + '<span style="flex:1"><span class="ltr">' + esc(s.name) + '</span> <small class="muted">— ' + esc(U.ar(s.team)) + '</small></span><b>' + s.goals + '</b></div>';
      }).join('') : note(league ? 'قائمة الهدافين لهذه البطولة قريباً.' : 'لا تتوفر قائمة الهدافين.');
      var views = [box('الترتيب', tables), box('الهدافون', scorers)];
      AZ.tabs($('compTabs'), ['الترتيب', 'الهدافون'], function (i) { main.innerHTML = views[i]; });
      main.innerHTML = views[0];
    }).catch(function () { main.innerHTML = box('الترتيب', note('تعذّر جلب بيانات هذه البطولة الآن. حاول بعد قليل.')); });
  }

  /* ================= ملف الفريق ================= */
  function teamPage() {
    var name = q('name');
    if (!U.API || !name) return false;
    U.loadNames().then(function () { return get('/team?name=' + encodeURIComponent(name)); }).then(function (t) {
      var arName = U.ar({ name: name });
      document.title = arName + ' — ملف الفريق — AZ SPORTS';
      document.querySelector('nav[aria-label="مسار التنقل"] span:last-child').textContent = arName;
      document.querySelector('h1').textContent = arName;
      document.querySelector('h1 + .ltr').textContent = t.name || name;
      if (t.badge) $('tb').innerHTML = img(t.badge, 140);
      var cap = $('tb').nextElementSibling; if (cap && t.badge) cap.textContent = 'الشعار الرسمي';
      var chips = [];
      if (t.founded) chips.push('التأسيس: ' + t.founded);
      if (t.stadium) chips.push('الملعب: <span class="ltr">' + esc(t.stadium) + '</span>');
      if (t.capacity) chips.push('السعة: ' + Number(t.capacity).toLocaleString('en'));
      if (t.location) chips.push('المدينة: <span class="ltr">' + esc(t.location) + '</span>');
      document.querySelector('h1').parentNode.nextElementSibling.innerHTML = chips.map(function (c) { return '<span class="chip">' + c + '</span>'; }).join('');
      $('form').parentNode.style.display = 'none';
      var tabsEl = $('tabs'); if (tabsEl) tabsEl.style.display = 'none';
      $('ov').innerHTML = '<section class="box" style="text-align:center;padding:36px"><p class="muted" style="margin:0">مباريات الفريق وإحصائياته تُضاف في الخطوة القادمة.</p></section>';
      if (t.description) document.querySelector('h1').parentNode.insertAdjacentHTML('afterend', '<p class="muted" style="margin:0;max-width:70ch">' + esc(t.description.slice(0, 400)) + '…</p>');
    }).catch(function () {});
    return true;
  }

  /* ================= الأخبار (تيفو) ================= */
  var KIND = { transfer: 'انتقالات', injury: 'إصابات', official: 'رسمي', statement: 'تصريحات', match: 'مباريات', other: 'أخبار' };
  var CREDIT = '<a href="https://tifo.elyoxe.com" target="_blank" rel="noopener">تيفو</a>';
  function ago(iso) {
    var m = Math.max(1, Math.round((Date.now() - new Date(iso)) / 60000));
    return m < 60 ? 'قبل ' + m + ' دقيقة' : m < 1440 ? 'قبل ' + Math.round(m / 60) + ' ساعة' : 'قبل ' + Math.round(m / 1440) + ' يوم';
  }
  function newsCard(n) {
    return '<a class="card" href="' + esc(n.source.url) + '" target="_blank" rel="noopener" style="display:flex;flex-direction:column;gap:8px">' +
      (n.image ? '<img src="' + esc(n.image) + '" alt="" loading="lazy" style="width:100%;height:150px;object-fit:cover;border-radius:10px">' : '') +
      '<span style="display:flex;gap:8px;align-items:center"><span class="tag">' + (KIND[n.kind] || 'أخبار') + '</span><small class="muted">' + ago(n.at) + '</small></span>' +
      '<b style="font-size:16px;line-height:1.6">' + esc(n.title) + '</b>' +
      '<small class="muted">المصدر: ' + esc(n.source.name) + '</small></a>';
  }
  function news(boxId, limit, team) {
    var box = $(boxId); if (!box) return;
    if (!U.API) { box.innerHTML = note('تظهر الأخبار بعد ربط الخزنة.'); return; }
    get('/news' + (team ? '?team=' + team : '')).then(function (d) {
      var list = d.stories.slice(0, limit || 40);
      box.innerHTML = list.length ? list.map(newsCard).join('') + '<small class="muted" style="grid-column:1/-1">العناوين عبر ' + CREDIT + ' · الخبر الكامل عند مصدره</small>' : note('لا أخبار من مصادر موثوقة الآن.');
    }).catch(function () { box.innerHTML = note('تعذّر جلب الأخبار الآن.'); });
  }

  /* ================= اللاعبون (تيفو) ================= */
  var TIFO_COMPS = [[47, 'الدوري الإنجليزي'], [87, 'الدوري الإسباني'], [55, 'الدوري الإيطالي'], [54, 'الدوري الألماني'], [53, 'الدوري الفرنسي'],
    [42, 'دوري أبطال أوروبا'], [536, 'دوري روشن السعودي'], [519, 'الدوري المصري'], [538, 'الدوري الإماراتي'], [535, 'الدوري القطري'],
    [530, 'الدوري المغربي'], [544, 'الدوري التونسي'], [516, 'الدوري الجزائري'], [526, 'دوري أبطال أفريقيا'], [525, 'دوري أبطال آسيا للنخبة']];
  var POS = { GK: 'حارس مرمى', CB: 'قلب دفاع', LB: 'ظهير أيسر', RB: 'ظهير أيمن', LWB: 'ظهير جناح أيسر', RWB: 'ظهير جناح أيمن', DM: 'وسط دفاعي', CM: 'وسط', AM: 'وسط هجومي', LM: 'وسط أيسر', RM: 'وسط أيمن', LW: 'جناح أيسر', RW: 'جناح أيمن', ST: 'مهاجم', CF: 'مهاجم' };
  // قاموس أسماء اللاعبين العربية (برقم اللاعب عند تيفو)، والإنجليزي يبقى للمطابقة
  var PNAMES = null;
  function loadPlayers() { return PNAMES ? Promise.resolve() : fetch('assets/data/players-ar.json?v=202611271755').then(function (r) { return r.json(); }).then(function (d) { PNAMES = d; }).catch(function () { PNAMES = {}; }); }
  function pname(id, en) { var a = PNAMES && PNAMES[id]; return a ? esc(a) : '<span class="ltr">' + esc(en) + '</span>'; }
  function tteam(t) {
    var k = U.tifoTeam(t.id) || {};
    return { name: t.name || k.name, ar: t.name_ar || k.name_ar || U.ar({ name: t.name || k.name || '' }), logo: t.logo || k.logo };
  }
  function playersPage() {
    var comp = +(q('comp') || 47), main = $('plMain');
    $('compPick').innerHTML = TIFO_COMPS.map(function (c) { return '<a class="pill' + (c[0] === comp ? ' on' : '') + '" href="players.html?comp=' + c[0] + '">' + c[1] + '</a>'; }).join('');
    if (!U.API) { main.innerHTML = note('تظهر البيانات بعد ربط الخزنة.'); return; }
    main.innerHTML = note('جارٍ التحميل…');
    Promise.all([U.loadNames(), loadPlayers()]).then(function () { return get('/players?comp=' + comp); }).then(function (d) {
      var title = (TIFO_COMPS.find(function (c) { return c[0] === comp; }) || [0, ''])[1];
      document.title = 'اللاعبون — ' + title + ' — AZ SPORTS';
      function list(rows, unit) {
        return rows.length ? rows.map(function (r, i) {
          var t = tteam(r.team);
          return '<a class="lrow" href="player.html?id=' + r.id + '"><b class="muted" style="width:28px">' + (i + 1) + '</b>' + img(t.logo, 24) +
            '<span style="flex:1">' + pname(r.id, r.name) + ' <small class="muted">— ' + esc(t.ar) + '</small></span><b>' + esc(r.value) + '</b><small class="muted">' + unit + '</small></a>';
        }).join('') : note('لا تتوفر هذه القائمة لهذه البطولة.');
      }
      var views = [box('الهدافون', list(d.lists.goals, 'هدف')), box('صنّاع الأهداف', list(d.lists.assists, 'تمريرة')),
        box('الأهداف + الصناعة', list(d.lists.goals_assists, '')), box('الأعلى تقييماً', list(d.rated, ''))];
      var tabsEl = $('plTabs'), fresh = tabsEl.cloneNode(false); tabsEl.parentNode.replaceChild(fresh, tabsEl);
      AZ.tabs(fresh, ['الهدافون', 'صنّاع الأهداف', 'أهداف + صناعة', 'الأعلى تقييماً'], function (i) { main.innerHTML = views[i] + credit(); });
      main.innerHTML = views[0] + credit();
    }).catch(function () { main.innerHTML = box('اللاعبون', note('تعذّر جلب بيانات اللاعبين الآن.')); });
  }
  function credit() { return '<small class="muted">بيانات اللاعبين عبر ' + CREDIT + '</small>'; }

  function playerPage() {
    var id = q('id'), main = $('pMain');
    if (!U.API || !id) { main.innerHTML = note('اختر لاعباً من صفحة اللاعبين.'); return; }
    Promise.all([U.loadNames(), loadPlayers()]).then(function () { return get('/player?id=' + encodeURIComponent(id)); }).then(function (p) {
      var t = tteam({ id: p.team });
      var arName = PNAMES[p.id];
      document.title = (arName || p.name) + ' — AZ SPORTS';
      var age = p.dob ? Math.floor((Date.now() - new Date(p.dob)) / 31557600000) : null;
      $('pHead').innerHTML = '<div style="display:flex;gap:20px;align-items:center;flex-wrap:wrap">' + img(t.logo, 72) +
        '<div style="display:flex;flex-direction:column;gap:8px"><div style="display:flex;align-items:baseline;gap:12px;flex-wrap:wrap"><h1 style="font-size:34px">' + esc(arName || p.name) + '</h1>' + (arName ? '<span class="muted ltr">' + esc(p.name) + '</span>' : '') + '</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap">' + (t.ar ? '<span class="chip">' + esc(t.ar) + '</span>' : '') +
        (p.position ? '<span class="chip">' + (POS[p.position] || esc(p.position)) + '</span>' : '') + (p.number ? '<span class="chip">رقم ' + p.number + '</span>' : '') +
        (age ? '<span class="chip">العمر ' + age + '</span>' : '') + '</div></div></div>';
      var kpi = function (l, v) { return '<div class="kpi"><small>' + l + '</small><b>' + (v == null ? '—' : v) + '</b></div>'; };
      var stats = '<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px">' +
        kpi('الدقائق', p.minutes) + kpi('الأهداف', p.goals) + kpi('الصناعة', p.assists) + kpi('التسديدات', p.shots) + kpi('الفرص المصنوعة', p.chances) + kpi('التقييم', p.rating) + '</div>';
      var log = p.matches.length ? p.matches.map(function (m) {
        var opp = tteam({ id: m.opp });
        return '<div class="lrow"><small class="muted ltr" style="width:90px">' + esc(m.date) + '</small><span style="flex:1">ضد ' + esc(opp.ar || '—') + ' <b class="ltr score">' + m['for'] + ' - ' + m.against + '</b></span>' +
          '<small class="muted">' + m.minutes + "'</small>" + (m.goals ? '<span class="tag">⚽ ' + m.goals + '</span>' : '') + (m.assists ? '<span class="tag">🅰 ' + m.assists + '</span>' : '') +
          '<b style="width:40px;text-align:center">' + (m.rating == null ? '—' : m.rating) + '</b></div>';
      }).join('') : note('لا مباريات مسجلة هذا الموسم.');
      main.innerHTML = box('إحصائيات الموسم ' + esc(p.season || ''), stats) + box('آخر المباريات', log) + credit();
    }).catch(function () { main.innerHTML = box('اللاعب', note('تعذّر جلب بيانات هذا اللاعب الآن.')); });
  }

  window.AZPages = { match: matchPage, competition: competitionPage, team: teamPage, news: news, players: playersPage, player: playerPage };
})();
