#!/usr/bin/env python3
"""
blogger_login: connects this repository to your Blogger account. Run it once, on your own computer.

  python3 tools/blogger_login.py ~/Downloads/client_secret_....json

It opens Google in your browser, you allow access, and the three secrets are saved in GitHub.
With the GitHub CLI (gh) this happens by itself. Without it, the values are shown for you to copy.
Nothing is saved in this folder. All steps: BLOGGER-SYNC.md. No dependencies, Python 3.8+.
"""
import base64, hashlib, http.server, json, secrets, shutil, subprocess, sys, urllib.error, urllib.parse, urllib.request, webbrowser

REPO = 'moovendhan-v/cybertechmind-blog'
SCOPE = 'https://www.googleapis.com/auth/blogger'


def main(argv):
    if len(argv) != 1:
        print(__doc__)
        return 1
    with open(argv[0], encoding='utf-8') as f:
        app = json.load(f).get('installed')
    if not app:
        print('This file is not for a "Desktop app". Create the client again with that type.')
        return 1
    state, verifier = secrets.token_urlsafe(24), secrets.token_urlsafe(64)
    answer = {}

    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            q = dict(urllib.parse.parse_qsl(urllib.parse.urlparse(self.path).query))
            good = secrets.compare_digest(q.get('state', ''), state)
            if good:
                answer.update(q)
            self.send_response(200 if good else 400)
            self.send_header('Content-Type', 'text/plain; charset=utf-8')
            self.end_headers()
            self.wfile.write(b'Done. You can close this tab and go back to the terminal.' if good else b'Not expected.')

        def log_message(self, *a):
            pass

    server = http.server.HTTPServer(('127.0.0.1', 0), Handler)
    back = 'http://127.0.0.1:%d' % server.server_port
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b'=').decode()
    url = 'https://accounts.google.com/o/oauth2/v2/auth?' + urllib.parse.urlencode({
        'client_id': app['client_id'], 'redirect_uri': back, 'response_type': 'code', 'scope': SCOPE, 'state': state,
        'access_type': 'offline', 'prompt': 'consent', 'code_challenge': challenge, 'code_challenge_method': 'S256'})
    print('Your browser opens now. If not, open this address:\n\n%s\n' % url)
    webbrowser.open(url)
    while not answer:
        server.handle_request()
    server.server_close()
    if 'code' not in answer:
        print('Google said: %s' % answer.get('error', 'no answer'))
        return 1
    body = urllib.parse.urlencode({'client_id': app['client_id'], 'client_secret': app['client_secret'], 'code': answer['code'],
                                   'code_verifier': verifier, 'redirect_uri': back, 'grant_type': 'authorization_code'}).encode()
    try:
        with urllib.request.urlopen('https://oauth2.googleapis.com/token', body, timeout=60) as r:
            token = json.load(r).get('refresh_token')
    except urllib.error.HTTPError as e:
        print('Google answered %d: %s' % (e.code, json.load(e).get('error_description', e.reason)))
        return 1
    if not token:
        print('Google sent no long-lasting login. Run this again and allow access.')
        return 1
    values = {'BLOGGER_CLIENT_ID': app['client_id'], 'BLOGGER_CLIENT_SECRET': app['client_secret'], 'BLOGGER_REFRESH_TOKEN': token}
    if shutil.which('gh') and all(subprocess.run(['gh', 'secret', 'set', k, '--repo', REPO], input=v, text=True).returncode == 0 for k, v in values.items()):
        print('\nAll three secrets are saved in GitHub. You can delete the downloaded file now.')
        return 0
    print('\nAdd these three at https://github.com/%s/settings/secrets/actions (New repository secret).' % REPO)
    print('Never paste them into a chat, an issue or a file.\n')
    for k, v in values.items():
        print('%s\n%s\n' % (k, v))
    return 0


if __name__ == '__main__':
    try:
        sys.exit(main(sys.argv[1:]))
    except KeyboardInterrupt:
        sys.exit(1)
