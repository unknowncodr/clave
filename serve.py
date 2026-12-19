"""Runs the website locally:  python serve.py   then open http://127.0.0.1:8790
Tells the browser to always check for newer files, so an edit never mixes with an old stylesheet."""
import functools, http.server, pathlib

class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def send_error(self, code, message=None, explain=None):
        # like GitHub Pages: a missing address gets site/404.html
        page = pathlib.Path(self.directory) / "404.html"
        if code != 404 or not page.exists():
            return super().send_error(code, message, explain)
        body = page.read_bytes()
        self.send_response(404)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

if __name__ == "__main__":
    site = pathlib.Path(__file__).parent / "site"
    http.server.ThreadingHTTPServer(("127.0.0.1", 8790), functools.partial(Handler, directory=str(site))).serve_forever()
