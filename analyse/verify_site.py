import http.server
import os
import re
import socketserver
import threading
import urllib.request

ANALYSE_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(ANALYSE_DIR)


def main():
    html_files = sorted(f for f in os.listdir(ROOT) if f.endswith(".html"))
    ids_by_file = {}
    for fn in html_files:
        content = open(os.path.join(ROOT, fn), encoding="utf-8").read()
        ids_by_file[fn] = set(re.findall(r'id="([^"]+)"', content))

    broken = []
    asset_count = 0
    for fn in html_files:
        content = open(os.path.join(ROOT, fn), encoding="utf-8").read()
        for attr, val in re.findall(r'(href|src)="([^"]*)"', content):
            if not val or val.startswith(("http://", "https://", "mailto:", "tel:", "#", "javascript:")):
                continue
            path_part, _, frag = val.partition("#")
            target = os.path.join(ROOT, path_part.replace("/", os.sep))
            if not os.path.exists(target):
                broken.append((fn, attr, val, "missing file"))
            else:
                asset_count += 1
                if frag and path_part in ids_by_file and frag not in ids_by_file[path_part]:
                    broken.append((fn, attr, val, "missing anchor #" + frag))

    # Also check CSS url(...) references
    css_path = os.path.join(ROOT, "css", "style.css")
    css_text = open(css_path, encoding="utf-8").read()
    for url_ref in re.findall(r'url\("([^"]+)"\)', css_text):
        target = os.path.normpath(os.path.join(os.path.dirname(css_path), url_ref))
        if not os.path.exists(target):
            broken.append(("css/style.css", "url", url_ref, "missing file"))
        else:
            asset_count += 1

    print(f"HTML files checked: {len(html_files)}")
    print(f"Local references checked: {asset_count}")
    print(f"Broken references ({len(broken)}): {broken}")

    class Handler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=ROOT, **kwargs)

        def log_message(self, *args):
            pass

    with socketserver.TCPServer(("127.0.0.1", 0), Handler) as httpd:
        port = httpd.server_address[1]
        t = threading.Thread(target=httpd.serve_forever, daemon=True)
        t.start()
        statuses = {}
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        for fn in html_files + ["css/style.css", "js/main.js"]:
            with opener.open(f"http://127.0.0.1:{port}/{fn}") as r:
                statuses[fn] = r.status
        httpd.shutdown()
    print("HTTP statuses:", statuses)


if __name__ == "__main__":
    main()
