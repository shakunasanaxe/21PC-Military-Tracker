/* Static build of the Chinese Military 2027 Tracker.
   A small stand-in for the dashboard runtime: dash.data / dash.draw / dash.setLink, reading from data.js and articles.js. */
window.dash = (function () {
  var reg = {};
  function data(id) { var d = window.MIL_DATA[id]; return d ? { status: 'ok', data: d } : { status: 'error', data: null }; }
  function run(n, fn) { Array.prototype.forEach.call(document.querySelectorAll('[data-draw="' + n + '"]'), function (e) { fn(e); }); }
  function draw(n, fn) { if (fn) { reg[n] = fn; run(n, fn); } else if (reg[n]) { run(n, reg[n]); } }
  function setLink(h) { try { history.replaceState(null, '', '#' + h); } catch (e) {} }
  return { data: data, draw: draw, setLink: setLink };
})();
window.d3 = { format: function () { return function (n) { return Number(n).toLocaleString('en-US'); }; } };

(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var num = d3.format(',');
  var rowsOf = function (id) {
    var g = dash.data(id);
    return g.status === 'ok' && Array.isArray(g.data) ? g.data : null;
  };
  var C = { wine: '#620d3c', gold: '#f1a222', pos: '#2f6b4a', slate: '#4a5a7a', bronze: '#a8703a', neg: '#a3282d', mute: '#8a8582' };
  var BANDS = ['Retirement expected', 'Unlikely', 'Possible', 'Likely', 'Very likely'];
  function mk(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }

  /* ---------- tabs ---------- */
  var booted = false;
  function showTab(id) {
    var ok = $$('[data-pane]').some(function (p) { return p.dataset.pane === id; }) ? id : 'overview';
    $$('[data-pane]').forEach(function (p) { p.hidden = p.dataset.pane !== ok; });
    $$('.tab[data-tabbtn]').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.tabbtn === ok)); });
    dash.setLink('tab-' + ok);
    var top = $('#top'); if (top && top.scrollIntoView && booted) top.scrollIntoView();
  }
  $$('[data-tabbtn]').forEach(function (b) { b.addEventListener('click', function () { showTab(b.dataset.tabbtn); }); });
  var m = location.hash.match(/^#tab-([a-z]+)/);
  showTab(m ? m[1] : 'overview');
  booted = true;
  $$('[data-goto]').forEach(function (b) { b.addEventListener('click', function () { showTab(b.dataset.goto); }); });
  $$('#totop').forEach(function (b) { b.addEventListener('click', function () { var t = $('#top'); if (t) t.scrollIntoView(); }); });

  function showSub(g, id) {
    $$('[data-subpane]').forEach(function (p) { if (p.dataset.group === g) p.hidden = p.dataset.subpane !== id; });
    $$('.subnav[data-group="' + g + '"] .sub').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.sub === id)); });
  }
  $$('.subnav').forEach(function (nav) {
    $$('.sub', nav).forEach(function (b) { b.addEventListener('click', function () { showSub(nav.dataset.group, b.dataset.sub); }); });
  });

  /* ---------- takeaways ---------- */
  dash.draw('take', function (el) {
    var rows = rowsOf('mil_takeaways');
    if (!rows) { el.textContent = '—'; return; }
    var mine = rows.filter(function (r) { return r.view === el.dataset.view; }).sort(function (a, b) { return a.n - b.n; });
    var frag = document.createDocumentFragment();
    mine.forEach(function (r) {
      var d = document.createElement('div');
      d.appendChild(mk('span', 'code', 'T.0' + r.n));
      d.appendChild(mk('p', '', r.text));
      frag.appendChild(d);
    });
    el.replaceChildren(frag);
  });

  /* ---------- table views ---------- */
  var V = {
    seats: { src: 'mil_organs', draw: 'seats-body', pre: function (r) { return r.group === 'CMC seats' && r.status !== 'Removed'; } },
    organs: { src: 'mil_organs', draw: 'organs-body', pre: function (r) { return r.group !== 'CMC seats'; } },
    passed: { src: 'mil_alt', draw: 'passed-body', pre: function (r) { return r.watch === 'Passed over'; } },
    alt: { src: 'mil_alt', draw: 'alt-body' },
    full: { src: 'mil_full', draw: 'full-body' },
    pool: { src: 'mil_pool', draw: 'pool-body' },
    lex: { src: 'mil_lex', draw: 'lex-body' },
    events: { src: 'mil_events', draw: 'events-body' },
    plarem: { src: 'mil_removed', draw: 'plarem-body' }
  };
  var S = {};
  Object.keys(V).forEach(function (k) { S[k] = { q: '', sort: null, dir: 1, f: {} }; });
  var textCache = new WeakMap();
  function hay(r) {
    var h = textCache.get(r);
    if (h === undefined) { h = Object.keys(r).map(function (k) { return r[k]; }).join(' ').toLowerCase(); textCache.set(r, h); }
    return h;
  }
  function cmp(a, b) {
    if (a == null && b == null) return 0;
    if (a == null) return 1;
    if (b == null) return -1;
    if (typeof a === 'number' && typeof b === 'number') return a - b;
    var na = parseFloat(a), nb = parseFloat(b);
    if (!isNaN(na) && !isNaN(nb) && String(na) === String(a) && String(nb) === String(b)) return na - nb;
    return String(a).localeCompare(String(b));
  }
  function select(v, all) {
    var c = V[v], s = S[v], r = all;
    if (c.pre) r = r.filter(c.pre);
    var q = s.q.trim().toLowerCase();
    if (q) r = r.filter(function (x) { return hay(x).indexOf(q) !== -1; });
    Object.keys(s.f).forEach(function (k) { if (s.f[k]) r = r.filter(function (x) { return x[k] === s.f[k]; }); });
    if (s.sort) r = r.slice().sort(function (a, b) { return cmp(a[s.sort], b[s.sort]) * s.dir; });
    return r;
  }
  var TAG = { 'In post': 'ok', 'Post not shown': 'warn', 'Absent, unexplained': 'warn', 'Under investigation': 'bad',
    'Passed over': 'warn', 'Holds a full-seat-level post': 'ok', 'Presiding': 'warn', 'Formal': 'ok',
    'Removed': 'bad', 'Vacant': 'bad', 'Unclear': 'warn', 'Expected': 'warn', 'Happened': 'ok' };
  var NUMF = { born: 1, age27: 1, queue: 1 };
  function nameCls(r) {
    if (r.status === 'Under investigation') return 'struck';
    if (r.status === 'Absent, unexplained') return 'absent';
    return '';
  }
  function tag(text, cls) { return mk('span', 'tag' + (cls ? ' ' + cls : ''), text); }
  function cell(td, f, r) {
    var v = r[f];
    if (f === 'name' && r.en) {
      var nm = mk('span', nameCls(r)); nm.appendChild(document.createTextNode(r.en));
      if (r.zh) nm.appendChild(mk('span', 'zh', ' ' + r.zh));
      td.appendChild(nm); return;
    }
    if (v == null || v === '') { td.textContent = NUMF[f] ? 'n/a' : ''; if (NUMF[f]) td.className = 'num'; return; }
    if (TAG.hasOwnProperty(v) && (f === 'status' || f === 'watch')) { td.appendChild(tag(v, TAG[v])); return; }
    if (f === 'head' && r.group === 'CMC seats' && r.status === 'Removed') { td.appendChild(mk('span', 'struck', String(v))); return; }
    if (NUMF[f]) {
      td.className = 'num';
      if (f === 'age27' && typeof v === 'number') { if (v >= 70) td.className += ' a68'; else if (v >= 65) td.className += ' a65'; }
    }
    if (f === 'zh') td.className = (td.className ? td.className + ' ' : '') + 'zh';
    td.textContent = String(v);
  }
  function regTable(v) {
    var c = V[v];
    dash.draw(c.draw, function (tbody) {
      var all = rowsOf(c.src);
      if (!all) { tbody.replaceChildren(); return; }
      var tbl = tbody.closest('table');
      var cols = $$('thead th', tbl).map(function (th) { return th.dataset.field; });
      var frag = document.createDocumentFragment();
      select(v, all).forEach(function (r) {
        var tr = document.createElement('tr'); tr.dataset.key = r.id;
        cols.forEach(function (f) { var td = document.createElement('td'); cell(td, f, r); tr.appendChild(td); });
        frag.appendChild(tr);
      });
      tbody.replaceChildren(frag);
    });
  }
  Object.keys(V).forEach(regTable);
  $$('.flt-q').forEach(function (i) { i.addEventListener('input', function () { S[i.dataset.view].q = i.value; dash.draw(V[i.dataset.view].draw); }); });
  $$('.chip[data-view]').forEach(function (c) {
    c.addEventListener('click', function () {
      var v = c.dataset.view, f = c.dataset.f;
      S[v].f[f] = c.dataset.val;
      $$('.chip[data-view="' + v + '"][data-f="' + f + '"]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === c)); });
      dash.draw(V[v].draw);
    });
  });
  $$('.sortbtn').forEach(function (b) {
    b.addEventListener('click', function () {
      var v = b.dataset.view, s = S[v], k = b.dataset.sort;
      if (s.sort === k) s.dir = -s.dir; else { s.sort = k; s.dir = 1; }
      $$('.sortbtn[data-view="' + v + '"]').forEach(function (x) {
        var th = x.closest('th');
        if (x === b) th.setAttribute('aria-sort', s.dir > 0 ? 'ascending' : 'descending'); else th.removeAttribute('aria-sort');
      });
      dash.draw(V[v].draw);
    });
  });

  /* ---------- headline figures ---------- */
  function fact(el) { var rs = rowsOf('mil_facts'); return rs ? rs.find(function (x) { return x.key === el.dataset.key; }) : null; }
  dash.draw('fact', function (el) { var r = fact(el); el.textContent = r ? (/^\d+$/.test(String(r.value)) ? num(+r.value) : String(r.value)) : '—'; });
  dash.draw('factnote', function (el) { var r = fact(el); el.textContent = r ? r.note : '—'; });

  /* ---------- command map, waves and levels ---------- */
  var DOT = { 'Formal': 'd-formal', 'Presiding': 'd-presiding', 'Unclear': 'd-unclear', 'Vacant': 'd-unclear' };
  dash.draw('cmdmap', function (el) {
    var rows = rowsOf('mil_leaders');
    if (!rows) { el.textContent = '—'; return; }
    var cols = [['Theater commands', 'Theatre commands'], ['Services', 'Services and armed police'], ['Support forces', 'Support forces']];
    var frag = document.createDocumentFragment();
    cols.forEach(function (c) {
      var col = mk('section', 'ccol'); col.appendChild(mk('h3', 'chead', c[1]));
      rows.filter(function (r) { return r.branch === c[0]; }).forEach(function (r) {
        var t = mk('article', 'tile ' + (DOT[r.status] || 'd-unclear'));
        var top = mk('div', 'tl'); top.appendChild(mk('span', 'tu', r.unit));
        if (r.removed_n > 0) top.appendChild(mk('span', 'rbadge', '−' + r.removed_n));
        t.appendChild(top);
        var unclear = !r.head || r.head === 'Unclear' || r.head === 'Vacant';
        t.appendChild(mk('b', 'th' + (unclear ? ' dim' : ''), unclear ? 'Head unclear' : r.head));
        var sub = mk('div', 'ts'); sub.appendChild(mk('i', DOT[r.status] || 'd-unclear'));
        sub.appendChild(mk('span', '', [r.status, r.rank_service].filter(Boolean).join(' · '))); t.appendChild(sub);
        if (r.removed) {
          var gone = mk('div', 'trm'); gone.appendChild(mk('span', 'k', 'Removed'));
          String(r.removed).split(' ## ').forEach(function (x) { gone.appendChild(mk('span', 'rn2', x)); });
          t.appendChild(gone);
        }
        col.appendChild(t);
      });
      frag.appendChild(col);
    });
    el.replaceChildren(frag);
  });
  var MON = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
  function wkey(w) { var p = String(w).split(' '); return (+p[1]) * 12 + (MON[p[0]] || 0); }
  dash.draw('chart-waves', function (el) {
    var rows = rowsOf('mil_removed');
    if (!rows) { el.textContent = '—'; return; }
    var g = {};
    rows.forEach(function (r) { (g[r.when] = g[r.when] || []).push(r.en); });
    var ks = Object.keys(g).sort(function (a, b) { return wkey(a) - wkey(b); });
    var mx = Math.max.apply(null, ks.map(function (k) { return g[k].length; }));
    var frag = document.createDocumentFragment();
    ks.forEach(function (k) {
      var col = mk('div', 'wcol'); col.title = g[k].join(', ');
      col.appendChild(mk('span', 'wn', String(g[k].length)));
      var bar = mk('i'); bar.style.height = 'calc((100% - 46px) * ' + (g[k].length / mx) + ')'; col.appendChild(bar);
      col.appendChild(mk('span', 'wl', k));
      frag.appendChild(col);
    });
    el.replaceChildren(frag);
  });
  dash.draw('levels', function (el) {
    var rows = rowsOf('mil_levels');
    if (!rows) { el.textContent = '—'; return; }
    var frag = document.createDocumentFragment();
    function list(txt) { var u = mk('ul'); String(txt).split(' ## ').forEach(function (t) { if (t) u.appendChild(mk('li', '', t)); }); return u; }
    rows.forEach(function (r, i) {
      var a = mk('article', 'fac lv' + (i % 4));
      var tg = mk('div', 'taglist'); tg.appendChild(tag(r.count + ' removed', 'fill')); a.appendChild(tg);
      a.appendChild(mk('h3', '', r.name)); a.appendChild(mk('p', '', r.basis));
      if (r.split) a.appendChild(mk('p', 'split', r.split));
      a.appendChild(mk('h4', '', 'Removed')); a.appendChild(list(r.members));
      a.appendChild(mk('h4', '', 'Running these posts now')); a.appendChild(list(r.now));
      frag.appendChild(a);
    });
    el.replaceChildren(frag);
  });

  /* ---------- signal cards and official texts ---------- */
  dash.draw('signals', function (el) {
    var rows = rowsOf('mil_signals');
    if (!rows) { el.textContent = '—'; return; }
    var frag = document.createDocumentFragment();
    rows.forEach(function (r) {
      var a = mk('article', 'sig');
      var tg = mk('div', 'taglist'); tg.appendChild(tag(r.theme, 'fill')); tg.appendChild(mk('span', 'code', r.id));
      a.appendChild(tg);
      a.appendChild(mk('h3', '', r.signal));
      a.appendChild(mk('p', '', r.detail));
      var w = mk('p', 'wt'); w.appendChild(mk('b', '', 'What to watch')); w.appendChild(document.createTextNode(r.watch)); a.appendChild(w);
      a.appendChild(mk('span', 'meta', r.source));
      frag.appendChild(a);
    });
    el.replaceChildren(frag);
  });
  var artKind = '';
  $$('.chip[data-artf]').forEach(function (c) {
    c.addEventListener('click', function () {
      artKind = c.dataset.artf;
      $$('.chip[data-artf]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === c)); });
      dash.draw('articles');
    });
  });
  dash.draw('articles', function (el) {
    var rows = rowsOf('mil_articles');
    if (!rows) { el.textContent = '—'; return; }
    if (artKind) rows = rows.filter(function (r) { return r.kind === artKind; });
    var frag = document.createDocumentFragment();
    rows.forEach(function (r) {
      var a = mk('article', 'card art ' + (r.kind === 'Eye on China' ? 'eoc' : 'off'));
      var meta = mk('div', 'meta'); meta.appendChild(tag(r.kind, 'fill')); meta.appendChild(mk('span', '', r.outlet)); meta.appendChild(mk('span', '', r.date));
      a.appendChild(meta); a.appendChild(mk('h3', 'h-card', r.title));
      if (r.zh) a.appendChild(mk('p', 'zh note', r.zh));
      a.appendChild(mk('p', 'note', r.summary));
      var ul = mk('ul');
      String(r.points || '').split(' ## ').forEach(function (t) { if (t) ul.appendChild(mk('li', '', t)); });
      a.appendChild(ul);
      var rd = mk('p', 'read'); rd.appendChild(mk('span', 'meta', r.kind === 'Eye on China' ? 'Why it matters' : 'What it signals')); rd.appendChild(mk('span', '', r.read)); a.appendChild(rd);
      if (/^https?:\/\//.test(r.url)) { var lk = mk('a', '', 'Open the source page ↗'); lk.href = r.url; lk.target = '_blank'; lk.rel = 'noopener'; a.appendChild(lk); }
      frag.appendChild(a);
    });
    el.replaceChildren(frag);
  });

  /* ---------- status bars: where the military seats stand ---------- */
  var ST = [['In post', C.pos], ['Post not shown', C.gold], ['Under investigation', C.neg], ['Absent, unexplained', C.mute]];
  dash.draw('chart-status', function (el) {
    var full = rowsOf('mil_full'), alt = rowsOf('mil_alt');
    if (!full || !alt) { el.textContent = '—'; return; }
    var frag = document.createDocumentFragment();
    [['Full members', full], ['Alternate members', alt]].forEach(function (g) {
      var box = mk('div', 'sbar');
      box.appendChild(mk('h4', '', g[0] + ' (' + g[1].length + ')'));
      var trk = mk('div', 'trk');
      ST.forEach(function (s) {
        var n = g[1].filter(function (r) { return r.status === s[0]; }).length;
        if (!n) return;
        var seg = mk('span', '', String(n)); seg.style.width = (n / g[1].length * 100) + '%'; seg.style.background = s[1]; seg.title = s[0] + ': ' + n;
        trk.appendChild(seg);
      });
      box.appendChild(trk); frag.appendChild(box);
    });
    var leg = mk('div', 'leg');
    ST.forEach(function (s) { var sp = mk('span'), sw = mk('i'); sw.style.background = s[1]; sp.appendChild(sw); sp.appendChild(document.createTextNode(s[0])); leg.appendChild(sp); });
    frag.appendChild(leg);
    el.replaceChildren(frag);
  });

  /* ---------- candidate ages ---------- */
  dash.draw('chart-ages', function (el) {
    var rows = rowsOf('mil_pool');
    if (!rows) { el.textContent = '—'; return; }
    var lo = 50, hi = 72;
    var pct = function (a) { return ((a - lo) / (hi - lo) * 100) + '%'; };
    var tc = { 'Tier 1: likely': C.wine, 'Tier 2: vice chair or member': C.slate, 'Tier 3: department heads': C.bronze };
    var frag = document.createDocumentFragment();
    rows.filter(function (r) { return typeof r.age27 === 'number'; }).sort(function (a, b) { return b.age27 - a.age27; }).forEach(function (r) {
      var row = mk('div', 'agerow');
      row.appendChild(mk('span', '', r.name));
      var trk = mk('div', 'agetrk'), f = mk('i'); f.style.width = pct(r.age27); f.style.background = tc[r.tier] || C.slate; trk.appendChild(f);
      var u65 = mk('u', 'l65'); u65.style.left = pct(65); trk.appendChild(u65);
      var u70 = mk('u'); u70.style.left = pct(70); trk.appendChild(u70);
      row.appendChild(trk); row.appendChild(mk('span', '', String(r.age27)));
      frag.appendChild(row);
    });
    var key = mk('div', 'agekey');
    [['Tier 1', C.wine], ['Tier 2', C.slate], ['Tier 3', C.bronze]].forEach(function (t) { var sp = mk('span'), sw = mk('i'); sw.style.cssText = 'display:inline-block;width:10px;height:10px;margin-right:6px;background:' + t[1]; sp.appendChild(sw); sp.appendChild(document.createTextNode(t[0])); key.appendChild(sp); });
    key.appendChild(mk('span', '', 'Dashed line: 65 · Solid line: 70 · Scale starts at 50'));
    frag.appendChild(key);
    el.replaceChildren(frag);
  });

  /* ---------- Zhang Shengmin ---------- */
  function zs() { var r = rowsOf('mil_zs'); return r ? r[0] : null; }
  dash.draw('zs-photo', function (el) {
    var r = zs();
    if (!r || !/^(data:image\/(jpeg|png);base64,|photo\/)/.test(r.img || '')) { el.hidden = true; return; }
    var im = mk('img'); im.src = r.img; im.alt = r.en; el.replaceChildren(im);
  });
  dash.draw('zs-name', function (el) {
    var r = zs(); if (!r) { el.textContent = '—'; return; }
    var frag = document.createDocumentFragment();
    var h = mk('h3', 'h-card', r.en); h.appendChild(mk('span', 'zh', ' ' + r.zh)); frag.appendChild(h);
    var tg = mk('div', 'taglist'); tg.appendChild(tag('Politburo', 'fill')); tg.appendChild(tag('CMC vice chairman', '')); frag.appendChild(tg);
    el.replaceChildren(frag);
  });
  dash.draw('zs-age', function (el) { var r = zs(); el.textContent = r ? String(r.age27) : '—'; });
  dash.draw('zs-born', function (el) { var r = zs(); el.textContent = r ? String(r.born) : '—'; });
  dash.draw('zs-pos', function (el) {
    var r = zs(); if (!r) { el.textContent = '—'; return; }
    var u = mk('ul', 'pos'); String(r.pos).split(' ## ').forEach(function (t) { u.appendChild(mk('li', '', t)); }); el.replaceChildren(u);
  });
  dash.draw('zs-career', function (el) {
    var r = zs(); if (!r) { el.textContent = '—'; return; }
    var ol = mk('ol');
    String(r.career).split(' ## ').forEach(function (cs) {
      var c = cs.split('|'); if (c.length < 2) return;
      var li = mk('li'); li.appendChild(mk('b', '', c[0])); li.appendChild(mk('span', '', c.slice(1).join('|'))); ol.appendChild(li);
    });
    el.replaceChildren(ol);
  });
  dash.draw('zs-out', function (el) {
    var r = zs(); if (!r) { el.textContent = '—'; return; }
    var frag = document.createDocumentFragment();
    var idx = BANDS.indexOf(r.band);
    var mt = mk('div', 'meter'), ml = mk('div', 'mlabels');
    BANDS.forEach(function (b, i) { mt.appendChild(mk('i', i <= idx ? 'on' : '')); ml.appendChild(mk('span', i === idx ? 'on' : '', b)); });
    frag.appendChild(mt); frag.appendChild(ml);
    var o = mk('p', 'dr-out'); o.appendChild(mk('b', '', r.target + ': ' + r.band + '. ')); o.appendChild(document.createTextNode(r.why)); frag.appendChild(o);
    frag.appendChild(mk('p', 'dr-out', r.next));
    el.replaceChildren(frag);
  });
})();
