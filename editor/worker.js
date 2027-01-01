// The server side of the editor: sign-in, and the only place that holds the GitHub key.
//
// Signing in only asks GitHub "who is this?". That answer is checked against OWNER_ID and GitHub's login token is thrown away.
// Saving uses GITHUB_TOKEN, which can only write to this one repository and never reaches the browser.
import { Buffer } from 'node:buffer';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const SESSION = '__Host-editor', STATE = '__Host-editor-state', DAYS = 14;
const FILE = /^content\/(posts|pages)\/[A-Za-z0-9][A-Za-z0-9._-]{0,120}\.md$/;
const MAX_TEXT = 1_000_000, MAX_PICTURE = 5_000_000;
// the same rule as in tools/blogger_sync.py: the repository is public
const KEYS = /AKIA(?![0-9A-Z]*EXAMPLE)[0-9A-Z]{16}|github_pat_[A-Za-z0-9_]{30,}|gh[pousr]_[A-Za-z0-9]{30,}|xox[baprs]-[A-Za-z0-9-]{20,}|-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----\s+[A-Za-z0-9+/=]{40,}/;

class Refused extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

// ---------------------------------------------------------------- sign-in
const sign = (env, use, text) => createHmac('sha256', env.GITHUB_CLIENT_SECRET).update(`editor ${use} ${text}`).digest('base64url');
const seal = (env, use, text) => `${text}.${sign(env, use, text)}`;
function open(env, use, value) {
  const dot = (value || '').lastIndexOf('.');
  if (dot < 1) return null;
  const text = value.slice(0, dot), a = Buffer.from(value.slice(dot + 1)), b = Buffer.from(sign(env, use, text));
  return a.length === b.length && timingSafeEqual(a, b) ? text : null;
}
const cookie = (request, name) => (request.headers.get('Cookie') || '').split(/;\s*/).find((c) => c.startsWith(name + '='))?.slice(name.length + 1);
const setCookie = (name, value, seconds) => `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${seconds}`;

function signedIn(request, env) {
  const [id, until] = (open(env, 'session', cookie(request, SESSION)) || '').split(':');
  return !!id && id === env.OWNER_ID && Number(until) > Date.now();
}

const leave = (to, ...cookies) => {
  const headers = new Headers({ Location: to, 'Cache-Control': 'no-store' });
  cookies.forEach((c) => headers.append('Set-Cookie', c));
  return new Response(null, { status: 302, headers });
};

function login(url, env) {
  const state = randomBytes(24).toString('base64url'), verifier = randomBytes(32).toString('base64url');
  const ask = new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID, redirect_uri: url.origin + '/auth', state, allow_signup: 'false',
    code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256',
  });
  return leave('https://github.com/login/oauth/authorize?' + ask, setCookie(STATE, seal(env, 'state', `${state}:${verifier}`), 600));
}

async function auth(request, url, env) {
  const [state, verifier] = (open(env, 'state', cookie(request, STATE)) || '').split(':');
  const forget = setCookie(STATE, '', 0), code = url.searchParams.get('code');
  if (!state || !code || url.searchParams.get('state') !== state) return leave('/?problem=again', forget);
  const given = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code, redirect_uri: url.origin + '/auth', code_verifier: verifier }),
  }).then((r) => r.json()).catch(() => ({}));
  if (!given.access_token) return leave('/?problem=again', forget);
  const person = await fetch('https://api.github.com/user', { headers: { Authorization: `Bearer ${given.access_token}`, 'User-Agent': 'blog-editor', Accept: 'application/vnd.github+json' } })
    .then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  if (!person.id || String(person.id) !== env.OWNER_ID) return leave('/?problem=account', forget);
  const until = Date.now() + DAYS * 864e5;
  return leave('/', forget, setCookie(SESSION, seal(env, 'session', `${person.id}:${until}`), DAYS * 86400));
}

// ---------------------------------------------------------------- GitHub
async function github(env, path, options = {}) {
  let r;
  try {
    r = await fetch('https://api.github.com' + path, {
      ...options,
      headers: { Authorization: `Bearer ${env.GITHUB_TOKEN}`, 'User-Agent': 'blog-editor', Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new Refused(502, 'GitHub could not be reached. Try again.');
  }
  const body = await r.json().catch(() => ({}));
  if (r.ok) return body;
  if (r.status === 401) throw new Refused(502, 'The GitHub key of this page has expired or is wrong. Make a new one and save it in Cloudflare as GITHUB_TOKEN.');
  if (r.status === 409 || (r.status === 422 && /sha/i.test(body.message || ''))) throw new Refused(409, 'This file was changed somewhere else since you opened it.');
  if (r.status === 403 || r.status === 404) throw new Refused(r.status, 'The GitHub key of this page may not do this. It needs "Contents: Read and write" for this repository.');
  throw new Refused(502, `GitHub answered ${r.status}: ${body.message || 'no reason given'}`);
}

const FILES = `query($owner:String!,$name:String!){repository(owner:$owner,name:$name){${['posts', 'pages'].map((k) =>
  `${k}:object(expression:"main:content/${k}"){...on Tree{entries{name oid object{...on Blob{text}}}}}`).join(' ')}}}`;

async function files(env) {
  const [owner, name] = env.REPO.split('/');
  const answer = await github(env, '/graphql', { method: 'POST', body: JSON.stringify({ query: FILES, variables: { owner, name } }) });
  const repo = answer.data?.repository;
  if (!repo) throw new Refused(502, 'GitHub did not send the files: ' + (answer.errors?.[0]?.message || 'the repository was not found'));
  const list = (kind) => (repo[kind]?.entries || []).filter((e) => e.name.toLowerCase().endsWith('.md') && e.object?.text != null)
    .map((e) => ({ path: `content/${kind}/${e.name}`, sha: e.oid, text: e.object.text }));
  return { repo: env.REPO, files: [...list('posts'), ...list('pages')] };
}

const put = (env, path, message, content, sha) => github(env, `/repos/${env.REPO}/contents/${path}`, {
  method: 'PUT', body: JSON.stringify({ message, content: content.toString('base64'), branch: 'main', ...(sha ? { sha } : {}) }),
});

async function save(request, env) {
  const { path, text, sha, title } = await request.json().catch(() => ({}));
  if (!FILE.test(path || '')) throw new Refused(400, 'The address may only have letters, numbers, - and _.');
  if (typeof text !== 'string' || !text.trim() || text.length > MAX_TEXT) throw new Refused(400, 'The text is empty or too long.');
  if (KEYS.test(text)) throw new Refused(400, 'There seems to be a real key or token in this text. Remove it, and make a new key. Nothing was saved.');
  const name = String(title || path).replace(/\s+/g, ' ').slice(0, 100);
  const done = await put(env, path, `${sha ? 'Update' : 'Add'} "${name}"`, Buffer.from(text, 'utf8'), sha);
  return { sha: done.content.sha, commit: done.commit.sha };
}

/** What a picture really is, by its first bytes. SVG is left out: it can hold scripts. */
function kindOf(b) {
  const s = b.subarray(0, 12).toString('latin1');
  if (s.startsWith('\x89PNG\r\n')) return 'png';
  if (s.startsWith('\xff\xd8\xff')) return 'jpg';
  if (s.startsWith('GIF8')) return 'gif';
  if (s.startsWith('RIFF') && s.slice(8) === 'WEBP') return 'webp';
  if (s.slice(4, 12) === 'ftypavif') return 'avif';
  return null;
}

async function picture(request, url, env) {
  if (Number(request.headers.get('Content-Length')) > MAX_PICTURE) throw new Refused(413, 'The picture is larger than 5 MB.');
  const bytes = Buffer.from(await request.arrayBuffer()), kind = kindOf(bytes);
  if (bytes.length > MAX_PICTURE) throw new Refused(413, 'The picture is larger than 5 MB.');
  if (!kind) throw new Refused(415, 'Only PNG, JPG, GIF, WebP and AVIF pictures work.');
  const stem = (url.searchParams.get('name') || '').toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'picture';
  const mark = createHash('sha256').update(bytes).digest('hex').slice(0, 6);
  const name = `${stem}-${mark}.${kind}`;      // the same picture always gets the same name, a new one never replaces an old one
  try {
    // the blog has nothing to update yet: that happens when the text is saved
    await put(env, 'content/images/' + name, `Add picture ${name} [skip ci]`, bytes);
  } catch (e) {
    if (e.status !== 409) throw e;              // it is there already
  }
  return { name };
}

/** How far the blog is with a save: waiting, done or failed, with the lines the sync wrote about it. */
async function status(url, env) {
  const commit = url.searchParams.get('commit') || '', path = url.searchParams.get('path') || '';
  if (!/^[0-9a-f]{40}$/.test(commit) || !FILE.test(path)) throw new Refused(400, 'Unknown save.');
  const { workflow_runs: runs = [] } = await github(env, `/repos/${env.REPO}/actions/workflows/blogger.yml/runs?head_sha=${commit}&per_page=5`);
  const run = runs[0];
  if (!run) return { state: 'waiting' };
  const more = { page: run.html_url };
  if (run.status !== 'completed') return { state: 'waiting', ...more };
  if (run.conclusion === 'cancelled') return { state: 'replaced', ...more };
  let notes = [];
  try {
    const { check_runs: checks = [] } = await github(env, `/repos/${env.REPO}/commits/${commit}/check-runs?per_page=50`);
    for (const c of checks.filter((c) => c.name === 'sync' || c.conclusion === 'failure')) {
      if (c.output?.annotations_count) notes = notes.concat(await github(env, `/repos/${env.REPO}/check-runs/${c.id}/annotations?per_page=50`));
    }
  } catch { /* the page then links to GitHub for the details */ }
  const mine = notes.filter((n) => n.title === path), bad = mine.find((n) => n.annotation_level === 'failure');
  const other = notes.find((n) => n.annotation_level === 'failure' && n.title === 'Blogger');
  const good = mine.find((n) => n.annotation_level === 'notice');
  if (bad || other) return { state: 'failed', why: (bad || other).message, ...more };
  // another file can have a problem while this one is fine
  if (run.conclusion !== 'success' && !good) return { state: 'failed', ...more };
  const [what, link] = (good?.message || '').split(' | ');
  return { state: 'done', what, link, ...more };
}

// ---------------------------------------------------------------- requests
const json = (body, code = 200) => Response.json(body, { status: code, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url), way = `${request.method} ${url.pathname}`;
    try {
      if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET || !env.GITHUB_TOKEN || !env.OWNER_ID) {
        throw new Refused(503, 'Not set up yet: GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET and GITHUB_TOKEN are needed in Cloudflare.');
      }
      if (way === 'GET /login') return login(url, env);
      if (way === 'GET /auth') return await auth(request, url, env);
      if (!url.pathname.startsWith('/api/')) return new Response('Not found', { status: 404 });
      // other websites cannot send something in your name
      if (request.method !== 'GET' && request.headers.get('Origin') !== url.origin) throw new Refused(403, 'This request did not come from the editor.');
      if (way === 'POST /api/logout') {
        const out = json({});
        out.headers.append('Set-Cookie', setCookie(SESSION, '', 0));
        return out;
      }
      if (!signedIn(request, env)) throw new Refused(401, 'Please sign in.');
      if (way === 'GET /api/files') return json(await files(env));
      if (way === 'PUT /api/file') return json(await save(request, env));
      if (way === 'POST /api/picture') return json(await picture(request, url, env));
      if (way === 'GET /api/status') return json(await status(url, env));
      throw new Refused(404, 'Not found');
    } catch (e) {
      if (!(e instanceof Refused)) console.error(JSON.stringify({ way, error: String(e?.stack || e) }));
      return json({ error: e instanceof Refused ? e.message : 'Something went wrong. Try again.' }, e instanceof Refused ? e.status : 500);
    }
  },
};
