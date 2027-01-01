  /* =====================================================================
     ADS: one AdSense unit, shown in the places you choose.
     Settings (Layout > Theme settings > Ads): adClient, adSlot, adPlaces,
     adEveryParagraphs, adMaxInPost, adEveryCards. Without a slot nothing shows.
     A place that has its own gadget (Layout) keeps that gadget instead.
     ===================================================================== */
  var AD_BOX = { header: 'ad-header', home: 'ad-home', list: 'ad-in-list', 'post-top': 'post-ads-1', 'post-middle': 'ad-in-article', 'post-end': 'ad-end-post', right: 'ad-side-right', footer: 'ad-footer' };
  var AD_FORMAT = { header: 'horizontal', footer: 'horizontal', right: 'rectangle' };
  function adNumber(key, dflt, min, max) { var n = parseInt(ds[key], 10); return isNaN(n) ? dflt : Math.min(max, Math.max(min, n)); }
  function adHasGadget(place) { return !!$('#' + AD_BOX[place] + ' .widget-content'); }
  function adOn(place) {
    if (!/^ca-pub-\d{10,20}$/.test(ds.adClient || '') || !/^\d{6,20}$/.test(ds.adSlot || '')) return false;
    /* no ads next to little or no content: pages like About, errors and search results */
    if (isStatic || B.classList.contains('pt-error_page') || qs('q')) return false;
    return (ds.adPlaces || '').toLowerCase().split(/[\s,]+/).indexOf(place) >= 0 && !adHasGadget(place);
  }
  function adFill(ins) {
    if (ins.getAttribute('data-asked')) return; ins.setAttribute('data-asked', '1');
    if (!$('script[src*="adsbygoogle.js"]')) { var s = el('script'); s.async = true; s.crossOrigin = 'anonymous'; s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + ds.adClient; d.head.appendChild(s); }
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
  }
  /* ads far below are asked for shortly before the reader gets there, so they do not slow down the start */
  var adWatch = window.IntersectionObserver ? new IntersectionObserver(function (list) {
    list.forEach(function (x) { if (x.isIntersecting && x.target.offsetWidth) { adWatch.unobserve(x.target); adFill(x.target); } });
  }, { rootMargin: '600px 0px' }) : null;
  function adUnit(place) {
    if (!adOn(place)) return null;
    var box = el('aside', 'cm-auto cm-auto-' + place), ins = el('ins', 'adsbygoogle'); box.setAttribute('aria-label', 'Advertisement');
    ins.style.display = 'block';
    ins.setAttribute('data-ad-client', ds.adClient); ins.setAttribute('data-ad-slot', ds.adSlot);
    ins.setAttribute('data-ad-format', AD_FORMAT[place] || 'auto'); ins.setAttribute('data-full-width-responsive', place === 'right' ? 'false' : 'true');
    box.appendChild(ins); if (adWatch) adWatch.observe(ins); else setTimeout(function () { adFill(ins); }, 0);
    return box;
  }
  function adAfter(place, node) { var a = node && adUnit(place); if (a) node.insertAdjacentElement('afterend', a); return a; }
  /* header and footer: beside their own boxes, on every page with content */
  ['header', 'footer'].forEach(function (p) { var s = $('#' + AD_BOX[p]); adAfter(p, s && s.closest('.cm-ad')); });
  /* inside a post: after every Nth real paragraph, never beside code and never close to the end */
  function adsInPost(body) {
    var every = adNumber('adEveryParagraphs', 6, 3, 30), max = adNumber('adMaxInPost', 3, 0, 6), done = 0, since = 0;
    if (!max || !adOn('post-middle')) return;
    var busy = function (n) { return n && /cm-win|cm-mermaid|cm-pinfo|cm-callout|cm-auto|cm-ad/.test(n.className || ''); };
    var ps = $$(':scope > p, :scope > div, :scope > ul, :scope > ol', body).filter(function (p) { return !busy(p) && p.textContent.trim().length > 60; });
    ps.slice(0, -2).forEach(function (p) {
      since++; if (since < every || done >= max || busy(p.nextElementSibling) || busy(p.previousElementSibling)) return;
      if (adAfter('post-middle', p)) { done++; since = 0; }
    });
  }
