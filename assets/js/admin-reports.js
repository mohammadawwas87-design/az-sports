/* لوحة إدارة تقارير AZ SPORT (محمية بكلمة سر التحرير على الخادم) */
(function () {
  'use strict';
  var API = ((window.AZ_CONFIG && AZ_CONFIG.API_BASE) || '').replace(/\/$/, ''), PW = '', D = null, TAB = 'all';
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function call(p, b) {
    return fetch(API + '/admin/rp/' + p, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Admin': PW }, body: JSON.stringify(b || {}) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || r.status); return j; }); });
  }
  function msg(t, ok) { var m = $('rpaMsg'); m.textContent = t; m.style.color = ok === false ? 'var(--bad)' : ok ? 'var(--ok)' : ''; }
  function busy(btn, on) { if (!btn) return; btn.disabled = on; if (on) { btn.dataset.t = btn.textContent; btn.textContent = 'جارٍ العمل… (قد يستغرق دقيقة)'; } else if (btn.dataset.t) btn.textContent = btn.dataset.t; }
  var ST = { published: ['منشور', 'ok'], draft: ['مسودة', 'warn'], review: ['بانتظار المراجعة', 'warn'], archived: ['مؤرشف', 'mut'] };
  function when(iso) { return iso ? new Date(iso).toLocaleString('ar', { timeZone: 'Asia/Dubai', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''; }

  function load() {
    return call('list').then(function (d) {
      D = d; var s = d.stats;
      var K = [['تقارير اليوم', s.today], ['الإجمالي', s.total], ['المباريات', s.match], ['اللاعبون', s.player], ['المنشورة', s.published], ['المسودات', s.drafts], ['تحتاج مراجعة', s.review], ['أخطاء اليوم', s.errors],
        ['خدمة الكتابة', s.gemini], ['طلبات اليوم', s.usage + ' / ' + d.cfg.dailyCap], ['مزود البيانات', s.provider]];
      $('rpaStats').innerHTML = K.map(function (k) { return '<div class="kpi"><small>' + esc(k[0]) + '</small><b>' + esc(k[1]) + '</b></div>'; }).join('');
      $('rpaMatch').innerHTML = '<option value="">— اختر مباراة من أهم مباريات الساعات القادمة —</option>' + (d.candidates || []).map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.home + ' × ' + c.away) + ' — ' + esc(when(c.kickoff)) + '</option>'; }).join('');
      var f = $('rpaCfg'), c = d.cfg;
      ['matchPerDay', 'playerPerDay', 'dailyCap'].forEach(function (k) { f[k].value = c[k]; });
      f.comps.value = (c.comps || []).join(', '); f.picks.value = (c.picks || []).join(', ');
      ['auto', 'autoPublish', 'grounding'].forEach(function (k) { f[k].checked = !!c[k]; });
      $('rpaLog').innerHTML = (d.log || []).map(function (l) { return '<div style="padding:4px 0;border-bottom:1px solid var(--line)"><b style="color:' + (l.kind === 'error' ? 'var(--bad)' : 'var(--tx2)') + '">' + esc(when(l.at)) + '</b> — ' + esc(l.msg) + '</div>'; }).join('') || 'لا يوجد سجل بعد.';
      tabs(); draw();
    }).catch(function (e) { $('rpaStats').innerHTML = '<p style="color:var(--bad)">' + esc(e.message) + '</p>'; });
  }
  function tabs() {
    var T = [['all', 'الكل'], ['published', 'المنشورة'], ['review', 'تحتاج مراجعة'], ['draft', 'المسودات'], ['archived', 'المؤرشفة']];
    $('rpaTabs').innerHTML = T.map(function (t) { return '<button type="button" class="pill' + (TAB === t[0] ? ' on' : '') + '" data-t="' + t[0] + '">' + t[1] + '</button>'; }).join('');
  }
  function draw() {
    var L = (D.list || []).filter(function (x) { return TAB === 'all' ? x.status !== 'archived' : TAB === 'review' ? (x.status === 'review' || !x.verifyOk) : x.status === TAB; });
    $('rpaList').innerHTML = L.length ? L.map(function (x) {
      var st = ST[x.status] || [x.status, 'mut'];
      return '<div class="rpa-row"><div style="flex:1;min-width:0"><b>' + esc(x.title) + '</b><small class="muted" style="display:block">' + (x.kind === 'match' ? (x.phase === 'final' ? 'تقرير نهائي' : 'تقرير مباراة') : 'تقرير لاعب') + ' · ' + esc(x.compName || '') + ' · ' + esc(when(x.updated || x.at)) + (x.verifyOk === false ? ' · <span style="color:var(--bad)">فشل التحقق</span>' : '') + '</small></div>' +
        '<span class="rpa-st s-' + st[1] + '">' + st[0] + '</span>' + (window.AZDeskAdmin ? AZDeskAdmin.select('report', x.slug, x.desk) : '') + '<div class="rpa-act">' +
        (x.status === 'published' ? '<a class="btn ghost sm" href="reports/' + encodeURIComponent(x.slug) + '" target="_blank">معاينة</a>' : '') +
        '<button class="btn ghost sm" data-a="edit" data-s="' + esc(x.slug) + '">تعديل</button>' +
        (x.status === 'published' ? '<button class="btn ghost sm" data-a="draft" data-s="' + esc(x.slug) + '">إلغاء النشر</button>' : '<button class="btn sm" data-a="published" data-s="' + esc(x.slug) + '">نشر</button>') +
        (x.status !== 'archived' ? '<button class="btn ghost sm" data-a="archived" data-s="' + esc(x.slug) + '">أرشفة</button>' : '') +
        '<button class="btn ghost sm" data-a="regen" data-s="' + esc(x.slug) + '">إعادة توليد</button>' +
        (x.kind === 'match' && x.phase !== 'final' ? '<button class="btn ghost sm" data-a="final" data-s="' + esc(x.slug) + '">التقرير النهائي</button>' : '') + '</div></div>';
    }).join('') : '<p class="muted">لا توجد تقارير هنا.</p>';
  }
  function edit(slug) {
    call('get', { slug: slug }).then(function (r) {
      var secs = [].concat((r.final && r.final.sections) || [], r.sections || []).filter(function (s) { return s.body != null || s.list; });
      var e = $('rpaEdit'); e.hidden = false;
      e.innerHTML = '<div class="box" style="padding:16px;border-color:var(--gold)"><h2 style="font-size:17px;margin-bottom:10px">تعديل التقرير</h2>' +
        (r.verify && r.verify.issues && r.verify.issues.length ? '<p style="color:var(--bad);margin:0 0 8px">ملاحظات التحقق: ' + esc(r.verify.issues.join('، ')) + '</p>' : '') +
        '<label>العنوان<input class="inp" id="rpeT" maxlength="160" value="' + esc(r.title) + '"></label><label>الملخص<textarea class="inp" id="rpeS" rows="2">' + esc(r.summary) + '</textarea></label>' +
        secs.map(function (s) { return '<label>' + esc(s.h) + '<textarea class="inp rpe-sec" data-k="' + esc(s.key) + '" rows="' + (s.list ? 4 : 5) + '">' + esc(s.list ? s.list.join('\n') : s.body) + '</textarea></label>'; }).join('') +
        '<div style="display:flex;gap:8px;margin-top:10px"><button class="btn" type="button" id="rpeSave">حفظ التعديلات</button><button class="btn ghost" type="button" id="rpeClose">إغلاق</button></div></div>';
      $('rpeClose').onclick = function () { e.hidden = true; e.innerHTML = ''; };
      $('rpeSave').onclick = function () {
        var sections = {}; Array.prototype.forEach.call(e.querySelectorAll('.rpe-sec'), function (t) { sections[t.dataset.k] = t.value; });
        call('save', { slug: slug, title: $('rpeT').value, summary: $('rpeS').value, sections: sections }).then(function () { msg('حُفظ التعديل ✓', true); e.hidden = true; load(); }).catch(function (x) { msg(x.message, false); });
      };
      e.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }).catch(function (x) { msg(x.message, false); });
  }
  function init(pw) {
    PW = pw; if (!$('rpAdmin')) return; load(); document.addEventListener('az-desks', function () { if (D) draw(); }, { once: true });
    $('rpaTabs').addEventListener('click', function (e) { var b = e.target.closest('[data-t]'); if (b) { TAB = b.dataset.t; tabs(); draw(); } });
    $('rpaList').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-a]'); if (!b) return; var a = b.dataset.a, s = b.dataset.s;
      if (a === 'edit') return edit(s);
      busy(b, true);
      var p = a === 'regen' ? call('regen', { slug: s }) : a === 'final' ? call('gen', { final: s }) : call('status', { slug: s, status: a });
      p.then(function (r) { msg(r.skipped ? 'لم يتم: ' + r.skipped : 'تم ✓', !r.skipped); load(); }).catch(function (x) { busy(b, false); msg(x.message, false); });
    });
    $('rpaTest').onclick = function () { var b = this; busy(b, true); call('test').then(function (r) { busy(b, false); msg('الاتصال يعمل ✓ (' + r.model + ')', true); load(); }).catch(function (x) { busy(b, false); msg('الاتصال لا يعمل: ' + x.message, false); }); };
    $('rpaRun').onclick = function () { var b = this; busy(b, true); call('run').then(function (r) { busy(b, false); msg(r.skipped ? r.skipped : r.error ? r.error : 'انتهت الدورة: ' + ((r.done || []).length) + ' عملية', !r.error); load(); }).catch(function (x) { busy(b, false); msg(x.message, false); }); };
    $('rpaGenM').onclick = function () { var b = this, v = $('rpaMatch').value; if (!v) return msg('اختر مباراة أولاً', false); busy(b, true); call('gen', { match: v }).then(function (r) { busy(b, false); msg('أُنشئ التقرير ✓', true); load(); }).catch(function (x) { busy(b, false); msg(x.message, false); }); };
    $('rpaPQ').addEventListener('input', function () {
      var q = this.value.trim().toLowerCase(); if (q.length < 2 || /^\d+$/.test(q)) { $('rpaPRes').innerHTML = ''; return; }
      $('rpaPRes').innerHTML = ((D && D.players) || []).filter(function (p) { return (p.name + ' ' + p.en).toLowerCase().indexOf(q) >= 0; }).slice(0, 8)
        .map(function (p) { return '<button type="button" data-id="' + esc(p.id) + '">' + esc(p.name) + ' <small class="muted">' + esc(p.team) + '</small></button>'; }).join('');
    });
    $('rpaPRes').addEventListener('click', function (e) { var b = e.target.closest('[data-id]'); if (b) { $('rpaPQ').value = b.dataset.id; $('rpaPRes').innerHTML = ''; } });
    $('rpaGenP').onclick = function () { var b = this, v = $('rpaPQ').value.trim(); if (!/^\d+$/.test(v)) return msg('اكتب رقم اللاعب (أو اختره من نتائج البحث)', false); busy(b, true); call('gen', { player: v }).then(function () { busy(b, false); msg('أُنشئ تقرير اللاعب ✓', true); load(); }).catch(function (x) { busy(b, false); msg(x.message, false); }); };
    $('rpaCfg').addEventListener('submit', function (e) {
      e.preventDefault(); var f = this, L = function (v) { return v.split(/[,،\s]+/).filter(Boolean); };
      call('cfg', { matchPerDay: f.matchPerDay.value, playerPerDay: f.playerPerDay.value, dailyCap: f.dailyCap.value, comps: L(f.comps.value), picks: L(f.picks.value), auto: f.auto.checked, autoPublish: f.autoPublish.checked, grounding: f.grounding.checked })
        .then(function () { msg('حُفظت الإعدادات ✓', true); load(); }).catch(function (x) { msg(x.message, false); });
    });
  }
  window.AZRP = { init: init };
})();
