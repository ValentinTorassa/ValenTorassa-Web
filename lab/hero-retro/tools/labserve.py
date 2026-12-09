# The retro hero lab: serves the site's build (dist) as it is, with the lab's stylesheet and switcher
# added to every page, and the lab itself under /_lab/. Nothing is cached, and it only listens on
# 127.0.0.1.   python3 labserve.py <port> <dist> <lab dir>
import functools, http.server, os, sys

port, dist, lab = int(sys.argv[1]), os.path.abspath(sys.argv[2]), os.path.abspath(sys.argv[3])
INJECT = (b'<link rel="stylesheet" href="/_lab/hero-retro.css">'
          b'<script src="/_lab/switch.js"></script></head>')


class Lab(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp',
                      '.woff': 'font/woff', '.woff2': 'font/woff2', '.svg': 'image/svg+xml'}

    def translate_path(self, path):
        clean = path.split('?', 1)[0].split('#', 1)[0]
        if clean.startswith('/_lab/') or clean == '/_lab':
            rel = clean[len('/_lab'):].lstrip('/')
            return os.path.join(lab, rel)
        return super().translate_path(path)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, max-age=0')
        super().end_headers()

    def do_GET(self):
        target = self.translate_path(self.path)
        clean = self.path.split('?', 1)[0]
        if os.path.isdir(target) and clean.endswith('/'):
            target = os.path.join(target, 'index.html')
        elif not os.path.exists(target) and os.path.exists(target + '.html'):
            target += '.html'  # cleanUrls, as on Vercel
        if target.endswith('.html') and os.path.isfile(target) and not clean.startswith('/_lab'):
            body = open(target, 'rb').read().replace(b'</head>', INJECT, 1)
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        return super().do_GET()


http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(Lab, directory=dist)).serve_forever()
