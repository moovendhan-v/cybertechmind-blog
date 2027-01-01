#!/usr/bin/env python3
"""Tests blogger_sync against a small stand-in for Blogger. Run: python3 tools/test_blogger_sync.py"""
import http.server, json, os, re, sys, tempfile, threading, unittest, urllib.parse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import blogger_sync as bs  # noqa: E402

DB = {}


class Fake(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def reply(self, data, code=200):
        b = json.dumps(data).encode()
        self.send_response(code)
        self.send_header('Content-Length', str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def handle_one(self):
        u = urllib.parse.urlparse(self.path)
        q = urllib.parse.parse_qs(u.query)
        raw = self.rfile.read(int(self.headers.get('Content-Length') or 0))
        if u.path == '/token':
            return self.reply({'access_token': 't'}) if b'refresh_token=good' in raw else self.reply({'error': 'invalid_grant', 'error_description': 'Bad'}, 400)
        assert self.headers['Authorization'] == 'Bearer t'
        if u.path == '/v3/blogs/byurl':
            return self.reply({'id': '7'})
        m = re.match(r'/v3/blogs/7/(posts|pages)(?:/(\d+))?(/publish)?$', u.path)
        items = DB[m.group(1)]
        if self.command == 'GET':
            start = int(q.get('pageToken', ['0'])[0])      # two per page, to test turning pages
            out = {'items': items[start:start + 2]}
            if start + 2 < len(items):
                out['nextPageToken'] = str(start + 2)
            return self.reply(out)
        DB['log'].append((self.command, u.path))
        if DB.get('fail') == (self.command, bool(m.group(3))):
            return self.reply({'error': {'message': 'broken'}}, 400)
        if not m.group(2):
            it = dict(json.loads(raw), id=str(100 + len(DB['log'])), status='DRAFT')
            items.append(it)
            return self.reply(it)
        it = next(i for i in items if i['id'] == m.group(2))
        if m.group(3):
            it['status'] = 'LIVE'
            folder = '/p/' if m.group(1) == 'pages' else '/2027/01/'
            it['url'] = 'http://www.cybertechmind.com' + folder + re.sub(r'[^a-z0-9]+', '-', it['title'].lower()) + '.html'
        else:
            it.update(json.loads(raw))
        return self.reply(it)

    do_GET = do_POST = do_PATCH = handle_one


class SyncTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        bs.ROOT = os.path.realpath(self.tmp.name)
        DB.clear()
        DB.update(log=[], posts=[
            {'id': '1', 'title': 'Old one', 'content': '<p>old</p>', 'status': 'LIVE', 'url': 'http://www.cybertechmind.com/2025/01/old.html'},
            {'id': '2', 'title': 'Second', 'content': 'x', 'status': 'LIVE', 'url': 'http://www.cybertechmind.com/2025/01/second.html'},
            {'id': '3', 'title': 'Third', 'content': 'y', 'status': 'LIVE', 'url': 'http://www.cybertechmind.com/2025/01/third.html'}], pages=[])
        os.environ['BACKUP_DIR'] = os.path.join(bs.ROOT, 'before')

    def tearDown(self):
        self.tmp.cleanup()

    def put(self, path, text):
        full = os.path.join(bs.ROOT, path)
        os.makedirs(os.path.dirname(full), exist_ok=True)
        with open(full, 'wb') as f:
            f.write(text if isinstance(text, bytes) else text.encode())

    def run_sync(self):
        DB['log'].clear()
        docs, bad = bs.read_files()
        done, problems, left = bs.sync(bs.Blogger(ENV), docs)
        return {k: v[0] for k, v in done.items()}, dict(bad, **problems), left

    def post(self, title):
        return next(p for p in DB['posts'] + DB['pages'] if p['title'] == title)

    def test_new_then_only_the_changed_one(self):
        self.put('content/posts/a-first.md', '---\ntitle: My first\nlabels: AWS, Security\n---\n\nHello **you**\n')
        self.put('content/posts/b.md', '# Title B\n\nText\n')
        self.put('content/pages/contact-me.md', '# Write to me\n\nText\n')
        done, bad, _ = self.run_sync()
        self.assertEqual((set(done.values()), bad), ({'published'}, {}))
        p = self.post('My first')
        self.assertEqual((p['status'], p['labels'], p['url'][-21:]), ('LIVE', ['AWS', 'Security'], '/2027/01/a-first.html'))
        self.assertIn('<strong>you</strong>', p['content'])
        self.assertTrue(self.post('Write to me')['url'].endswith('/p/contact-me.html'))
        self.run_sync()
        self.assertEqual(DB['log'], [])                                # nothing changed, nothing sent
        self.put('content/posts/b.md', '# Title B\n\nNew text\n')
        done, _, _ = self.run_sync()
        self.assertEqual(DB['log'], [('PATCH', '/v3/blogs/7/posts/' + self.post('Title B')['id'])])
        self.assertEqual((done['content/posts/b.md'], done['content/posts/a-first.md']), ('updated', 'no change'))
        self.assertEqual(self.post('Old one')['content'], '<p>old</p>')

    def test_old_post_needs_its_address_and_is_backed_up(self):
        self.put('content/posts/old.md', '---\ntitle: old ONE\n---\nNew\n')
        _, bad, _ = self.run_sync()
        self.assertIn('url: /2025/01/old.html', bad['content/posts/old.md'])
        self.assertEqual(DB['log'], [])
        self.put('content/posts/old.md', '---\ntitle: Old one\nurl: https://www.cybertechmind.com/2025/01/old.html\n---\nNew\n')
        done, bad, _ = self.run_sync()
        self.assertEqual((done, bad, len(DB['posts'])), ({'content/posts/old.md': 'updated'}, {}, 3))
        with open(os.path.join(bs.ROOT, 'before/content_posts_old.html')) as f:
            self.assertEqual(f.read(), '<p>old</p>')
        self.put('content/posts/other.md', '---\ntitle: Q\nurl: /2025/01/old.html\n---\nNew\n')
        self.put('content/posts/none.md', '---\ntitle: R\nurl: /2025/01/none.html\n---\nNew\n')
        _, bad, _ = self.run_sync()
        self.assertEqual((len(bad), DB['log']), (2, []))

    def test_import_changes_nothing_until_edited(self):
        text = '---\ntitle: Old one\nurl: /2025/01/old.html\n---\n\nold | pipe\n'
        text = text.replace('\n---\n\n', '\nimported: %s\n---\n\n' % bs.import_mark(text))
        self.put('content/posts/old.md', text)
        self.assertEqual(self.run_sync()[:2], ({'content/posts/old.md': 'same as on the blog'}, {}))
        self.assertEqual((DB['log'], self.post('Old one')['content']), ([], '<p>old</p>'))
        self.put('content/posts/old.md', text.replace('pipe', 'new'))
        self.assertEqual(self.run_sync()[0], {'content/posts/old.md': 'updated'})
        self.put('content/posts/old.md', text)                         # going back to the first text also counts
        self.assertEqual(self.run_sync()[0], {'content/posts/old.md': 'updated'})
        self.assertIn('pipe', self.post('Old one')['content'])

    def test_topics_of_an_imported_post(self):
        text = '---\ntitle: Old one\nlabels: A, B\nurl: /2025/01/old.html\n---\n\nold\n\n---\n\nlabels: in the text\n'
        text = text.replace('\n---\n\nold', '\nimported: %s\n---\n\nold' % bs.import_mark(text))
        self.post('Old one')['labels'] = ['B', 'A']
        self.put('content/posts/old.md', text)
        self.assertEqual((self.run_sync()[0], DB['log']), ({'content/posts/old.md': 'same as on the blog'}, []))
        new = text.replace('labels: A, B', 'labels: C')
        self.put('content/posts/old.md', new)
        self.assertEqual(self.run_sync()[0], {'content/posts/old.md': 'topics updated'})
        self.assertEqual(DB['log'], [('PATCH', '/v3/blogs/7/posts/1')])
        p = self.post('Old one')
        self.assertEqual((p['labels'], p['content'], p['status']), (['C'], '<p>old</p>', 'LIVE'))
        self.run_sync()
        self.assertEqual(DB['log'], [])
        self.put('content/posts/old.md', new.replace('in the text', 'changed'))      # the text itself still counts
        self.assertEqual(self.run_sync()[0], {'content/posts/old.md': 'updated'})

    def test_draft_then_publish(self):
        self.put('content/posts/d.md', '---\ntitle: Later\ndraft: true\n---\nText\n')
        self.assertEqual(self.run_sync()[0]['content/posts/d.md'], 'saved as draft')
        self.assertEqual(self.post('Later')['status'], 'DRAFT')
        self.assertEqual(self.run_sync()[0]['content/posts/d.md'], 'no change')
        self.put('content/posts/d.md', '---\ntitle: Later\n---\nText\n')
        self.assertEqual(self.run_sync()[0]['content/posts/d.md'], 'published')
        self.assertTrue(self.post('Later')['url'].endswith('/d.html'))
        self.assertEqual(len(DB['posts']), 4)

    def test_broken_run_is_finished_by_the_next(self):
        self.put('content/posts/n.md', '# Nice title\n\nText\n')
        for step in (('POST', True), ('PATCH', False)):
            DB['fail'] = step
            self.assertIn('content/posts/n.md', self.run_sync()[1])
        DB.pop('fail')
        self.assertEqual(self.run_sync()[1], {})
        self.assertEqual((self.post('Nice title')['status'], len(DB['posts'])), ('LIVE', 4))
        self.run_sync()
        self.assertEqual(DB['log'], [])

    def test_rename_and_delete(self):
        self.put('content/posts/a.md', '# Title A\n\nText\n')
        self.run_sync()
        os.rename(os.path.join(bs.ROOT, 'content/posts/a.md'), os.path.join(bs.ROOT, 'content/posts/c.md'))
        self.assertEqual(self.run_sync()[0], {'content/posts/c.md': 'updated'})
        self.assertEqual(len(DB['posts']), 4)
        os.remove(os.path.join(bs.ROOT, 'content/posts/c.md'))
        left = self.run_sync()[2]
        self.assertEqual(([p for p, _ in left], DB['log'], len(DB['posts'])), (['content/posts/c.md'], [], 4))

    def test_pictures_and_links(self):
        self.put('content/images/x.png', b'1')
        self.put('content/posts/a.md', '# Title A\n\n![Alt](../images/x.png)\n\nSee [B](b.md), [home](/), [topic](/search/label/AWS) and `<img src="no.png">`\n')
        self.put('content/posts/b.md', '# Title B\n\nText\n')
        _, bad, _ = self.run_sync()
        self.assertEqual(bad, {})
        c = self.post('Title A')['content']
        self.assertRegex(c, r'src="https://cdn\.jsdelivr\.net/gh/[^"]+/content/images/x\.png"')
        self.assertIn('href="/2027/01/b.html"', c)
        self.assertIn('href="/"', c)
        self.run_sync()
        self.assertEqual(DB['log'], [])
        self.put('content/images/x.png', b'2')                         # a new picture updates the post that shows it
        self.assertEqual([k for k, v in self.run_sync()[0].items() if v == 'updated'], ['content/posts/a.md'])

    def test_refused_files(self):
        self.put('content/posts/key.md', '# Key\n\n' + 'AKIA' + 'ABCDEFGHIJKLMNOP\n')
        self.put('content/posts/sample.md', '# Docs key\n\nAKIAIOSFODNN7EXAMPLE\n')
        self.put('content/posts/pic.md', '# Pic\n\n![a](nope.png)\n')
        self.put('content/posts/out.md', '# Out\n\n![a](../../../etc/hosts)\n')
        self.put('content/posts/two words.md', '# Two\n\nx\n')
        self.put('content/posts/empty.md', '# Empty\n')
        self.put('content/posts/notitle.md', 'Text only\n')
        done, bad, _ = self.run_sync()
        self.assertEqual((list(done), len(bad)), (['content/posts/sample.md'], 6))

    def test_expired_login(self):
        with self.assertRaisesRegex(bs.Problem, 'login has expired'):
            bs.Blogger(dict(ENV, BLOGGER_REFRESH_TOKEN='bad'))


if __name__ == '__main__':
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Fake)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    here = 'http://127.0.0.1:%d' % server.server_port
    os.environ['no_proxy'] = '127.0.0.1'
    bs.API, bs.TOKEN_URL = here + '/v3', here + '/token'
    ENV = {'BLOGGER_CLIENT_ID': 'a', 'BLOGGER_CLIENT_SECRET': 'b', 'BLOGGER_REFRESH_TOKEN': 'good', 'BLOG_URL': 'https://www.cybertechmind.com/'}
    unittest.main()
