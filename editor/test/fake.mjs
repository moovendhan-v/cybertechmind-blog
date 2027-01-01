// A stand-in for GitHub in memory, and a small server around worker.js. "node test/fake.mjs" opens the editor on your computer
// with the files of this folder; nothing is really saved.
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { extname } from 'node:path';
import worker from '../worker.js';

const root = new URL('../../', import.meta.url);
const sha = (x) => createHash('sha1').update(x).digest('hex');
export const env = { GITHUB_CLIENT_ID: 'id', GITHUB_CLIENT_SECRET: 'client-secret', GITHUB_TOKEN: 'repo-key', OWNER_ID: '42', REPO: 'me/blog' };

export function fakeGitHub() {
  const gh = { files: new Map(), commits: [], person: 42, calls: [], runs: () => [{ status: 'completed', conclusion: 'success', html_url: 'https://github.com/run' }], notes: () => [] };
  const reply = (b, status = 200) => Response.json(b, { status });
  gh.fetch = async (url, o = {}) => {
    const u = new URL(url), key = new Headers(o.headers).get('Authorization'), body = o.body && JSON.parse(o.body);
    gh.calls.push({ way: `${o.method || 'GET'} ${u.hostname}${u.pathname}`, key, body });
    if (u.href === 'https://github.com/login/oauth/access_token') {
      const fine = body.client_secret === env.GITHUB_CLIENT_SECRET && createHash('sha256').update(body.code_verifier).digest('base64url') === gh.challenge;
      return reply(body.code === 'good' && fine ? { access_token: 'login-token' } : { error: 'bad' });
    }
    if (u.pathname === '/user') return key === 'Bearer login-token' ? reply({ id: gh.person, login: 'x' }) : reply({}, 401);
    if (key !== 'Bearer repo-key') return reply({ message: 'Bad credentials' }, 401);
    if (u.pathname === '/graphql') {
      const tree = (d) => ({ entries: [...gh.files].filter(([p]) => p.startsWith(d)).map(([p, b]) => ({ name: p.slice(d.length), oid: sha(b), object: { text: b.toString('utf8') } })) });
      return reply({ data: { repository: { posts: tree('content/posts/'), pages: tree('content/pages/') } } });
    }
    if (u.pathname.includes('/contents/')) {
      const p = u.pathname.split('/contents/')[1], old = gh.files.get(p), b = Buffer.from(body.content, 'base64');
      if (old && !body.sha) return reply({ message: 'Invalid request. "sha" wasn\'t supplied.' }, 422);
      if (old && body.sha !== sha(old)) return reply({ message: 'does not match' }, 409);
      gh.files.set(p, b);
      gh.commits.push({ path: p, message: body.message, text: b.toString('utf8') });
      return reply({ content: { sha: sha(b) }, commit: { sha: sha(p + b + gh.commits.length) } });
    }
    if (u.pathname.endsWith('/runs')) return reply({ workflow_runs: gh.runs() });
    if (u.pathname.endsWith('/check-runs')) return reply({ check_runs: [{ id: 9, name: 'sync', output: { annotations_count: gh.notes().length } }] });
    if (u.pathname.endsWith('/annotations')) return reply(gh.notes());
    return reply({ message: 'Not Found' }, 404);
  };
  return gh;
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
export function serve(gh, port = 0) {
  const real = globalThis.fetch;
  globalThis.fetch = (u, o) => (/^https:\/\/(api\.)?github\.com/.test(String(u)) ? gh.fetch(u, o) : real(u, o));
  const rules = readFileSync(new URL('editor/public/_headers', root), 'utf8').split(/\n(?=\/)/).map((b) => { const [p, ...h] = b.trim().split('\n'); return [p, h.map((l) => l.trim().split(/: (.*)/).slice(0, 2))]; });
  const server = createServer(async (q, a) => {
    const url = new URL(q.url, `http://localhost:${server.address().port}`);
    const chunks = [];
    for await (const c of q) chunks.push(c);
    if (/^\/(api\/|login$|auth$)/.test(url.pathname)) {
      const r = await worker.fetch(new Request(url, { method: q.method, headers: q.headers, body: chunks.length ? Buffer.concat(chunks) : undefined }), env);
      const to = r.headers.get('Location');
      if (to?.startsWith('https://github.com/login')) {            // "signing in" on github.com happens at once
        const s = new URL(to).searchParams;
        gh.challenge = s.get('code_challenge');
        a.writeHead(302, { Location: `/auth?code=good&state=${s.get('state')}`, 'Set-Cookie': r.headers.getSetCookie() });
        return a.end();
      }
      a.writeHead(r.status, { ...Object.fromEntries(r.headers), 'set-cookie': r.headers.getSetCookie() });
      return a.end(Buffer.from(await r.arrayBuffer()));
    }
    const file = url.pathname === '/' ? '/index.html' : extname(url.pathname) ? url.pathname : url.pathname + '.html';
    try {
      const b = readFileSync(new URL('editor/public' + file, root));
      a.writeHead(200, { 'Content-Type': TYPES[extname(file)], ...Object.fromEntries(rules.filter(([p]) => p === '/*' || p === url.pathname).flatMap(([, h]) => h)) });
      a.end(b);
    } catch { a.writeHead(404); a.end(); }
  });
  return new Promise((done) => server.listen(port, '127.0.0.1', () => done(server)));
}
export function withFiles(gh) {
  for (const k of ['posts', 'pages']) for (const f of readdirSync(new URL(`content/${k}`, root))) if (f.endsWith('.md')) gh.files.set(`content/${k}/${f}`, readFileSync(new URL(`content/${k}/${f}`, root)));
  return gh;
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const s = await serve(withFiles(fakeGitHub()), 8790);
  console.log(`http://localhost:${s.address().port}`);
}
