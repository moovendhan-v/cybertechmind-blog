// Shows what the editor sends. This page has no access to the editor, your sign-in or GitHub (see "sandbox" in _headers).
(function () {
  var post = document.getElementById('post'), title = document.getElementById('title');
  addEventListener('message', function (e) {
    if (e.source !== parent || !e.data) return;
    if (e.data.theme) document.documentElement.setAttribute('data-theme', e.data.theme);
    if (typeof e.data.html === 'string') {
      var y = scrollY, box = document.createElement('div');
      box.className = 'cm-body';
      box.innerHTML = e.data.html;
      title.textContent = e.data.title || '';
      if (!e.data.html.trim()) { box.className = 'empty'; box.textContent = 'Your post appears here while you write.'; }
      post.replaceChildren(box);
      if (window.cmEnhance) window.cmEnhance(box);
      scrollTo({ top: y, behavior: 'instant' });
    }
    if (typeof e.data.at === 'number') scrollTo({ top: e.data.at * (document.documentElement.scrollHeight - innerHeight), behavior: 'instant' });
  });
  addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a'); if (a) e.preventDefault(); }, true);
  parent.postMessage('preview ready', '*');
})();
