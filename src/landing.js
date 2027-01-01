  /* =====================================================================
     LANDING PAGE ("homeStyle": "landing"): one big headline, the newest posts
     as wide rows, every other post once. Pictures are always shown whole.
     ===================================================================== */
  var SHOW = 5;                                   // posts in the wide rows
  function isLanding() { return isHome && ds.homeStyle !== 'classic'; }

  /* ---------- a picture that is never cut off ---------- */
  function wholeImg(u, w) {
    u = (u || '').replace(/^http:/, 'https:');
    if (/googleusercontent\.com|blogger\.com|blogspot\.com/.test(u)) u = u.replace(/\/(?:s|w|h)\d+[^\/]*\/([^\/]+)$/, '/w' + w + '/$1').replace(/=(?:s|w)\d+[^=\/]*$/, '=w' + w);
    return u;
  }
  function wholePic(e, sizes, now) {
    var box = el('span', 'cm-whole'), th = thumbOf(e);
    if (!th) { box.appendChild(el('span', 'cm-noimg')); return box; }
    var im = el('img'); im.alt = ''; im.width = 1280; im.height = 720; im.decoding = 'async';
    if (now) im.setAttribute('fetchpriority', 'high'); else im.loading = 'lazy';
    im.addEventListener('load', function () {
      /* another shape than the frame: fill the rest with a soft copy of the picture, which is already loaded */
      var r = im.naturalWidth / im.naturalHeight;
      if (Math.abs(r - 16 / 9) > .06) { box.style.setProperty('--pic', 'url("' + (im.currentSrc || im.src).replace(/"/g, '%22') + '")'); box.classList.add('fill'); }
    });
    if (wholeImg(th, 480) !== wholeImg(th, 800)) { im.sizes = sizes; im.srcset = [480, 800, 1200, 1600].map(function (w) { return wholeImg(th, w) + ' ' + w + 'w'; }).join(', '); }
    im.src = wholeImg(th, 800); box.appendChild(im); return box;
  }

  /* words such as full-stack stay on one line */
  function keepWords(tag, text) { var n = el(tag); text.split(/(\S+-\S+)/).forEach(function (t, i) { n.appendChild(i % 2 ? el('span', 'nb', t) : d.createTextNode(t)); }); return n; }

  /* ---------- headline: drawn before the posts arrive, then only its topics are added ---------- */
  var heroNode = null;
  function landHero() {
    if (ds.showHero === 'no') return null;
    if (heroNode) return heroNode;
    var pic = ds.heroImage || '', box = heroNode = el('section', 'cm-land' + (pic ? ' pic' : '')), s = el('div', 'cm-land-tx');
    if (pic) {
      var im = el('img', 'cm-land-pic'); im.alt = ''; im.width = 1100; im.height = 681; im.decoding = 'async'; im.setAttribute('fetchpriority', 'high');
      if (/-1100\.webp$/.test(pic)) { im.sizes = '(min-width:1000px) 800px, 100vw'; im.srcset = pic.replace('-1100.', '-700.') + ' 700w, ' + pic + ' 1100w'; }
      im.src = pic; box.appendChild(im);
    }
    box.appendChild(s);
    s.appendChild(el('span', 'cm-hero2-k', 'Hands-on tech guides'));
    var h1 = keepWords('h1', (ds.heroTitle || 'Learn cybersecurity, AWS and full-stack by doing').replace(/\.$/, '')); h1.appendChild(el('b', 'cm-land-dot', '.')); s.appendChild(h1);
    s.appendChild(keepWords('p', ds.heroSub || 'Practical, tested tutorials with copy-paste code, diagrams and cheat sheets.'));
    var act = el('div', 'cm-hero2-act'), a1 = el('a', 'cm-btn', 'Start reading'), a2 = el('a', 'cm-btn ghost', 'All articles');
    a1.href = '#cm-latest'; a2.href = '/search'; act.appendChild(a1); act.appendChild(a2); s.appendChild(act);
    var t = el('nav', 'cm-land-t'); t.id = 'cm-topics'; t.setAttribute('aria-label', 'Topics'); s.appendChild(t);
    return box;
  }
  function landHeroTopics(ents, cats) {
    var s = landHero(), box = s && $('#cm-topics', s); if (!box) return s;
    var tally = {}; ents.forEach(function (e) { (e.category || []).forEach(function (c) { tally[c.term] = (tally[c.term] || 0) + 1; }); });
    box.textContent = '';
    cats.slice().sort(function (a, b) { return (tally[b] || 0) - (tally[a] || 0); }).slice(0, 10).forEach(function (c) {
      var a = el('a', 'cm-chip2', c); a.href = '/search/label/' + encodeURIComponent(c); box.appendChild(a);
    });
    return s;
  }
  function landSkeleton(w) {
    root.classList.add('landing');
    var h = landHero(); if (h) w.appendChild(h);
    for (var i = 0; i < 2; i++) { var r = el('div', 'cm-show'), t = el('div', 'cm-show-tx'); r.appendChild(sk('cm-show-sk', '', '')); t.appendChild(sk('', '30%', '12px')); t.appendChild(sk('', '92%', '28px')); t.appendChild(sk('', '70%', '28px')); t.appendChild(sk('', '100%', '12px')); r.appendChild(t); w.appendChild(r); }
  }

  /* ---------- posts ---------- */
  function landMeta(e) {
    var m = el('span', 'cm-meta'); m.appendChild(d.createTextNode(fmtDate(e.published.$t))); m.appendChild(el('span', 'dot', ' ' + readMin((e.content && e.content.$t) || '') + ' min read')); return m;
  }
  function landPost(e, wide, now) {
    var c = el('article', wide ? 'cm-show' : 'cm-lcard'), tx = el('div', wide ? 'cm-show-tx' : 'cm-lcard-tx');
    c.appendChild(wholePic(e, wide ? '(min-width:1000px) 720px, 94vw' : '(min-width:1000px) 420px, (min-width:640px) 46vw, 94vw', now));
    var k = realLabels((e.category || []).map(function (x) { return x.term; }))[0], lv = levelOf(e);
    if (k || lv) tx.appendChild(el('span', 'cm-topic', [k, lv].filter(Boolean).join(' \u00b7 ')));
    /* the title link covers the whole block, so a click anywhere opens the post */
    var h = el(wide ? 'h2' : 'h3'), a = el('a', 'cm-cover', e.title.$t); a.href = entryUrl(e); h.appendChild(a); tx.appendChild(h);
    if (wide) { var lead = leadText((e.content && e.content.$t) || ''); if (lead) tx.appendChild(el('p', 'cm-show-ex', lead.slice(0, 260))); }
    tx.appendChild(landMeta(e));
    if (wide) { var go = el('span', 'cm-show-go', 'Read the guide '); go.setAttribute('aria-hidden', 'true'); go.appendChild(el('i', '', '\u2192')); tx.appendChild(go); }
    c.appendChild(tx); return c;
  }
  function landLatest(ents) {
    var s = el('section', 'cm-shows'); s.id = 'cm-latest'; s.appendChild(el('h2', 'cm-land-h', 'Latest guides'));
    ents.slice(0, SHOW).forEach(function (e, i) { s.appendChild(landPost(e, true, i === 0)); });
    return s;
  }
  function landArticles(ents) {
    if (ents.length <= SHOW) return null;
    var s = el('section', 'cm-lmore'), chips = el('div', 'cm-fchips'), grid = el('div', 'cm-lgrid'), cur = 'All', n = {};
    s.appendChild(el('h2', 'cm-land-h', 'More articles'));
    ents.forEach(function (e) { realLabels((e.category || []).map(function (c) { return c.term; })).forEach(function (l) { n[l] = (n[l] || 0) + 1; }); });
    var opts = ['All'].concat(Object.keys(n).sort(function (a, b) { return n[b] - n[a]; }).slice(0, 7));
    function draw() {
      var list = cur === 'All' ? ents.slice(SHOW) : ents.filter(function (e) { return (e.category || []).some(function (c) { return c.term === cur; }); });
      grid.textContent = ''; list.slice(0, 12).forEach(function (e) { grid.appendChild(landPost(e, false)); });
      $$('button', chips).forEach(function (b) { var on = b.textContent === cur; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    }
    if (opts.length > 2) opts.forEach(function (o) { var b = el('button', 'cm-chip2', o); b.type = 'button'; b.addEventListener('click', function () { cur = o; draw(); track('home_filter', { value: o }); }); chips.appendChild(b); });
    s.appendChild(chips); s.appendChild(grid); draw();
    var row = el('div', 'cm-actions-row'), all = el('a', 'cm-btn', 'View all articles'); all.href = '/search'; row.appendChild(all); s.appendChild(row);
    return s;
  }

  /* ---------- the page glides under the mouse wheel. Fetched only after everything else has loaded ---------- */
  function wheelGlide() {
    if (ds.smoothScroll === false || ds.smoothScroll === 'no' || !matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return;
    var go = function () {
      var sc = d.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/lenis@1.3.32/dist/lenis.min.js'; sc.async = true; sc.crossOrigin = 'anonymous';
      sc.integrity = 'sha384-RQrdVij4tV17GVCNldm7ZbzebBRU7iihAQXwoA4F85FcNnzI8ONL7CQz4U/GWj1D';
      sc.onload = function () {
        if (!window.Lenis) return;
        new window.Lenis({ autoRaf: true, lerp: .13, anchors: true, allowNestedScroll: true, virtualScroll: function (x) { return !x.event.defaultPrevented; }, prevent: function () { return getComputedStyle(B).overflowY === 'hidden' || getComputedStyle(root).overflowY === 'hidden'; } });
      };
      d.head.appendChild(sc);
    };
    var later = function () { (window.requestIdleCallback || setTimeout)(go, { timeout: 2500 }); };
    if (d.readyState === 'complete') later(); else window.addEventListener('load', later);
  }

  /* ---------- blocks glide in while scrolling. Nothing on the first screen waits, and the scroll itself stays the browser's own ---------- */
  function glide(wrap) {
    if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var io = new IntersectionObserver(function (list) {
      list.forEach(function (x) {
        var n = x.target;
        if (!x.isIntersecting) { if (x.boundingClientRect.top > 0) n.classList.add('cm-glide'); else { io.unobserve(n); n.classList.remove('cm-glide'); } return; }
        io.unobserve(n); if (!n.classList.contains('cm-glide')) return;
        n.classList.add('in'); setTimeout(function () { n.classList.remove('cm-glide', 'in'); }, 1100);
      });
    }, { rootMargin: '0px 0px -7% 0px' });
    $$('.cm-show>.cm-whole,.cm-show>.cm-show-tx,.cm-lcard,.cm-land-h,.cm-aboutauthor,.cm-panel,.cm-connect,.cm-newsstrip', wrap).forEach(function (n) { io.observe(n); });
  }
