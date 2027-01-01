#!/usr/bin/env python3
"""
blogger_sync: keeps Blogger in step with the Markdown files in content/posts and content/pages.

  python3 tools/blogger_sync.py --check     convert every file and show problems, change nothing
  python3 tools/blogger_sync.py             update Blogger (GitHub runs this on every push)

How it knows what to do: each synced post ends with a hidden line that holds the name of its file and a
fingerprint of it. A file with the same fingerprint is skipped, so only changed posts are updated.
Posts without a file are never touched, and nothing is ever deleted. No dependencies, Python 3.8+.
"""
import hashlib, json, os, re, subprocess, sys, time
import urllib.error, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
import md2blog  # noqa: E402

KINDS = {'posts': 'content/posts', 'pages': 'content/pages'}
MARK = re.compile(r'\s*<!-- md: (\S+) ([0-9a-f]{16}) -->\s*')
# real keys must never reach the blog; AWS's own documentation examples end in EXAMPLE
KEYS = re.compile(r'AKIA(?![0-9A-Z]*EXAMPLE)[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{30,}|xox[baprs]-[A-Za-z0-9-]{20,}'
                  r'|-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----\s+[A-Za-z0-9+/=]{40,}')
API = os.environ.get('BLOGGER_API', 'https://blogger.googleapis.com/v3')
TOKEN_URL = os.environ.get('BLOGGER_TOKEN_URL', 'https://oauth2.googleapis.com/token')


class Problem(Exception):
    """Something the writer can fix. Shown without a stack trace."""


# ---------------------------------------------------------------- Blogger
def call(method, url, body=None, token=None, form=False):
    data = None
    headers = {'Accept': 'application/json'}
    if body is not None:
        data = (urllib.parse.urlencode(body) if form else json.dumps(body)).encode('utf-8')
        headers['Content-Type'] = 'application/x-www-form-urlencoded' if form else 'application/json'
    elif method == 'POST':
        data = b''
    if token:
        headers['Authorization'] = 'Bearer ' + token
    # creating and publishing are not repeated: a lost answer could otherwise make a second post
    tries = 4 if method in ('GET', 'PATCH') or form else 1
    for n in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data, headers, method=method), timeout=60) as r:
                return json.loads(r.read().decode('utf-8') or '{}')
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504) and n + 1 < tries:
                time.sleep(2 ** n)
                continue
            try:
                err = json.loads(e.read().decode('utf-8'))
            except ValueError:
                err = {}
            why = err.get('error_description') or err.get('error')
            if isinstance(why, dict):
                why = why.get('message')
            if err.get('error') == 'invalid_grant':
                why = 'the Google login has expired. Run tools/blogger_login.py again (see BLOGGER-SYNC.md)'
            raise Problem('Google answered %d: %s' % (e.code, why or e.reason))
        except (urllib.error.URLError, TimeoutError) as e:
            if n + 1 < tries:
                time.sleep(2 ** n)
                continue
            raise Problem('Google could not be reached: %s' % getattr(e, 'reason', e))


class Blogger:
    def __init__(self, env):
        self.token = call('POST', TOKEN_URL, {
            'client_id': env['BLOGGER_CLIENT_ID'].strip(), 'client_secret': env['BLOGGER_CLIENT_SECRET'].strip(),
            'refresh_token': env['BLOGGER_REFRESH_TOKEN'].strip(), 'grant_type': 'refresh_token'}, form=True)['access_token']
        blog = call('GET', API + '/blogs/byurl?' + urllib.parse.urlencode({'url': env['BLOG_URL']}), token=self.token)
        self.base = '%s/blogs/%s/' % (API, blog['id'])

    def ask(self, method, path, body=None, **params):
        query = urllib.parse.urlencode(params, doseq=True)
        return call(method, self.base + path + ('?' + query if query else ''), body, self.token)

    def everything(self, kind):
        items, page = [], None
        status = ['LIVE', 'DRAFT', 'SCHEDULED'] if kind == 'posts' else ['LIVE', 'DRAFT']
        while True:
            more = {'pageToken': page} if page else {}
            r = self.ask('GET', kind, status=status, view='ADMIN', fetchBodies='true', maxResults=50, **more)
            items += r.get('items', [])
            page = r.get('nextPageToken')
            if not page:
                return items


# ---------------------------------------------------------------- files
class Doc:
    def __init__(self, kind, path):
        self.kind, self.path = kind, path
        with open(os.path.join(ROOT, path), encoding='utf-8') as f:
            self.source = f.read()
        if KEYS.search(self.source):
            raise Problem('there seems to be a real key or token in this file. Remove it, and make a new key, because this repository is public')
        self.html, self.meta = md2blog.convert(self.source)
        self.title = self.meta.get('title', '').strip()
        if not self.title:
            raise Problem('no title. Add "title: ..." at the top')
        if not re.sub(r'<[^>]+>|\s', '', self.html):
            raise Problem('the file has no text')
        labels = [x.strip() for x in (self.meta.get('labels') or self.meta.get('tags') or '').split(',') if x.strip()]
        if self.meta.get('series'):
            labels.append('Series: ' + self.meta['series'])
        self.labels = list(dict.fromkeys(labels))
        self.draft = self.meta.get('draft', '').lower() in ('true', 'yes', '1')
        self.url = urllib.parse.urlparse(self.meta.get('url', '')).path
        self.slug = self.meta.get('slug') or os.path.splitext(os.path.basename(path))[0]
        # copied from the blog and not edited since: the blog already shows this text
        self.untouched = self.meta.get('imported') == import_mark(self.source)
        self.assets = []
        self.html = re.sub(r'(<img\b[^>]*?\bsrc=")([^"]+)(")', self._image, self.html)
        self.html = re.sub(r'(<span class="cm-seo"[^>]*?\bdata-image=")([^"]+)(")', self._image, self.html)

    def _local(self, ref):
        """'../images/a.png' -> 'content/images/a.png'; None for a web address."""
        if re.match(r'(?:[a-z][a-z0-9+.-]*:|//|#)', ref, re.I):
            return None
        ref = urllib.parse.unquote(re.split(r'[?#]', ref)[0])
        full = os.path.realpath(os.path.join(ROOT, ref.lstrip('/')) if ref.startswith('/') else os.path.join(ROOT, os.path.dirname(self.path), ref))
        if not full.startswith(os.path.realpath(ROOT) + os.sep):
            raise Problem('"%s" is outside this repository' % ref)
        return os.path.relpath(full, os.path.realpath(ROOT)).replace(os.sep, '/')

    def _image(self, m):
        path = self._local(m.group(2))
        if path is None:
            return m.group(0)
        full = os.path.join(ROOT, path)
        if not os.path.isfile(full):
            raise Problem('the picture "%s" does not exist' % m.group(2))
        with open(full, 'rb') as f:
            self.assets.append(hashlib.sha256(f.read()).hexdigest())
        return m.group(1) + picture_url(path) + m.group(3)

    def finish(self, urls):
        """Point links between .md files to the blog, then add the hidden line."""
        found, self.open_links = [], []

        def link(m):
            if not re.split(r'[?#]', m.group(2))[0].lower().endswith('.md'):
                return m.group(0)
            path = self._local(m.group(2))
            if path is None:
                return m.group(0)
            if not urls.get(path):
                self.open_links.append(m.group(2))
                return m.group(0)
            found.append(urls[path])
            return m.group(1) + urls[path] + m.group(3)
        html = re.sub(r'(<a href=")([^"]+)(")', link, self.html)
        mark = hashlib.sha256('\n'.join([self.source] + self.assets + found).encode('utf-8')).hexdigest()[:16]
        return html.rstrip() + '\n<!-- md: %s %s -->\n' % (self.path, mark), mark


def import_mark(source):
    """The fingerprint of a file as it came from the blog, without its "imported:" line and its topics."""
    top, line, text = source.replace('\r\n', '\n').partition('\n---\n')
    top = re.sub(r'(?mi)^(?:imported|labels|tags):.*\n?', '', top + '\n')
    return hashlib.sha256((top + line + text).encode('utf-8')).hexdigest()[:16]


def picture_url(path):
    """The address of a picture at the commit that last changed it, so a new picture is never hidden by a cache."""
    repo = os.environ.get('GITHUB_REPOSITORY', 'OWNER/REPO')
    r = subprocess.run(['git', 'log', '-1', '--format=%H', '--', path], cwd=ROOT, capture_output=True, text=True)
    return 'https://cdn.jsdelivr.net/gh/%s@%s/%s' % (repo, r.stdout.strip() or 'main', urllib.parse.quote(path))


def read_files():
    docs, problems = [], []
    for kind, folder in KINDS.items():
        for base, _, names in sorted(os.walk(os.path.join(ROOT, folder))):
            for name in sorted(names):
                path = os.path.relpath(os.path.join(base, name), ROOT).replace(os.sep, '/')
                if not name.lower().endswith('.md') or name.lower() == 'readme.md':
                    continue
                if re.search(r'\s', path):
                    problems.append((path, 'the file name has a space. Use - instead'))
                    continue
                try:
                    docs.append(Doc(kind, path))
                except (Problem, UnicodeDecodeError) as e:
                    problems.append((path, str(e)))
    return docs, problems


# ---------------------------------------------------------------- sync
def mark_of(item):
    found = MARK.findall(item.get('content') or '')
    return found[-1] if found else (None, None)


def path_of(item):
    return urllib.parse.urlparse(item.get('url') or '').path


def find(doc, items, fingerprint):
    """The Blogger post that belongs to this file, or None for a new one."""
    for it in items:
        if mark_of(it)[0] == doc.path:
            return it
    for it in items:                                # the file was renamed or moved
        old, mark = mark_of(it)
        if old and mark == fingerprint and not os.path.exists(os.path.join(ROOT, old)):
            return it
    if doc.url:
        for it in items:
            if path_of(it) == doc.url:
                if mark_of(it)[0] and os.path.exists(os.path.join(ROOT, mark_of(it)[0])):
                    raise Problem('"url:" points to the page that already belongs to %s' % mark_of(it)[0])
                return it
        raise Problem('"url: %s" was not found on the blog. Remove this line for a new one' % doc.meta['url'])
    for it in items:
        if (it.get('title') or '').strip().lower() == doc.title.lower():
            raise Problem('the blog already has "%s". To update that one, add this line at the top of the file: url: %s' % (doc.title, path_of(it) or '(publish it first)'))
    return None


def backup(doc, item):
    folder = os.environ.get('BACKUP_DIR')
    if folder:
        os.makedirs(folder, exist_ok=True)
        with open(os.path.join(folder, doc.path.replace('/', '_')[:-3] + '.html'), 'w', encoding='utf-8') as f:
            f.write(item.get('content') or '')


def push(blog, doc, item, content):
    """Create or update one post. Returns (what happened, the post)."""
    body = {'title': doc.title, 'content': content}
    # until the last step is done the fingerprint is empty, so a run that breaks off is finished by the next one
    half = MARK.sub(lambda m: '\n<!-- md: %s %s -->\n' % (m.group(1), '0' * 16), content)
    if doc.kind == 'posts' and doc.labels:
        body['labels'] = doc.labels
    what = 'updated'
    if item is None:
        # Blogger makes the address from the title at the first publishing, so the file name is the title until then
        item = blog.ask('POST', doc.kind, dict(body, **({} if doc.draft else {'title': doc.slug, 'content': half})), isDraft='true')
        item['status'] = 'DRAFT'
        what = 'saved as draft' if doc.draft else 'published'
        if doc.draft:
            return what, item
    else:
        backup(doc, item)
        if item.get('status') == 'DRAFT' and not doc.draft:
            blog.ask('PATCH', '%s/%s' % (doc.kind, item['id']), dict(body, title=doc.slug, content=half))
            what = 'published'
    if item.get('status') == 'DRAFT' and not doc.draft:
        blog.ask('POST', '%s/%s/publish' % (doc.kind, item['id']))
    new = blog.ask('PATCH', '%s/%s' % (doc.kind, item['id']), body)
    return what, dict(item, **new)


def sync(blog, docs):
    items = {k: blog.everything(k) for k in KINDS}
    done, problems, urls = {}, {}, {}
    for its in items.values():
        for it in its:
            if mark_of(it)[0] and it.get('status') == 'LIVE':
                urls[mark_of(it)[0]] = path_of(it)
    for d in docs:
        if d.url:
            urls.setdefault(d.path, d.url)
    # the second round only fills in links to posts that were new in the first round
    for _ in range(2):
        for doc in docs:
            if doc.path in problems:
                continue
            try:
                content, fingerprint = doc.finish(urls)
                item = find(doc, items[doc.kind], fingerprint)
                if doc.untouched and item is not None and mark_of(item)[0] is None:
                    if doc.kind == 'posts' and doc.labels and sorted(doc.labels) != sorted(item.get('labels') or []):
                        # only the topics are sent, so the text in Blogger stays exactly as it is
                        backup(doc, item)
                        item.update(blog.ask('PATCH', 'posts/%s' % item['id'], {'labels': doc.labels}))
                        done[doc.path] = ('topics updated', item)
                    done.setdefault(doc.path, ('same as on the blog', item))
                    continue
                publish = item is not None and item.get('status') == 'DRAFT' and not doc.draft
                if item is not None and mark_of(item) == (doc.path, fingerprint) and not publish:
                    done.setdefault(doc.path, ('no change', item))
                    continue
                what, new = push(blog, doc, item, content)
                new['content'] = content
                items[doc.kind] = [i for i in items[doc.kind] if i['id'] != new['id']] + [new]
                if doc.path not in done or done[doc.path][0] == 'no change':
                    done[doc.path] = (what, new)
                if new.get('url') and new.get('status') != 'DRAFT':
                    urls[doc.path] = path_of(new)
            except Problem as e:
                problems[doc.path] = str(e)
    left = [(mark_of(it)[0], it) for its in items.values() for it in its
            if mark_of(it)[0] and not os.path.exists(os.path.join(ROOT, mark_of(it)[0]))]
    return done, problems, left


# ---------------------------------------------------------------- report
def report(lines):
    text = '\n'.join(lines)
    print(text)
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as f:
            f.write('\n\n'.join(lines) + '\n')


def tell(path, text, level='error'):
    """A note on the GitHub run, which the editor shows next to the post."""
    if os.environ.get('GITHUB_ACTIONS'):
        clean = lambda t: t.replace('%', '%25').replace('\r', ' ').replace('\n', ' ')
        print('::%s title=%s::%s' % (level, clean(path).replace(':', '%3A').replace(',', '%2C'), clean(text)))


def main(argv):
    docs, bad = read_files()
    lines = ['%s: PROBLEM: %s' % b for b in bad]
    if '--check' in argv:
        for d in docs:
            try:
                d.finish({})
            except Problem as e:
                bad.append((d.path, str(e)))
                lines.append('%s: PROBLEM: %s' % bad[-1])
                continue
            lines.append('%s: OK (%s)' % (d.path, d.title))
            lines += ['   tip: ' + w for w in md2blog.lint(d.source, d.meta, d.html)]
        report(lines or ['No Markdown files yet.'])
        for b in bad:
            tell(*b)
        return 1 if bad else 0
    names = ('BLOGGER_CLIENT_ID', 'BLOGGER_CLIENT_SECRET', 'BLOGGER_REFRESH_TOKEN')
    missing = [n for n in names if not os.environ.get(n, '').strip()]
    if missing:
        if not docs and not bad:
            report(['No Markdown files yet, and not connected to Blogger yet. The steps are in BLOGGER-SYNC.md.'])
            return 0
        report(['Not connected to Blogger yet. Missing: %s. The steps are in BLOGGER-SYNC.md.' % ', '.join(missing)])
        tell('Blogger', 'Not connected to Blogger yet. Missing: %s' % ', '.join(missing))
        return 1
    env = dict(os.environ)
    env.setdefault('BLOG_URL', 'https://www.cybertechmind.com/')
    try:
        done, problems, left = sync(Blogger(env), docs)
    except Problem as e:
        report(['PROBLEM: %s' % e])
        tell('Blogger', str(e))
        return 1
    for path, (what, item) in done.items():
        lines.append('%s: %s %s' % (path, what, item.get('url') or ''))
        if what not in ('no change', 'same as on the blog'):
            tell(path, '%s | %s' % (what, (item.get('url') or '').replace('http://', 'https://')), 'notice')
    for d in docs:
        if done.get(d.path, ('no change',))[0] not in ('no change', 'same as on the blog'):
            lines += ['   tip: ' + w for w in md2blog.lint(d.source, d.meta, d.html)]
            lines += ['   tip: the link to "%s" works once that post is published' % x for x in getattr(d, 'open_links', [])]
    lines += ['%s: PROBLEM: %s' % p for p in problems.items()]
    lines += ['%s: the file is gone, the post stays on the blog. Delete it in Blogger if you want: %s' % (p, i.get('url') or i.get('title')) for p, i in left]
    report(lines or ['No Markdown files yet.'])
    for p in bad + list(problems.items()):
        tell(*p)
    return 1 if bad or problems else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
