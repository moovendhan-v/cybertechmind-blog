// The preview must show what the blog will show: md.js and md2blog.py have to give the same HTML.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { convert } from '../public/md.js';
const root = new URL('../../', import.meta.url).pathname;
const python = (texts) => JSON.parse(execFileSync('python3', ['-c', 'import sys,json;sys.path.insert(0,sys.argv[1]);import md2blog;print(json.dumps([md2blog.convert(t) for t in json.load(sys.stdin)]))', root], { input: JSON.stringify(texts), maxBuffer: 1e9 }));
const same = (texts) => python(texts).forEach(([html, meta], i) => assert.deepEqual(convert(texts[i]), { html, meta }, JSON.stringify(texts[i]).slice(0, 600)));

const files = ['content/posts', 'content/pages', 'posts'].flatMap((d) => readdirSync(root + d).filter((f) => f.endsWith('.md')).map((f) => `${d}/${f}`)).concat('MARKDOWN-GUIDE.md', 'README-CUSTOMISE.md');
const texts = files.map((f) => readFileSync(root + f, 'utf8'));
test(`${files.length} real files`, () => same(texts));

test('3,000 mixed texts', () => {
  let seed = 7;
  const pick = (a) => a[(seed = (seed * 48271) % 2147483647) % a.length];
  const pieces = [...new Set(texts.flatMap((t) => t.split('\n')))].filter((l) => l.length < 200).concat(
    '', '', '', '  - sub', '    1. deep', '1) one', '* star', '***', '_a_ b_c_d *e*', 'é*x*é _ü_', '**a *b* c**', 'a  ', '> > q', '> - x', '|a|b\\|c|', '|-|-|', '|--|:-:|', '{sortable filter sticky}',
    '```', '~~~', '````js title="a b" closed', '``` [x.ts] open', ':::', ':::tabs', ':::tip', ':::steps', ':::faq What & why?', ':::slider autoplay=3000', ':::video https://youtu.be/abcdefgh', ':::download url=/x title="A"', ':::raw', ':::odd',
    '![a "q"](x.png "c & d")', 'https://youtu.be/abcdefgh', 'see https://a.b/c?d=1&e=2.', '[a&b](/x?a=1&copy=2 "t")', '<div>', '<b>x</b> <script>', '# One', '## Two ##', '`<b>` &amp; &nbsp;', '\ttab', '==m== ~~d~~', 'x<br>y', '-', '- ', '---');
  same(Array.from({ length: 3000 }, () => Array.from({ length: 2 + (seed % 12) }, () => pick(pieces)).join('\n')));
});
