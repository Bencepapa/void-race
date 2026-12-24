# Local web server for the game:  python serve.py [port]
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

class Handler(SimpleHTTPRequestHandler):
    # Windows' registry sometimes maps .js to text/plain, which breaks modules
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.webp': 'image/webp'}

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

port = int(sys.argv[1]) if len(sys.argv) > 1 else 5173
print(f'Serving on http://localhost:{port}')
ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
