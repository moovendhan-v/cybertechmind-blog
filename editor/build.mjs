// Takes the look of the blog from ../src, so the preview shows a post the way the blog does.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url), read = (p) => readFileSync(new URL(p, here), 'utf8');
const values = Object.fromEntries([...read('../src/build.py').matchAll(/^\s*\("(\w+)","[^"]*","\w+","([^"]*)"\)/gm)].map((m) => [m[1], m[2]]));
const css = ['theme', 'blocks', 'reading'].map((n) => read(`../src/${n}.css`)).join('\n').replace(/\$\((\w+)\)/g, (all, n) => {
  if (!(n in values)) throw new Error('unknown theme value ' + n);
  return values[n];
});
const theme = read('../src/theme.js'), icon = theme.match(/^ {2}function sico\(.*$/m)?.[0];
if (!icon) throw new Error('sico() is no longer in src/theme.js');
mkdirSync(new URL('public/gen', here), { recursive: true });
writeFileSync(new URL('public/gen/blog.css', here), css);
writeFileSync(new URL('public/gen/blocks.js', here), `(function () {
  'use strict';
  var d = document, B = d.body, root = d.documentElement, ds = { codeDefault: ${JSON.stringify(values.codeDefault)}, codeLines: ${JSON.stringify(values.codeLines)} };
  var $ = function (s, r) { return (r || d).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };
  function el(tag, cls, text) { var n = d.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
${icon}
  function bannerEl() { return null; }
  function sitemapBlock(n) { n.textContent = 'The list of all posts is shown here.'; }
${read('../src/blocks.js')}
})();
`);
