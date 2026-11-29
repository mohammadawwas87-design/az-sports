/* AZ SPORT — لوحة التحرير: كتابة الأخبار الحصرية ونشرها */
(function () {
  'use strict';
  var API = (window.AZ_CONFIG && window.AZ_CONFIG.API_BASE || '').replace(/\/$/, '');
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var PW = '';
  try { PW = sessionStorage.getItem('az-admin') || ''; } catch (e) {}
  var imageData = null, editingId = null;

  function call(path, body) {
    return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Admin': PW }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || r.status); return j; }); });
  }
  function msg(t, ok) { var m = $('msg'); m.textContent = t; m.style.color = ok ? 'var(--ok)' : 'var(--bad)'; }

  var AI_ON = false;
  function showEditor(r) {
    $('login').hidden = true; $('editor').hidden = false; loadList(); loadMatches(); if (window.AZStatsAdmin) AZStatsAdmin.init(PW); if (window.AZRP) AZRP.init(PW); if (window.AZEncAdmin) AZEncAdmin.init(PW); if (window.AZDeskAdmin) { AZDeskAdmin.init(PW); document.addEventListener('az-desks', loadList, { once: true }); }
    AI_ON = !!(r && r.ai);
    $('aiState').textContent = AI_ON ? '· مفعّل (مجاني، حتى 30 خبراً يومياً)' : '· غير مفعّل بعد: يجلب الوقائع فقط';
    $('aiBtn').disabled = !AI_ON;
  }
  $('loginForm').addEventListener('submit', function (e) {
    e.preventDefault(); PW = $('pw').value;
    call('/admin/check').then(function (r) { try { sessionStorage.setItem('az-admin', PW); } catch (e) {} showEditor(r); })
      .catch(function (err) { $('loginMsg').textContent = /مخزن/.test(err.message) ? 'مخزن الأخبار غير مربوط بعد في Cloudflare.' : 'كلمة السر غير صحيحة.'; });
  });
  if (PW) call('/admin/check').then(showEditor).catch(function () {});

  // الصورة: تصغير داخل المتصفح إلى 1600 بكسل كحد أقصى
  $('image').addEventListener('change', function () {
    var f = this.files[0]; if (!f) return;
    var img = new Image(), url = URL.createObjectURL(f);
    img.onload = function () {
      var k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      imageData = c.toDataURL('image/jpeg', 0.85);
      $('preview').innerHTML = '<img src="' + imageData + '" alt="" style="max-width:100%;border-radius:12px">';
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });

  $('artForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var b = { id: editingId || undefined, title: $('title').value.trim(), summary: $('summary').value.trim(), body: $('body').value.trim(), category: $('category').value,
      author: $('author').value.trim() || 'فريق تحرير AZ SPORT', imageCredit: $('credit').value.trim(), sources: $('sources').value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean) };
    if (imageData) b.imageData = imageData;
    if (imageData && !b.imageCredit) { msg('اكتب مصدر الصورة أو اسم المصوّر (وتأكد أن لديكم حق نشرها).'); return; }
    msg('جارٍ النشر…', true);
    call('/admin/article', b).then(function (r) {
      msg('✓ تم النشر', true);
      $('artForm').reset(); $('preview').innerHTML = ''; imageData = null; editingId = null;
      loadList();
      $('lastLink').innerHTML = '<a class="btn ghost" href="news.html?az=' + encodeURIComponent(r.id) + '" target="_blank">افتح الخبر المنشور ↗</a>';
    }).catch(function (err) { msg('تعذّر النشر: ' + err.message); });
  });

  function loadList() {
    fetch(API + '/articles').then(function (r) { return r.json(); }).then(function (d) {
      $('list').innerHTML = (d.articles || []).map(function (a) {
        return '<div class="lrow"><span style="flex:1"><a href="news.html?az=' + encodeURIComponent(a.id) + '" target="_blank">' + esc(a.title) + '</a> <small class="muted">' + esc(a.category) + ' · ' + new Date(a.at).toLocaleString('ar') + '</small></span>' +
          (window.AZDeskAdmin ? AZDeskAdmin.select('article', a.id, a.desk) : '') + '<button class="btn ghost" type="button" data-edit="' + esc(a.id) + '" style="height:34px">تعديل</button><button class="btn ghost" type="button" data-del="' + esc(a.id) + '" style="height:34px;color:var(--bad)">حذف</button></div>';
      }).join('') || '<p class="muted">لا أخبار منشورة بعد.</p>';
    });
  }
  $('list').addEventListener('click', function (e) {
    var d = e.target.closest('[data-del]'), ed = e.target.closest('[data-edit]');
    if (d && confirm('حذف هذا الخبر نهائياً؟')) call('/admin/delete', { id: d.dataset.del }).then(loadList);
    if (ed) fetch(API + '/article?id=' + encodeURIComponent(ed.dataset.edit)).then(function (r) { return r.json(); }).then(function (a) {
      editingId = a.id; $('title').value = a.title; $('summary').value = a.summary || ''; $('body').value = a.body; $('category').value = a.category;
      $('author').value = a.author || ''; $('credit').value = a.imageCredit || ''; $('sources').value = (a.sources || []).join('\n');
      $('preview').innerHTML = a.image ? '<img src="' + esc(a.image) + '" alt="" style="max-width:100%;border-radius:12px">' : '';
      window.scrollTo({ top: 0, behavior: 'smooth' }); msg('تعديل خبر منشور', true);
    });
  });

  // مسودة تقرير من مباراة منتهية (نص أصلي من أرقام المباراة، للمحرر أن يعدّله قبل النشر)
  function loadMatches() {
    var d = new Date(Date.now() - 864e5).toISOString().slice(0, 10), t = new Date().toISOString().slice(0, 10);
    Promise.all([d, t].map(function (x) { return fetch(API + '/matches?date=' + x).then(function (r) { return r.json(); }).catch(function () { return { matches: [] }; }); })).then(function (r) {
      var ms = r[0].matches.concat(r[1].matches).filter(function (m) { return /^tf/.test(m.id) && m.status === 'FINISHED'; });
      $('matchPick').innerHTML = '<option value="">— اختر مباراة منتهية —</option>' + ms.slice(0, 300).map(function (m) {
        return '<option value="' + m.id.slice(2) + '">' + esc(m.home.name) + ' ' + m.score.home + '-' + m.score.away + ' ' + esc(m.away.name) + ' · ' + esc(m.competition.name) + '</option>';
      }).join('');
    });
  }
  $('draftBtn').addEventListener('click', function () {
    var id = $('matchPick').value; if (!id) return;
    $('aiMsg').textContent = 'جارٍ جلب وقائع المباراة…';
    AZPages.reportDraft(id).then(function (r) {
      $('facts').value = r.body; $('aiKind').value = 'report';
      if (!AI_ON) { $('title').value = r.title; $('summary').value = r.summary; $('body').value = r.body; $('category').value = r.category; }
      $('aiMsg').textContent = AI_ON ? '✓ الوقائع جاهزة، اضغط «اكتب الخبر»' : '✓ وُضعت مسودة جاهزة في النموذج، راجعها قبل النشر';
    }).catch(function () { $('aiMsg').textContent = 'تعذّر جلب الوقائع'; });
  });
  $('autoBtn').addEventListener('click', function () {
    var b = this; b.disabled = true; $('autoMsg').textContent = 'يعمل… (حتى دقيقة)';
    call('/admin/autopilot').then(function (r) {
      $('autoMsg').textContent = r.published ? (r.published.length ? '✓ نُشر ' + r.published.length + ' خبر' : 'لا مباريات جديدة تستحق النشر الآن') : (r.skipped || '');
      loadList();
    }).catch(function (e) { $('autoMsg').textContent = e.message; }).then(function () { b.disabled = false; });
  });
  $('aiBtn').addEventListener('click', function () {
    var facts = $('facts').value.trim(); if (facts.length < 20) { $('aiMsg').textContent = 'اكتب الوقائع أولاً'; return; }
    var btn = this; btn.disabled = true; $('aiMsg').textContent = 'المساعد يكتب… (10 إلى 30 ثانية)';
    call('/admin/ai', { facts: facts, kind: $('aiKind').value }).then(function (r) {
      $('title').value = r.title; $('summary').value = r.summary; $('body').value = r.body;
      if ($('aiKind').value === 'report') $('category').value = 'تقارير المباريات';
      $('aiMsg').textContent = '✓ المسودة جاهزة في النموذج تحت. راجعها وتأكد من كل رقم قبل النشر (باقي اليوم: ' + r.left + ')';
      $('title').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }).catch(function (e) { $('aiMsg').textContent = e.message; }).then(function () { btn.disabled = false; });
  });
})();

// المشرف التحريري: ملاحظاته الحالية وسجل تقييماته
(function () {
  var API = (window.AZ_CONFIG && window.AZ_CONFIG.API_BASE) || '';
  var el = document.getElementById('edNotes'); if (!el || !API) return;
  fetch(API + '/editor').then(function (r) { return r.json(); }).then(function (d) {
    var c = d.current;
    if (!c) { el.textContent = 'تبدأ المراجعة مع أول خبر جديد.'; return; }
    var esc = function (t) { return String(t).replace(/[&<>"]/g, function (x) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[x]; }); };
    el.innerHTML = '<p style="margin:0 0 8px">آخر خبر رُوجع: <b>' + esc(c.title) + '</b>' + (c.score ? ' — التقييم ' + c.score + '/10' : '') + ' · عدد المراجعات ' + c.reviews + '</p><ol style="margin:0;padding-inline-start:20px;line-height:1.9;color:var(--tx)">' + c.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ol>' +
      (d.log && d.log.length > 1 ? '<p style="margin:10px 0 0">تطور التقييم: ' + d.log.slice(0, 10).reverse().map(function (x) { return x.score || '–'; }).join(' ← ') + '</p>' : '');
  }).catch(function () { el.textContent = 'تعذّر الجلب.'; });
})();
