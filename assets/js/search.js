/* AZ SPORT — البحث الفوري: أندية، لاعبون، بطولات (بالعربي أو الإنجليزي) */
function azSearch() {
  'use strict';
  var API = (window.AZ_CONFIG && window.AZ_CONFIG.API_BASE || '').replace(/\/$/, '');
  var input = document.querySelector('.hdr .search input');
  if (!input || !API) return;
  var label = input.closest('.search');
  label.style.position = 'relative';
  var box = document.createElement('div');
  box.className = 'search-drop'; box.hidden = true; box.setAttribute('role', 'listbox');
  label.appendChild(box);

  var IDX = null, PN = {}, loading = null;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  // توحيد الكتابة: بلا تشكيل ولا همزات مختلفة، وبلا لكنات لاتينية
  function nz(s) {
    return String(s || '').normalize('NFKD').replace(/[̀-ًͯ-ْـ]/g, '').toLowerCase()
      .replace(/[أإآا]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/[^a-z0-9ء-ي ]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function load() {
    if (loading) return loading;
    loading = Promise.all([
      fetch(API + '/search').then(function (r) { return r.json(); }),
      fetch('assets/data/players-ar.json').then(function (r) { return r.json(); }).catch(function () { return {}; }),
      fetch(API + '/pnames').then(function (r) { return r.json(); }).catch(function () { return {}; })
    ]).then(function (x) {
      PN = {}; Object.keys(x[2] || {}).forEach(function (k) { PN[k] = x[2][k]; }); Object.keys(x[1] || {}).forEach(function (k) { PN[k] = x[1][k]; });
      var d = x[0], teamsById = {};
      var teams = (d.teams || []).map(function (t) { teamsById[t[0]] = t; return { k: 'team', id: t[0], en: t[1], ar: t[2], s: nz(t[1] + ' ' + t[2]) }; });
      var comps = (d.comps || []).map(function (c) { return { k: 'comp', id: c[0], en: c[1], ar: c[2], s: nz(c[1] + ' ' + c[2]) }; });
      var players = (d.players || []).map(function (p) { var ar = PN[p[0]] || ''; var t = teamsById[p[2]]; return { k: 'player', id: p[0], en: p[1], ar: ar, team: t ? (t[2] || t[1]) : '', s: nz(p[1] + ' ' + ar) }; });
      IDX = { teams: teams, comps: comps, players: players };
    });
    return loading;
  }
  function rank(list, q, n) {
    var out = [];
    for (var i = 0; i < list.length && out.length < 60; i++) {
      var p = list[i].s.indexOf(q);
      if (p < 0) continue;
      out.push([p === 0 ? 0 : list[i].s.indexOf(' ' + q) >= 0 ? 1 : 2, list[i]]);
    }
    return out.sort(function (a, b) { return a[0] - b[0]; }).slice(0, n).map(function (x) { return x[1]; });
  }
  function item(r) {
    var href = r.k === 'team' ? 'team.html?tid=' + r.id + '&name=' + encodeURIComponent(r.en)
      : r.k === 'comp' ? 'competition.html?tifo=' + r.id : 'player.html?id=' + r.id;
    var icon = r.k === 'team' ? '<img src="https://images.fotmob.com/image_resources/logo/teamlogo/' + r.id + '.png" alt="" width="22" height="22" loading="lazy">'
      : r.k === 'comp' ? '<img src="https://images.fotmob.com/image_resources/logo/leaguelogo/' + r.id + '.png" alt="" width="22" height="22" loading="lazy">' : '<span class="avatar" style="width:24px;height:24px;font-size:11px;border-width:1px">' + esc((r.ar || r.en).charAt(0)) + '</span>';
    return '<a role="option" href="' + href + '">' + icon + '<span><b>' + esc(r.ar || r.en) + '</b>' + (r.ar && r.en ? ' <small class="ltr">' + esc(r.en) + '</small>' : '') +
      (r.team ? '<small> · ' + esc(r.team) + '</small>' : '') + '</span></a>';
  }
  function render() {
    var q = nz(input.value);
    if (q.length < 2) { box.hidden = true; return; }
    if (!IDX) { box.hidden = false; box.innerHTML = '<p>جارٍ تجهيز البحث…</p>'; load().then(render); return; }
    var t = rank(IDX.teams, q, 6), c = rank(IDX.comps, q, 4), p = rank(IDX.players, q, 8);
    var html = (t.length ? '<h4>الأندية والمنتخبات</h4>' + t.map(item).join('') : '') + (c.length ? '<h4>البطولات</h4>' + c.map(item).join('') : '') + (p.length ? '<h4>اللاعبون</h4>' + p.map(item).join('') : '');
    box.innerHTML = html || '<p class="nores">لا نتائج لـ «' + esc(input.value) + '»</p>';
    box.hidden = false;
    // (ح) لاعبون خارج تغطيتنا (ميسي، نيمار…) من ويكي داتا
    clearTimeout(wtimer);
    var raw = input.value.trim();
    if (raw.length >= 3 && p.length < 4) wtimer = setTimeout(function () { world(raw, p); }, 350);
  }
  var wtimer, WCACHE = {};
  function world(raw, local) {
    var go = WCACHE[raw] ? Promise.resolve(WCACHE[raw]) : fetch(API + '/psearch?q=' + encodeURIComponent(raw)).then(function (r) { return r.json(); });
    box.insertAdjacentHTML('beforeend', '<p class="wload">نبحث عن لاعبين من حول العالم…</p>');
    go.then(function (d) {
      WCACHE[raw] = d;
      if (input.value.trim() !== raw) return;
      var w = box.querySelector('.wload'); if (w) w.remove();
      var have = local.map(function (x) { return nz(x.en); });
      var list = (d.players || []).filter(function (x) { return have.indexOf(nz(x.name_en)) < 0; }).slice(0, 5);
      if (!list.length) return;
      var nr = box.querySelector('.nores'); if (nr) nr.remove();
      box.insertAdjacentHTML('beforeend', '<h4>لاعبون من حول العالم</h4>' + list.map(function (x) {
        var n = x.name_ar || x.name_en;
        var ic = x.image ? '<img src="' + esc(x.image.replace('width=330', 'width=60')) + '" alt="" width="24" height="24" loading="lazy" referrerpolicy="no-referrer" style="border-radius:50%;object-fit:cover;object-position:top">' : '<span class="avatar" style="width:24px;height:24px;font-size:11px;border-width:1px">' + esc(n.charAt(0)) + '</span>';
        return '<a role="option" href="player.html?wd=' + x.qid + '">' + ic + '<span><b>' + esc(n) + '</b>' + (x.club_ar ? '<small> · ' + esc(x.club_ar) + '</small>' : '') + (x.nationality_ar ? '<small> · ' + esc(x.nationality_ar) + '</small>' : '') + '</span></a>';
      }).join(''));
      box.hidden = false;
    }).catch(function () { var w = box.querySelector('.wload'); if (w) w.remove(); });
  }
  var timer;
  input.addEventListener('focus', function () { load(); });
  input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(render, 120); });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { var a = box.querySelector('a'); if (a) { e.preventDefault(); location.href = a.href; } }
    if (e.key === 'Escape') { box.hidden = true; input.blur(); }
  });
  document.addEventListener('click', function (e) { if (!label.contains(e.target)) box.hidden = true; });
}
// الرأس يُبنى بعد تحميل السكربتات، فننتظر اكتمال الصفحة
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', azSearch); else azSearch();
