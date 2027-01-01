import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker from '../worker.js';
import { env, fakeGitHub } from './fake.mjs';

const site = 'https://write.example.com', gh = fakeGitHub();
globalThis.fetch = gh.fetch;
const call = (way, path, { cookie, body, origin = site, raw, ...more } = {}) => worker.fetch(new Request(site + path, {
  method: way, headers: { ...(cookie ? { Cookie: cookie } : {}), ...(origin ? { Origin: origin } : {}) }, body: raw ?? (body && JSON.stringify(body)), ...more,
}), env);
const cookies = (r) => r.headers.getSetCookie().map((c) => c.split(';')[0]);
async function signIn() {
  const r = await call('GET', '/login'), to = new URL(r.headers.get('Location'));
  gh.challenge = to.searchParams.get('code_challenge');
  assert.equal(to.searchParams.get('scope'), null, 'signing in asks for no rights');
  return { state: to.searchParams.get('state'), cookie: cookies(r)[0] };
}
const session = async () => { const { state, cookie } = await signIn(); return cookies(await call('GET', `/auth?code=good&state=${state}`, { cookie })).find((c) => c.startsWith('__Host-editor=')); };

test('only the owner gets in', async () => {
  const { state, cookie } = await signIn();
  const ok = await call('GET', `/auth?code=good&state=${state}`, { cookie });
  const set = ok.headers.getSetCookie().find((c) => c.startsWith('__Host-editor='));
  assert.match(set, /HttpOnly; Secure; SameSite=Lax/);
  assert.ok(!/login-token|repo-key|client-secret/.test(set), 'no key in the cookie');
  gh.person = 43;
  const other = await call('GET', `/auth?code=good&state=${state}`, { cookie });
  gh.person = 42;
  assert.equal(other.headers.get('Location'), '/?problem=account');
  assert.ok(!cookies(other).some((c) => c.startsWith('__Host-editor=')));
  for (const [path, c] of [['/auth?code=good&state=wrong', cookie], [`/auth?code=good&state=${state}`, undefined], [`/auth?code=bad&state=${state}`, cookie]]) {
    assert.equal((await call('GET', path, { cookie: c })).headers.get('Location'), '/?problem=again');
  }
});

test('nothing works without a sign-in, with a changed cookie or from another website', async () => {
  const good = await session(), before = gh.calls.length;
  const until = Date.now() + 1e9;
  for (const cookie of [undefined, good + 'x', `__Host-editor=42:${until}.`, `__Host-editor=42:${until}.${good.split('.')[1]}`, good.replace('42:', '43:')]) {
    for (const [way, path] of [['GET', '/api/files'], ['PUT', '/api/file'], ['POST', '/api/picture'], ['GET', '/api/status']]) assert.equal((await call(way, path, { cookie, body: way === 'GET' ? undefined : {} })).status, 401);
  }
  for (const origin of ['https://evil.example', null]) assert.equal((await call('PUT', '/api/file', { cookie: good, origin, body: { path: 'content/posts/a.md', text: 'x' } })).status, 403);
  const { cookie: state } = await signIn();
  assert.equal((await call('GET', '/api/files', { cookie: state.replace('-state=', '=') })).status, 401, 'the cookie of the sign-in step is no session');
  assert.equal(gh.calls.length, before, 'GitHub was not asked');
  const real = Date.now;
  Date.now = () => real() + 15 * 864e5;
  assert.equal((await call('GET', '/api/files', { cookie: good })).status, 401, 'ends after 14 days');
  Date.now = real;
});

test('saving', async () => {
  const cookie = await session(), put = (body) => call('PUT', '/api/file', { cookie, body });
  const a = await put({ path: 'content/posts/a.md', text: 'é one', title: 'A' });
  const { sha } = await a.json();
  assert.equal(gh.files.get('content/posts/a.md').toString(), 'é one');
  assert.equal((await put({ path: 'content/posts/a.md', text: 'two' })).status, 409, 'a new post never replaces another one');
  assert.equal((await put({ path: 'content/posts/a.md', text: 'two', sha })).status, 200);
  assert.equal((await put({ path: 'content/posts/a.md', text: 'three', sha })).status, 409, 'changed somewhere else');
  for (const path of ['md2blog.py', '.github/workflows/blogger.yml', 'content/posts/../../x.md', 'content/posts/a/b.md', 'content/posts/a.html', 'content/posts/.md', undefined]) assert.equal((await put({ path, text: 'x' })).status, 400, path);
  for (const key of ['AKIA' + 'ABCDEFGHIJKLMNOP', 'ghp_' + 'a'.repeat(36), 'github_pat_' + 'a'.repeat(40)]) assert.equal((await put({ path: 'content/posts/k.md', text: key })).status, 400);
  assert.equal((await put({ path: 'content/posts/k.md', text: 'AKIAIOSFODNN7EXAMPLE' })).status, 200);
  const list = await (await call('GET', '/api/files', { cookie })).text();
  assert.ok(list.includes('two') && !/repo-key|client-secret/.test(list));
});

test('pictures', async () => {
  const cookie = await session(), png = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
  const add = (raw, name) => call('POST', '/api/picture?name=' + encodeURIComponent(name), { cookie, raw });
  const { name } = await (await add(png, 'My Foto (1).PNG')).json();
  assert.match(name, /^my-foto-1-[0-9a-f]{6}\.png$/);
  assert.match(gh.commits.at(-1).message, /\[skip ci\]/);
  assert.equal((await (await add(png, 'My Foto (1).PNG')).json()).name, name, 'twice is fine');
  assert.match((await (await add(png, '../../x')).json()).name, /^x-/);
  assert.equal((await add(Buffer.from('<svg onload=alert(1)>'), 'a.svg')).status, 415);
  assert.equal((await add(Buffer.alloc(5_000_001), 'big.png')).status, 413);
});

test('how far the blog is', async () => {
  const cookie = await session(), ask = async () => (await call('GET', `/api/status?commit=${'a'.repeat(40)}&path=content/posts/a.md`, { cookie })).json();
  const run = (status, conclusion) => { gh.runs = () => [{ status, conclusion, html_url: 'https://github.com/run' }]; };
  gh.runs = () => [];
  assert.equal((await ask()).state, 'waiting');
  run('in_progress');
  assert.equal((await ask()).state, 'waiting');
  run('completed', 'cancelled');
  assert.equal((await ask()).state, 'replaced');
  run('completed', 'success');
  gh.notes = () => [{ title: 'content/posts/a.md', annotation_level: 'notice', message: 'published | https://blog/a.html' }];
  assert.deepEqual(await ask(), { state: 'done', what: 'published', link: 'https://blog/a.html', page: 'https://github.com/run' });
  run('completed', 'failure');
  assert.equal((await ask()).state, 'done', 'another file had the problem');
  gh.notes = () => [{ title: 'content/posts/a.md', annotation_level: 'failure', message: 'no title' }];
  assert.equal((await ask()).why, 'no title');
  gh.notes = () => [{ title: 'Blogger', annotation_level: 'failure', message: 'login expired' }];
  assert.equal((await ask()).why, 'login expired');
});
