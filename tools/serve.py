# tools/serve.py — the server for development (npm run serve): threaded, with a deep listen queue (python's http.server
# keeps 5 pending connections, and the browser opens dozens at once while the city streams in, so some requests failed).
# Every file is asked for anew on each load, but an unchanged one is answered with 304 (its ETag: time and size), so
# that a reload carries only what was edited.
#
# It also exchanges edited modules in the running game (tools/hot.py says which, tools/dev-hot.mjs does it in the page):
#   play.html                       comes with a <script> for tools/dev-hot.mjs; the file itself and the live game know nothing of it
#   /__hot/changes?since=<ms>       what was edited since then
#   /__hot/plan?page=<id>&files=…   which modules have to be loaded again for that, under which version
#   play.html?hudlab…               the page without the 3D game: tools/hud-lab/stage.mjs in place of js/start.js (/tools/hud-lab/ shows them all)
#   /js/<name>.js?hot=<version>     such a module, its imports pointing at the versions that belong with it
# play.html?fast starts sooner: the streets only 500 m round the player (more come as one moves, as on a phone), and only the
# shaders of the first view compiled beforehand, so the first look round stutters. Not for judging frame times.
# usage: python3 tools/serve.py [port]   → http://127.0.0.1:8765/
import http.server
import json
import os
import re
import sys
from urllib.parse import parse_qs, urlsplit

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hot import Hot  # noqa: E402

HOT = Hot('.')
FAST = 'worldRadius:500,precompileAll:false'
SCRIPT = b'<script type="module" src="./tools/dev-hot.mjs"></script>\n'


class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'  # (one connection for many files)

    def do_GET(self):
        url = urlsplit(self.path)
        query = {k: v[0] for k, v in parse_qs(url.query).items()}
        if url.path == '/__hot/changes':
            return self.answer(json.dumps(HOT.changes(float(query.get('since', 0)))).encode(), 'application/json')
        if url.path == '/__hot/plan':
            return self.answer(json.dumps(HOT.plan(query.get('page', ''), query.get('files', '').split(','))).encode(), 'application/json')
        if url.path == '/play.html' and re.search(r'(^|&)fast(=1)?(&|$)', url.query):
            rest = [p for p in url.query.split('&') if p and p not in ('fast', 'fast=1') and not p.startswith('qset=')]
            qset = ','.join(filter(None, [FAST, query.get('qset')]))
            self.send_response(302)
            self.send_header('Location', '/play.html?' + '&'.join(rest + ['qset=' + qset]))
            self.send_header('Content-Length', '0')
            return self.end_headers()
        if url.path == '/play.html' and 'hudlab' in parse_qs(url.query, keep_blank_values=True):
            with open('play.html', encoding='utf-8') as f:
                page = re.sub(r'\s*<link rel="modulepreload"[^>]*>', '', f.read())
            return self.answer(page.replace('./js/start.js', './tools/hud-lab/stage.mjs').encode(), 'text/html; charset=utf-8')
        if url.path == '/play.html':
            with open('play.html', 'rb') as f:
                return self.answer(f.read().replace(b'</body>', SCRIPT + b'</body>'), 'text/html; charset=utf-8')
        if 'hot' in query and url.path.startswith('/js/'):
            source = HOT.source(url.path[4:], query['hot'])
            if source is None:
                return self.send_error(404)
            return self.answer(source.encode(), 'text/javascript')
        path = self.translate_path(self.path)
        if os.path.isfile(path):
            st = os.stat(path)
            self.etag = f'"{st.st_mtime_ns:x}-{st.st_size:x}"'
            if self.headers.get('If-None-Match') == self.etag:
                self.send_response(304)
                self.end_headers()
                return None
            del self.headers['If-Modified-Since']  # (to the second only: two edits within one would look the same)
        return super().do_GET()

    def answer(self, body, kind):
        self.send_response(200)
        self.send_header('Content-Type', kind)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def end_headers(self):
        etag = getattr(self, 'etag', None)
        self.etag = None
        if etag:
            self.send_header('ETag', etag)
        self.send_header('Cache-Control', 'no-cache' if etag else 'no-store')
        super().end_headers()

    def log_message(self, *args):
        pass


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 256
    daemon_threads = True

    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], (ConnectionError, TimeoutError)):  # (a page left while it was loading)
            super().handle_error(request, client_address)


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    print(f'http://127.0.0.1:{port}/', flush=True)
    Server(('127.0.0.1', port), Handler).serve_forever()
