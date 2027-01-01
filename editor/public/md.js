// The same converter as ../../md2blog.py, for the live preview. test/md.test.mjs checks that both give the same HTML,
// so a change in md2blog.py needs the same change here.
const INLINE = 'kbd|mark|br|sub|sup|b|i|u|em|strong|small|abbr';
const CALLOUTS = new Set(['note', 'info', 'tip', 'important', 'warning', 'caution', 'danger', 'security', 'success']);
const W = '[\\p{L}\\p{N}_]';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const attr = (s) => esc(s).replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
const plain = (s) => s.replace(/&(amp|lt|gt);/g, (_, n) => ({ amp: '&', lt: '<', gt: '>' })[n]);

const TAGS = new RegExp(`</?(?:${INLINE})\\s*/?>`, 'gi');
const STAR = new RegExp(`(?<!${W}|\\*)\\*(?!\\s)(.+?)(?<!\\s)\\*(?!${W}|\\*)`, 'gu');
const LINE = new RegExp(`(?<!${W})_(?!\\s)(.+?)(?<!\\s)_(?!${W})`, 'gu');
const BARE = new RegExp(`(?<!${W}|["=>])(https?://[^\\s<)]+[^\\s<).,;:!?])`, 'gu');

function inline(text) {
  const codes = [], keep = [];
  text = text.replace(/`([^`\n]+)`/g, (_, c) => `\x00${codes.push(`<code>${esc(c)}</code>`) - 1}\x00`);
  text = esc(text.replace(TAGS, (t) => `\x01${keep.push(t) - 1}\x01`));
  text = text.replace(/!\[([^\]]*)\]\(\s*([^)\s]+)(?:\s+"([^"]*)")?\s*\)/g, (_, alt, src, cap) =>
    `<img src="${attr(plain(src))}" alt="${attr(plain(alt))}"${cap ? ` data-caption="${attr(plain(cap))}"` : ''}>`);
  text = text.replace(/\[([^\]]+)\]\(\s*([^)\s]+)(?:\s+"([^"]*)")?\s*\)/g, (_, t, to) =>
    `<a href="${attr(plain(to))}"${/^https?:\/\//.test(plain(to)) ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`);
  if (!text.includes('<a ')) text = text.replace(BARE, '<a href="$1" target="_blank" rel="noopener">$1</a>');
  text = text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(STAR, '<em>$1</em>').replace(LINE, '<em>$1</em>')
    .replace(/~~(.+?)~~/g, '<del>$1</del>').replace(/==(.+?)==/g, '<mark>$1</mark>').replace(/ {2}\n/g, '<br>\n');
  return text.replace(/\x01(\d+)\x01/g, (_, n) => keep[n]).replace(/\x00(\d+)\x00/g, (_, n) => codes[n]);
}

function videoEmbed(url) {
  let m = /(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([\w-]{6,})/.exec(url);
  if (m) return 'https://www.youtube.com/embed/' + m[1];
  m = /vimeo\.com\/(?:video\/)?(\d+)/.exec(url);
  return m ? 'https://player.vimeo.com/video/' + m[1] : null;
}

function codeBlock(code, info) {
  const m = /^([\w+#.-]*)\s*(.*)$/.exec(info.trim()) || ['', '', ''];
  const lang = m[1].toLowerCase(), rest = m[2];
  const t = /title="([^"]*)"|title='([^']*)'|title=(\S+)|\[([^\]]+)\]/.exec(rest), title = t && t.slice(1).find(Boolean);
  const state = ['open', 'closed', 'preview'].filter((w) => new RegExp(`\\b${w}\\b`).test(rest)).pop();
  if (lang === 'mermaid') return `<pre class="mermaid">${esc(code)}</pre>`;
  return `<pre${title ? ` data-title="${attr(title)}"` : ''}${lang && !['text', 'txt', 'plain'].includes(lang) ? ` class="language-${attr(lang)}"` : ''}${state ? ` data-state="${state}"` : ''}>${esc(code)}</pre>`;
}

const FENCE = /^(\s*)(`{3,}|~{3,})\s*(.*)$/;
const HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const HR = /^\s*([-*_])(\s*\1){2,}\s*$/;
const ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const TABLE = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const BOX = /^:::\s*([\w-]+)\s*(.*)$/;
const PICTURE = /^!\[([^\]]*)\]\(\s*([^)\s]+)(?:\s+"([^"]*)")?\s*\)\s*$/;
const HTML = new RegExp(`^\\s*<(?:${INLINE})\\b`, 'i');
const closes = (fence) => new RegExp(`^\\s*${fence[0]}{${fence.length}}\\s*$`);
const row = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim().replaceAll('\\|', '|'));
const quoted = (s) => s.trimStart().startsWith('>');

function blocks(lines) {
  const out = [], n = lines.length;
  let i = 0, m;
  while (i < n) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if ((m = FENCE.exec(line))) {
      const indent = m[1].length, end = closes(m[2]), body = [];
      for (i++; i < n && !end.test(lines[i]); i++) body.push(lines[i].slice(0, indent).trim() === '' ? lines[i].slice(indent) : lines[i]);
      i++;
      out.push(codeBlock(body.join('\n'), m[3]));
      continue;
    }
    if ((m = BOX.exec(line))) {
      const body = [];
      let depth = 1;
      for (i++; i < n; i++) {
        if (BOX.test(lines[i])) depth++;
        else if (lines[i].trim() === ':::' && --depth === 0) break;
        body.push(lines[i]);
      }
      i++;
      out.push(box(m[1].toLowerCase(), m[2].trim(), body));
      continue;
    }
    if ((m = HEADING.exec(line))) { out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); i++; continue; }
    if (HR.test(line)) { out.push('<hr>'); i++; continue; }
    if (quoted(line)) {
      const q = [];
      for (; i < n && quoted(lines[i]); i++) q.push(lines[i].replace(/^\s*> ?/, ''));
      out.push(`<blockquote>${blocks(q).join('\n')}</blockquote>`);
      continue;
    }
    if (line.includes('|') && i + 1 < n && TABLE.test(lines[i + 1])) {
      const head = row(line), rows = [];
      for (i += 2; i < n && lines[i].includes('|') && lines[i].trim(); i++) rows.push(row(lines[i]));
      let opts = [];
      if (i < n && /^\{[\w\s-]+\}\s*$/.test(lines[i].trim())) opts = lines[i++].trim().slice(1, -1).trim().split(/\s+/);
      out.push(table(head, rows, opts));
      continue;
    }
    if (ITEM.test(line)) {
      const [html, next] = list(lines, i);
      out.push(html);
      i = next;
      continue;
    }
    if (line.trimStart().startsWith('<') && !HTML.test(line)) {
      const h = [];
      for (; i < n && lines[i].trim(); i++) h.push(lines[i]);
      out.push(h.join('\n'));
      continue;
    }
    const para = [];
    for (; i < n && lines[i].trim() && !(FENCE.test(lines[i]) || HEADING.test(lines[i]) || BOX.test(lines[i]) || quoted(lines[i]) || HR.test(lines[i])); i++) para.push(lines[i]);
    const text = para.join('\n');
    if ((m = PICTURE.exec(text.trim()))) {
      const img = `<img src="${attr(m[2])}" alt="${attr(m[1])}">`;
      out.push(m[3] ? `<figure>\n  ${img}\n  <figcaption>${inline(m[3])}</figcaption>\n</figure>` : `<p>${img}</p>`);
      continue;
    }
    const v = /^https?:\/\/\S+$/.test(text.trim()) && videoEmbed(text.trim());
    out.push(v ? `<iframe width="560" height="315" src="${v}" frameborder="0" allowfullscreen></iframe>` : `<p>${inline(text)}</p>`);
  }
  return out;
}

function list(lines, i) {
  const n = lines.length, first = ITEM.exec(lines[i]), base = first[1].length, tag = /^\d/.test(first[2]) ? 'ol' : 'ul', items = [];
  while (i < n) {
    const m = ITEM.exec(lines[i]);
    if (!m || m[1].length !== base) break;
    const text = [m[3]], sub = [];
    for (i++; i < n;) {
      const ln = lines[i];
      if (!ln.trim()) {
        if (i + 1 < n && lines[i + 1].startsWith(' '.repeat(base + 1)) && lines[i + 1].trim()) { sub.push(''); i++; continue; }
        break;
      }
      const ind = ln.length - ln.trimStart().length;
      if (ind > base) sub.push(ind >= base + 2 ? ln.slice(base + 2) : ln.trimStart());
      else if (ITEM.test(ln)) break;
      else text.push(ln.trim());
      i++;
    }
    items.push(`  <li>${inline(text.join(' '))}${sub.length ? '\n' + blocks(sub).join('\n') : ''}</li>`);
  }
  return [`<${tag}>\n${items.join('\n')}\n</${tag}>`, i];
}

function table(head, rows, opts) {
  const cls = [opts.includes('sortable') && 'sortable', opts.includes('sticky') && 'sticky-first'].filter(Boolean).join(' ');
  return `<table${cls ? ` class="${cls}"` : ''}${opts.includes('filter') ? ' data-filter="1"' : ''}>\n  <thead>\n    <tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr>\n  </thead>\n  <tbody>\n`
    + rows.map((r) => `    <tr>${head.map((_, k) => `<td>${inline(r[k] || '')}</td>`).join('')}</tr>\n`).join('') + '  </tbody>\n</table>';
}

function box(name, args, body) {
  const iframe = (v) => `<iframe width="560" height="315" src="${attr(v)}" frameborder="0" allowfullscreen></iframe>`;
  if (CALLOUTS.has(name)) return `<blockquote>[!${name.toUpperCase()}] ${blocks(body).join('\n')}</blockquote>`;
  if (name === 'tabs') {
    const panes = [];
    for (let j = 0; j < body.length; j++) {
      const m = FENCE.exec(body[j]);
      if (!m) continue;
      const end = closes(m[2]), code = [];
      for (j++; j < body.length && !end.test(body[j]); j++) code.push(body[j]);
      panes.push(codeBlock(code.join('\n'), m[3]));
    }
    return `<div class="code-tabs">\n${panes.join('\n')}\n</div>`;
  }
  if (name === 'slider') {
    const ap = /autoplay=(\d+)/.exec(args);
    const imgs = body.map((l) => PICTURE.exec(l.trim())).filter(Boolean).map((m) => `  <img src="${attr(m[2])}" alt="${attr(m[1])}"${m[3] ? ` data-caption="${attr(m[3])}"` : ''}>`);
    return `<div class="cm-slider"${ap ? ` data-autoplay="${ap[1]}"` : ''}>\n${imgs.join('\n')}\n</div>`;
  }
  if (['details', 'accordion', 'faq'].includes(name)) return `<details>\n  <summary>${inline(args || 'Details')}</summary>\n${blocks(body).map((b) => '  ' + b).join('\n')}\n</details>`;
  if (name === 'steps') {
    const b = blocks(body).join('\n');
    return b.startsWith('<ol>') ? b.replace('<ol>', '<ol class="steps">') : `<ol class="steps">\n${b}\n</ol>`;
  }
  if (name === 'video') return iframe(videoEmbed(args) || args);
  if (name === 'sitemap') return '<div class="cm-sitemap"></div>';
  if (name === 'authorbanner') return '<div class="cm-authorbanner"></div>';
  if (name === 'download') {
    const url = /url=(\S+)/.exec(args), title = /title="([^"]*)"/.exec(args), desc = body.map((l) => l.trim()).filter(Boolean).join(' ');
    return `<a class="cm-download" href="${attr(url ? url[1] : '#')}" target="_blank" rel="noopener"><strong>${esc(title ? title[1] : 'Download')}</strong><span>${inline(desc)}</span><em>Download</em></a>`;
  }
  if (name === 'raw' || name === 'html') return body.join('\n');
  return blocks(body).join('\n');
}

function infoBox(meta) {
  const attrs = ['level', 'time', 'tested', 'stack', 'region'].filter((k) => meta[k]).map((k) => ` data-${k}="${attr(meta[k])}"`).join('');
  const pre = (meta.prerequisites || '').split(/[;|]/).map((p) => p.trim()).filter(Boolean), build = (meta.build || '').trim(), log = (meta.changelog || '').trim();
  const seo = meta.description || meta.image ? `<span class="cm-seo" hidden data-description="${attr(meta.description || '')}" data-image="${attr(meta.image || '')}"></span>\n\n` : '';
  const changes = log ? `<div class="cm-changelog" data-items="${attr(log)}"></div>\n\n` : '';
  if (!attrs && !pre.length && !build) return seo + changes;
  let h = `<div class="cm-pinfo"${attrs}>`;
  if (pre.length) h += `\n  <ul class="cm-pi-pre">\n${pre.map((p) => `    <li>${inline(p)}</li>`).join('\n')}\n  </ul>`;
  if (build) h += `\n  <p class="cm-pi-build">${inline(build)}</p>`;
  return `${seo}${h}\n</div>\n\n${changes}`;
}

export function convert(md) {
  md = md.replace(/\r\n/g, '\n').replace(/\t/g, '    ');
  const meta = {}, m = /^---\n([\s\S]*?)\n---\n/.exec(md);
  if (m) {
    for (const ln of m[1].split('\n')) {
      const c = ln.indexOf(':');
      if (c >= 0) meta[ln.slice(0, c).trim().toLowerCase()] = ln.slice(c + 1).trim().replace(/^["']+|["']+$/g, '');
    }
    md = md.slice(m[0].length);
  }
  const lines = md.split('\n'), at = lines.findIndex((l) => l.trim()), h = at >= 0 && HEADING.exec(lines[at]);
  if (h && h[1].length === 1) {
    if (!('title' in meta)) meta.title = h[2];
    lines.splice(at, 1);
  }
  return { html: infoBox(meta) + blocks(lines).join('\n\n') + '\n', meta };
}
