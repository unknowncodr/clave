"""Runs the website locally:  python serve.py   then open http://127.0.0.1:8790
Tells the browser to always check for newer files, so an edit never mixes with an old stylesheet."""
import functools, http.server, pathlib

class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

if __name__ == "__main__":
    site = pathlib.Path(__file__).parent / "site"
    http.server.ThreadingHTTPServer(("127.0.0.1", 8790), functools.partial(Handler, directory=str(site))).serve_forever()
