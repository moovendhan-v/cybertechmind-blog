import { convert } from './md.js';

const $ = (id) => document.getElementById(id);
const OWN = ['title', 'labels', 'description', 'slug', 'draft', 'url', 'imported'];   // settings with their own field, or kept out of sight
const KEEP = 'editor:text:';                                                          // unsaved text, only in this browser
let repo = '', files = [], open = null, job = 0;
const pictures = new Map();                                                           // pictures added just now, for the preview

// ---------------------------------------------------------------- small helpers
function el(tag, props = {}, ...children) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...children);
  return n;
}
const store = {
  get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window */ } },
  drop: (k) => { try { localStorage.removeItem(k); } catch { /* private window */ } },
};
async function api(way, path, body) {
  const raw = body instanceof Blob;
  let r;
  try {
    r = await fetch(path, { method: way, body: raw ? body : body && JSON.stringify(body), headers: body && !raw ? { 'Content-Type': 'application/json' } : {} });
  } catch {
    throw Object.assign(new Error('No connection. Your text is kept in this browser.'), { status: 0 });
  }
  const answer = await r.json().catch(() => ({}));
  if (r.ok) return answer;
  throw Object.assign(new Error(r.status === 401 ? 'You are signed out. Your text is kept in this browser.' : answer.error || 'Something went wrong. Try again.'), { status: r.status });
}
function note(text, kind = '', ...actions) {
  $('note').className = 'note ' + kind;
  $('note').replaceChildren(el('span', { textContent: text }), ...actions.filter(Boolean).map(([label, act]) => (typeof act === 'string'
    ? el('a', { textContent: label, href: act, target: '_blank', rel: 'noopener' })
    : el('button', { type: 'button', textContent: label, onclick: act }))));
  $('note').hidden = !text;
}
const fail = (e) => (e.status === 401 ? note(e.message, 'bad', ['Sign in again', () => { location.href = '/login'; }]) : note(e.message, 'bad'));
function ask(title, text, yes) {
  $('askTitle').textContent = title;
  $('askText').textContent = text;
  $('askYes').textContent = yes;
  $('ask').showModal();
  return new Promise((done) => {
    const end = (v) => () => { $('ask').onclose = null; $('ask').close(); done(v); };
    $('askYes').onclick = end(true);
    $('askNo').onclick = end(false);
    $('ask').onclose = () => done(false);
  });
}
const slugOf = (s) => s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');

// ---------------------------------------------------------------- a file = settings + text
function read(text) {
  text = text.replace(/\r\n/g, '\n');
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text), set = {}, other = [];
  for (const line of m ? m[1].split('\n') : []) {
    const c = line.indexOf(':'), key = line.slice(0, c).trim().toLowerCase();
    if (c > 0 && OWN.includes(key)) set[key] = line.slice(c + 1).trim().replace(/^["']+|["']+$/g, '');
    else other.push(line);
  }
  let body = m ? text.slice(m[0].length) : text;
  if (!('title' in set)) body = body.replace(/^\s*#\s+(.+?)\s*#*\s*\n/, (_, t) => { set.title = t; return ''; });
  return { set, other: other.join('\n'), body: body.replace(/^\n+/, '') };
}
function write({ set, other, body }) {
  const lines = OWN.filter((k) => set[k]).map((k) => `${k}: ${set[k].replace(/\s+/g, ' ').trim()}`);
  const more = other.split('\n').filter((l) => l.trim() && !/^---\s*$/.test(l));
  return `---\n${[...lines, ...more].join('\n')}\n---\n\n${body.replace(/\s+$/, '')}\n`;
}
const isDraft = (set) => /^(true|yes|1)$/i.test(set.draft || '');
const now = () => ({
  set: { ...open.set, title: $('title').value.trim(), labels: $('labels').value.trim(), description: $('description').value.trim(), slug: $('slug').value.trim() },
  other: $('other').value, body: $('body').value,
});
const same = (a, b) => write(a) === write(b);
const changed = () => !!open && !same(now(), open.start);
const keyOf = (o) => KEEP + (o.path || 'new-' + o.kind);
const linkOf = (path, set) => set.url || store.get('editor:link:' + path) || '';

// ---------------------------------------------------------------- the list
function drawList() {
  const q = $('find').value.trim().toLowerCase(), groups = { Drafts: [], Posts: [], Pages: [] };
  for (const f of files) {
    f.doc ||= read(f.text);
    if (q && !(f.doc.set.title + '\n' + f.text).toLowerCase().includes(q)) continue;
    groups[isDraft(f.doc.set) ? 'Drafts' : f.path.includes('/pages/') ? 'Pages' : 'Posts'].push(f);
  }
  const when = (f) => /\/(\d{4})\/(\d\d)\//.exec(linkOf(f.path, f.doc.set))?.slice(1).join('') || '999999';
  groups.Posts.sort((a, b) => when(b).localeCompare(when(a)));
  $('list').replaceChildren(...Object.entries(groups).filter(([, l]) => l.length).flatMap(([name, l]) => [el('h2', { textContent: name }), ...l.map((f) => {
    const b = el('button', { type: 'button', onclick: () => show(f) }, f.doc.set.title || f.path.split('/').pop()), w = when(f);
    if (store.get(KEEP + f.path)) b.append(el('small', { className: 'unsaved', textContent: 'Not saved yet' }));
    else if (w !== '999999') b.append(el('small', { textContent: new Date(w.slice(0, 4), w.slice(4) - 1).toLocaleDateString('en', { month: 'short', year: 'numeric' }) }));
    if (open?.path === f.path) b.setAttribute('aria-current', 'true');
    return b;
  })]));
  if (!$('list').children.length) $('list').append(el('h2', { textContent: q ? 'Nothing found' : 'No posts yet' }));
}

// ---------------------------------------------------------------- opening
function show(f, kind = 'posts') {
  const start = f ? read(f.text) : { set: { title: '', draft: 'true' }, other: '', body: '' };
  open = { path: f?.path || null, sha: f?.sha || null, kind: f ? f.path.split('/')[1] : kind, set: start.set, start };
  const kept = store.get(keyOf(open));
  note('');
  fill(kept || start);
  if (kept && f && kept.sha !== f.sha) {
    note('This file also changed on GitHub since you wrote this.', 'warn', ['Keep my text', () => note('')], ['Use the version from GitHub', forget]);
  } else if (kept) {
    note('This is your text from last time. It is not saved yet.', 'warn', ['Throw it away', forget]);
  } else if (f && start.set.imported) {
    note('This post still looks the way you made it in Blogger. Your first update gives it the style of your theme.');
  }
  $('side').classList.remove('open');
  drawList();
  $('write').scrollTop = 0;
  if (!f && !kept) $('title').focus();
}
function forget() {
  store.drop(keyOf(open));
  show(files.find((f) => f.path === open.path), open.kind);
}
function fill(doc) {
  open.set = { ...open.set, ...doc.set };
  for (const k of ['title', 'labels', 'description', 'slug']) $(k).value = doc.set[k] || '';
  $('other').value = doc.other;
  $('body').value = doc.body;
  refresh();
}

// ---------------------------------------------------------------- while you write
let timer = 0;
function refresh(typed) {
  for (const t of [$('title'), $('body')]) {
    // measured in place, so the page does not jump
    const box = $('write'), y = box.scrollTop;
    t.style.height = 'auto';
    t.style.height = t.scrollHeight + 'px';
    box.scrollTop = y;
  }
  const doc = now(), draft = !open.path || isDraft(open.start.set), dirty = changed(), link = linkOf(open.path, open.set);
  if (typed) {
    if (dirty) store.set(keyOf(open), { ...doc, sha: open.sha });
    else store.drop(keyOf(open));
  }
  $('state').textContent = (draft ? (open.kind === 'pages' ? 'New page' : open.path ? 'Draft' : 'New post') : 'Published') + (dirty ? ', not saved' : '');
  $('draft').hidden = !draft;
  $('draft').disabled = !dirty || !!job;
  $('publish').textContent = draft ? 'Publish' : 'Update blog';
  $('publish').disabled = (!draft && !dirty) || !!job;
  $('live').hidden = draft || !link;
  if (link) $('live').href = new URL(link, 'https://www.cybertechmind.com').href;
  $('slugRow').hidden = !draft;
  $('slug').placeholder = nameOf({ set: { ...doc.set, slug: '' } });
  const words = doc.body.split(/\s+/).filter(Boolean).length;
  $('count').textContent = `${words.toLocaleString('en')} words, ${Math.max(1, Math.round(words / 200))} min read`;
  $('descCount').textContent = doc.set.description ? `${doc.set.description.length} of 160 characters` : '';
  const tips = tipsFor(doc);
  $('checks').replaceChildren(...tips.map((t) => el('li', { textContent: t })));
  $('tips').textContent = tips.length && (doc.body || open.path) ? `${tips.length} to check` : '';
  clearTimeout(timer);
  timer = setTimeout(preview, typed ? 200 : 0);
}
function tipsFor({ set, body }) {
  const t = [], bareText = body.replace(/^(`{3,}|~{3,}).*\n[\s\S]*?^\1[ \t]*$/gm, '');
  if (set.title.length > 60) t.push(`The title has ${set.title.length} characters. Google cuts it after about 60.`);
  if (!set.labels && open.kind === 'posts') t.push('Add one to three topics.');
  if (!set.description) t.push('Add a description of 120 to 158 characters.');
  else if (set.description.length < 70 || set.description.length > 160) t.push('The description works best with 120 to 158 characters.');
  if (/!\[\s*\]\(/.test(body) || /!\[describe the picture\]/.test(body)) t.push('Say what each picture shows, for Google and for people who cannot see it.');
  if (/^#\s+\S/m.test(bareText)) t.push('Use ## for headings. Only the title is a # heading.');
  if (body.length > 1500 && !/^##\s/m.test(bareText)) t.push('Add some headings, so the post is easy to scan.');
  return t;
}
const light = matchMedia('(prefers-color-scheme: light)');
function preview() {
  if (!open) return;
  const doc = now(), dir = `https://raw.githubusercontent.com/${repo}/main/content/images/`;
  const html = convert(write(doc)).html.replace(/(<img\b[^>]*?\bsrc=")(?:\.\.\/images\/|\/content\/images\/)([^"]+)(")/g, (_, a, name, z) => a + (pictures.get(name) || dir + name) + z);
  $('see').contentWindow.postMessage({ html: doc.body.trim() ? html : '', title: doc.set.title, theme: light.matches ? 'light' : 'dark' }, '*');
}
addEventListener('message', (e) => { if (e.source === $('see').contentWindow && e.data === 'preview ready') preview(); });
light.addEventListener('change', preview);
$('write').addEventListener('scroll', () => {
  const b = $('write'), far = b.scrollHeight - b.clientHeight;
  if (far > 40) $('see').contentWindow.postMessage({ at: b.scrollTop / far }, '*');
}, { passive: true });
for (const id of ['title', 'labels', 'description', 'slug', 'other', 'body']) $(id).addEventListener('input', () => refresh(true));
$('title').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('body').focus(); } });

// ---------------------------------------------------------------- formatting
function put(text, from = 0, to = text.length) {
  const b = $('body'), at = b.selectionStart;
  b.focus();
  // this way Ctrl+Z still works
  if (!document.execCommand('insertText', false, text)) { b.setRangeText(text, b.selectionStart, b.selectionEnd, 'end'); refresh(true); }
  b.setSelectionRange(at + from, at + to);
}
function around(a, z, sample) {
  const b = $('body'), t = b.value.slice(b.selectionStart, b.selectionEnd) || sample;
  put(a + t + z, a.length, a.length + t.length);
}
function lines(make) {
  const b = $('body'), v = b.value, from = v.lastIndexOf('\n', b.selectionStart - 1) + 1, end = v.indexOf('\n', b.selectionEnd);
  b.setSelectionRange(from, end < 0 ? v.length : end);
  const text = v.slice(from, end < 0 ? v.length : end).split('\n').map(make).join('\n');
  put(text, text.length);
}
function block(text, from, to) {
  const b = $('body'), before = b.value.slice(0, b.selectionStart), lead = !before || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
  put(lead + text + '\n', lead.length + from, lead.length + to);
}
const bare = (l) => l.replace(/^(#{1,6}|[-*+]|\d+[.)])\s+/, '');
const DO = {
  h2: () => lines((l) => '## ' + bare(l)), h3: () => lines((l) => '### ' + bare(l)),
  bold: () => around('**', '**', 'bold'), italic: () => around('*', '*', 'italic'),
  link: () => { const b = $('body'), t = b.value.slice(b.selectionStart, b.selectionEnd) || 'text'; put(`[${t}](https://)`, t.length + 3, t.length + 11); },
  ul: () => lines((l) => '- ' + bare(l)), ol: () => lines((l, i) => `${i + 1}. ${bare(l)}`),
  code: () => { const b = $('body'), t = b.value.slice(b.selectionStart, b.selectionEnd); if (t && !t.includes('\n')) around('`', '`'); else block('```bash\n' + (t || 'code') + '\n```', 3, 7); },
  table: () => block('| Name | What it does |\n| --- | --- |\n| One | Text |', 2, 6),
  tip: () => block('> [!TIP] Your tip', 9, 17),
};
document.querySelector('.tools').addEventListener('click', (e) => DO[e.target.closest('button')?.dataset.do]?.());
$('body').addEventListener('keydown', (e) => {
  const act = (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && { b: 'bold', i: 'italic', k: 'link' }[e.key.toLowerCase()];
  if (act) { e.preventDefault(); DO[act](); }
});

// ---------------------------------------------------------------- pictures
/** Large pictures make the blog slow: at most 1600 pixels wide, as WebP if that is smaller. */
async function smaller(file) {
  if (file.type === 'image/gif') return file;
  try {
    const img = await createImageBitmap(file), scale = Math.min(1, 1600 / img.width);
    const c = el('canvas', { width: Math.round(img.width * scale), height: Math.round(img.height * scale) });
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const out = await new Promise((done) => c.toBlob(done, 'image/webp', 0.86));
    return out && (out.size < file.size || scale < 1) ? out : file;
  } catch { return file; }
}
/** The pictures of a text that are not uploaded yet, such as ![x](shot.png). */
const LOCAL = /(!\[[^\]]*\]\(\s*)(?![a-z][a-z0-9+.-]*:|\/|\.\.\/images\/)([^)"]+?)(\s+"[^"]*")?(\s*\))/gi;
const baseName = (p) => { try { p = decodeURIComponent(p); } catch { /* a % in the name */ } return p.trim().split(/[\\/]/).pop().toLowerCase(); };
const missing = (body) => [...new Set([...body.matchAll(LOCAL)].map((m) => baseName(m[2])))];
async function upload(file, stem = file.name) {
  const small = await smaller(file), { name } = await api('POST', '/api/picture?name=' + encodeURIComponent(stem), small);
  pictures.set(name, await dataUrl(small));
  return name;
}
/** Puts an uploaded picture where the text already names it. */
function link(file, name) {
  const doc = now(), same = (p) => baseName(p) === file.name.toLowerCase(), to = '../images/' + name;
  const body = doc.body.replace(/(!\[[^\]]*\]\(\s*)(?![a-z][a-z0-9+.-]*:)([^)"]+?)(\s+"[^"]*")?(\s*\))/gi, (all, a, p, cap = '', z) => (same(p) ? a + to + cap + z : all));
  const other = doc.other.replace(/^(image:\s*)(.+)$/im, (all, a, p) => (same(p) ? a + to : all));
  if (body === doc.body && other === doc.other) return false;
  fill({ ...doc, body, other });
  refresh(true);
  return true;
}
const names = (body, file) => [...body.matchAll(/!\[[^\]]*\]\(\s*(?![a-z][a-z0-9+.-]*:)([^)"]+?)(?:\s+"[^"]*")?\s*\)/gi)].some((m) => baseName(m[1]) === file.name.toLowerCase());
/** A finished .md file from the computer, with or without its pictures. */
async function addFiles(list) {
  const all = [...list], md = all.find((f) => /\.(md|markdown)$/i.test(f.name)), shots = all.filter((f) => f.type.startsWith('image/'));
  if (!md) { if (!open) show(null); return addPictures(shots); }
  const got = read(await md.text()), stem = slugOf(md.name.replace(/\.\w+$/, '')) || 'my-post';
  got.body = got.body.replace(/!\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g, (_, p, alt = '') => `![${alt}](${p.trim()})`);      // the way Obsidian writes pictures
  const old = files.find((f) => f.path === `content/posts/${stem}.md`) || files.find((f) => f.path === `content/pages/${stem}.md`);
  if (old && !await ask('Replace this text?', `You already have "${read(old.text).set.title || stem}". The uploaded file replaces its text here. Nothing is saved until you press the button.`, 'Replace')) return;
  if (!old && store.get(KEEP + 'new-posts') && !await ask('Start a new post?', 'You have a new post that is not saved. The uploaded file replaces it.', 'Replace')) return;
  if (!old) store.drop(KEEP + 'new-posts');
  show(old || null);
  // the address and the connection to the blog stay as they are
  const set = { ...open.set };
  for (const k of ['title', 'labels', 'description']) if (got.set[k]) set[k] = got.set[k];
  if (!old) set.slug = slugOf(got.set.slug || '') || stem;
  fill({ set, other: got.other || (old ? open.start.other : ''), body: got.body });
  refresh(true);
  if (shots.length) await addPictures(shots);
  const gone = missing($('body').value);
  if (gone.length) note(`Add these pictures too: ${gone.join(', ')}. Drop them here, and they go to the right place.`, 'warn');
  else if ($('note').className !== 'note bad') note('The file is here. Check it, then save or publish it.', 'good');
}
const dataUrl = (blob) => new Promise((done) => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(blob); });
async function addPictures(list) {
  const here = open;
  for (const file of [...list].filter((f) => f.type.startsWith('image/'))) {
    if (names($('body').value, file)) {
      note('Uploading the picture…');
      try {
        const name = await upload(file);
        if (open !== here) return;
        link(file, name);
        const gone = missing($('body').value);
        note(gone.length ? `Still missing: ${gone.join(', ')}` : 'All pictures are in place.', gone.length ? 'warn' : 'good');
      } catch (e) { fail(e); return; }
      continue;
    }
    const mark = `![Uploading ${file.name.replace(/[[\]()]/g, '') || 'picture'} ${Math.random().toString(36).slice(2, 6)}]()`;
    block(mark, mark.length, mark.length);
    note('Uploading the picture…');
    let text = '';
    try {
      const name = await upload(file, /^image\.\w+$/.test(file.name) ? slugOf($('title').value) || 'picture' : file.name);
      text = `![describe the picture](../images/${name})`;
      note('The picture is uploaded. Now say what it shows.', 'good');
    } catch (e) { fail(e); }
    if (open !== here) return;
    const b = $('body'), at = b.value.indexOf(mark);
    if (at < 0) continue;
    b.setSelectionRange(at, at + mark.length);
    put(text, 2, text ? 22 : 0);
    if (!text) b.setSelectionRange(at, at);
    refresh(true);
  }
}
$('picture').onclick = () => $('file').click();
$('file').onchange = () => { addPictures([...$('file').files]); $('file').value = ''; };
$('body').addEventListener('paste', (e) => { const f = [...e.clipboardData.files]; if (f.some((x) => x.type.startsWith('image/'))) { e.preventDefault(); addPictures(f); } });
const withFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
addEventListener('dragover', (e) => { if (withFiles(e)) { e.preventDefault(); $('write').classList.add('dropping'); } });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('write').classList.remove('dropping'); });
addEventListener('drop', (e) => { if (!withFiles(e)) return; e.preventDefault(); $('write').classList.remove('dropping'); if (open) addFiles([...e.dataTransfer.files]).catch(fail); });
$('upload').onclick = () => $('uploads').click();
$('uploads').onchange = () => { addFiles([...$('uploads').files]).catch(fail); $('uploads').value = ''; };

// ---------------------------------------------------------------- saving
const nameOf = (doc) => slugOf(doc.set.slug || '') || open.path?.split('/').pop().slice(0, -3) || slugOf(doc.set.title || '') || 'my-post';
async function save(publish) {
  if (job) return;
  const doc = now(), here = open, wasDraft = !open.path || isDraft(open.start.set), title = doc.set.title;
  if (!title) { note('Add a title first.', 'bad'); $('title').focus(); return; }
  if (!doc.body.trim()) { note('Write some text first.', 'bad'); $('body').focus(); return; }
  const gone = missing(doc.body);
  if (gone.length) return note(`These pictures are not uploaded yet: ${gone.join(', ')}. Drop them here first.`, 'bad');
  if (/!\[Uploading [^\]]*\]\(\)/.test(doc.body)) return note('Wait until the picture is uploaded, or remove its line.', 'bad');
  const name = nameOf(doc), path = open.path || `content/${open.kind}/${name}.md`;
  if (!open.path && files.some((f) => f.path === path)) { $('more').open = true; $('slug').focus(); return note(`You already have "${name}". Choose another address.`, 'bad'); }
  const where = open.kind === 'pages' ? `/p/${name}.html` : `/${new Date().getFullYear()}/${String(new Date().getMonth() + 1).padStart(2, '0')}/${name}.html`;
  if (publish && wasDraft && !await ask('Publish now?', `Everyone can then read "${title}" at www.cybertechmind.com${where}. The address cannot change later.`, 'Publish')) return;
  // the file name is the address; only an older draft with a new address needs the setting
  doc.set.slug = wasDraft && path.endsWith(`/${name}.md`) ? '' : doc.set.slug && slugOf(doc.set.slug);
  doc.set.draft = wasDraft && !publish ? 'true' : '';
  const text = write(doc);
  job = Date.now();
  refresh();
  note('Saving…');
  try {
    const { sha, commit } = await api('PUT', '/api/file', { path, text, sha: here.sha, title });
    store.drop(keyOf(here));
    const f = files.find((x) => x.path === path) || files[files.push({ path }) - 1];
    Object.assign(f, { sha, text, doc: read(text) });
    const late = open === here && !same(now(), { ...doc, set: { ...doc.set, slug: $('slug').value.trim(), draft: here.set.draft || '' } }) ? now() : null;
    job = 0;
    if (open === here) {
      Object.assign(open, { path, sha, start: read(text), set: read(text).set });
      if (!late) $('slug').value = open.set.slug || '';
      refresh(!!late);
    }
    drawList();
    follow(commit, path, publish);
  } catch (e) {
    job = 0;
    refresh();
    if (e.status === 409) note(e.message, 'bad', ['Load the newest files', load]);
    else fail(e);
  }
}
/** Watches until the blog has the new text. */
async function follow(commit, path, publish) {
  const mine = (follow.last = commit), began = Date.now(), word = publish ? 'The blog is being updated. This takes about a minute.' : 'Saved. The draft is being copied to Blogger.';
  note(word);
  while (follow.last === commit && Date.now() - began < 6 * 60e3) {
    await new Promise((done) => setTimeout(done, 5000));
    let s;
    try { s = await api('GET', `/api/status?commit=${commit}&path=${encodeURIComponent(path)}`); } catch (e) { if (e.status === 401) return fail(e); continue; }
    if (follow.last !== mine) return;
    if (s.state === 'waiting') continue;
    if (s.state === 'replaced') return note('Saved. A newer save takes care of updating the blog.', 'good');
    if (s.state === 'failed') return note('Saved on GitHub, but the blog was not updated. ' + (s.why ? s.why.replace(/\.?$/, '.') : ''), 'bad', ['See details', s.page]);
    if (!publish) return note('The draft is saved.', 'good');
    if (s.link) { store.set('editor:link:' + path, new URL(s.link).pathname); refresh(); drawList(); }
    return note('Your blog is up to date.', 'good', s.link && ['Open it', s.link], s.link && ['Copy link', () => navigator.clipboard.writeText(s.link).then(() => note('The link is copied.', 'good'))]);
  }
  if (follow.last === mine) note('Saved on GitHub. The blog update takes longer than usual.', 'warn', ['See details', `https://github.com/${repo}/actions`]);
}
$('draft').onclick = () => save(false);
$('publish').onclick = () => save(true);
addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 's') return;
  e.preventDefault();
  // never publishes by itself
  if (open && !$('draft').hidden && !$('draft').disabled) save(false);
});
addEventListener('beforeunload', (e) => { if (job) e.preventDefault(); });

// ---------------------------------------------------------------- AI: copy a prompt, paste the answer
const TASKS = {
  write: 'Write a first draft of the post described in my notes.',
  improve: 'Improve the text below: clearer, shorter sentences and a better order. Keep my meaning, my examples, all links, pictures and code.',
  google: 'Keep the text below exactly as it is. Only write a better title (under 60 characters), description (120 to 158 characters) and labels (one to three).',
  check: 'Check the facts, commands and code below. Correct what is wrong and keep the rest as it is. After the file, list what you changed and what I should test myself.',
};
function prompt() {
  const doc = now(), task = $('aiTask').value, notes = $('aiNotes').value.trim();
  const shown = { set: { title: doc.set.title, labels: doc.set.labels, description: doc.set.description }, other: doc.other, body: doc.body };
  return `You help me write for my technical blog CyberTechMind (AWS, security, backend development).

Task: ${TASKS[task]}
${notes ? `\nMy notes: ${notes}\n` : ''}
Rules:
- Use simple, direct English. No filler, no hype.
- Do not invent facts, numbers, test results or quotes. Mark what I must check with [CHECK].
- Never write real keys, passwords or account numbers. Use <ACCOUNT_ID> and similar.
- Give back one complete Markdown file inside one block that starts and ends with ~~~~ (four tildes).
- Start the file with these settings: title, labels, description.
- Use ## and ### for headings, never #. Give every code block a language, like \`\`\`bash title="Terminal".
- These also work: tables, > [!TIP] text, > [!WARNING] text, and \`\`\`mermaid diagrams.
- Keep picture lines like ![text](../images/name.webp) as they are.
- Topics I already use: ${topics().slice(0, 25).join(', ')}
${doc.body.trim() || doc.set.title ? `\nMy file now:\n\n~~~~\n${write(shown)}~~~~\n` : ''}`;
}
$('ai').onclick = () => { $('aiTask').value = $('body').value.trim() ? 'improve' : 'write'; $('aiCopy').textContent = 'Copy prompt'; $('aiAnswer').value = ''; $('aiBox').showModal(); };
$('aiClose').onclick = () => $('aiBox').close();
$('aiCopy').onclick = async () => { try { await navigator.clipboard.writeText(prompt()); $('aiCopy').textContent = 'Copied. Paste it into your AI'; } catch { $('aiCopy').textContent = 'The browser did not allow copying'; } };
$('aiUse').onclick = () => {
  const raw = $('aiAnswer').value.replace(/\r\n/g, '\n');
  const text = (/^~~~~+\w*\n([\s\S]*?)\n~~~~+\s*$/m.exec(raw)?.[1] || /^\s*```(?:markdown|md)\n([\s\S]*)\n```\s*$/.exec(raw)?.[1] || raw).replace(/^\s+/, '');
  if (!text.trim()) return $('aiAnswer').focus();
  const before = now(), got = read(text + '\n');
  // the address and the connection to the blog are never taken from an answer
  const set = { ...before.set };
  for (const k of ['title', 'labels', 'description']) if (got.set[k]) set[k] = got.set[k];
  fill({ set, other: got.other || before.other, body: $('aiTask').value === 'google' && before.body.trim() ? before.body : got.body });
  refresh(true);
  $('aiBox').close();
  note('The answer is in your text. Read it before you publish.', 'good', ['Undo', () => { fill(before); refresh(true); note(''); }]);
};

// ---------------------------------------------------------------- start
function topics() {
  const n = new Map();
  for (const f of files) for (const l of (f.doc ||= read(f.text)).set.labels?.split(',') || []) if (l.trim()) n.set(l.trim(), (n.get(l.trim()) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([l]) => l);
}
function drawTopics() {
  $('topics').replaceChildren(...topics().slice(0, 16).map((t) => el('button', { type: 'button', textContent: t, onclick: () => {
    const has = $('labels').value.split(',').map((x) => x.trim()).filter(Boolean);
    $('labels').value = (has.includes(t) ? has.filter((x) => x !== t) : [...has, t]).join(', ');
    refresh(true);
  } })));
}
async function load() {
  try {
    ({ repo, files } = await api('GET', '/api/files'));
  } catch (e) {
    if (e.status !== 401) { if (!open) { $('door').hidden = false; $('doorNote').hidden = false; $('doorNote').textContent = e.message; } else fail(e); return; }
    if (open) return fail(e);
    const why = new URLSearchParams(location.search).get('problem');
    const text = { account: 'This GitHub account cannot use this page.', again: 'Signing in did not work. Try again.' }[why];
    $('door').hidden = false;
    $('doorNote').hidden = !text;
    $('doorNote').textContent = text || '';
    return;
  }
  $('door').hidden = true;
  $('app').hidden = false;
  drawTopics();
  const again = open?.path || store.get('editor:last');
  const f = files.find((x) => x.path === again);
  if (f) show(f);
  else show(null, open?.kind);
}
$('newPost').onclick = () => show(null, 'posts');
$('newPage').onclick = () => show(null, 'pages');
$('find').oninput = drawList;
$('out').onclick = async () => { try { await api('POST', '/api/logout', {}); location.href = '/'; } catch (e) { fail(e); } };
$('openSide').onclick = () => $('side').classList.add('open');
$('closeSide').onclick = () => $('side').classList.remove('open');
const see = (on) => () => { document.body.classList.toggle('seeing', on); $('tabSee').setAttribute('aria-pressed', on); $('tabWrite').setAttribute('aria-pressed', !on); if (on) preview(); else refresh(); };
$('tabSee').onclick = see(true);
$('tabWrite').onclick = see(false);
addEventListener('resize', () => open && refresh());
addEventListener('pagehide', () => { if (open?.path) store.set('editor:last', open.path); else store.drop('editor:last'); });
load();
