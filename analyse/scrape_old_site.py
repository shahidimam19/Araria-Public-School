import json
import os
import re
import ssl
import urllib.parse
import urllib.request
from html.parser import HTMLParser

BASE_URL = "https://www.apsararia.com/"
START_URL = "https://www.apsararia.com/index.html"
OUT_DIR = os.path.dirname(os.path.abspath(__file__))
RAW_HTML_DIR = os.path.join(OUT_DIR, "raw_html")
ASSETS_DIR = os.path.join(OUT_DIR, "assets")

os.makedirs(RAW_HTML_DIR, exist_ok=True)
os.makedirs(ASSETS_DIR, exist_ok=True)

CTX = ssl.create_default_context()
CTX.check_hostname = False
CTX.verify_mode = ssl.CERT_NONE

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
}


class LinkAndTextParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self.images = []
        self.title = ""
        self._in_title = False
        self._skip_depth = 0
        self.text_chunks = []

    def handle_starttag(self, tag, attrs):
        attrs_dict = dict(attrs)
        tag = tag.lower()
        if tag in ("script", "style", "noscript"):
            self._skip_depth += 1
        elif tag == "title":
            self._in_title = True
        elif tag == "a" and "href" in attrs_dict:
            self.links.append({
                "href": attrs_dict["href"].strip(),
                "text": ""
            })
        elif tag == "img" and "src" in attrs_dict:
            self.images.append({
                "src": attrs_dict["src"].strip(),
                "alt": attrs_dict.get("alt", "").strip()
            })
        elif tag in ("br", "p", "div", "li", "tr", "h1", "h2", "h3", "h4", "h5", "h6"):
            self.text_chunks.append("\n")

    def handle_endtag(self, tag):
        tag = tag.lower()
        if tag in ("script", "style", "noscript") and self._skip_depth > 0:
            self._skip_depth -= 1
        elif tag == "title":
            self._in_title = False
        elif tag in ("p", "div", "li", "tr", "h1", "h2", "h3", "h4", "h5", "h6", "td", "th"):
            self.text_chunks.append(" ")

    def handle_data(self, data):
        if self._in_title:
            self.title += data
        if self._skip_depth == 0:
            cleaned = re.sub(r"\s+", " ", data)
            if cleaned.strip():
                self.text_chunks.append(cleaned)


def fetch_bytes(url):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=20, context=CTX) as resp:
        return resp.read(), resp.headers.get("Content-Type", ""), resp.geturl()


def safe_filename(rel_path):
    rel_path = rel_path.lstrip("/")
    if not rel_path or rel_path.endswith("/"):
        rel_path += "index.html"
    rel_path = rel_path.split("?")[0].split("#")[0]
    rel_path = re.sub(r"[^a-zA-Z0-9._/\-]", "_", rel_path)
    return rel_path


def is_same_site(url):
    parsed = urllib.parse.urlparse(url)
    return parsed.netloc.lower() in ("apsararia.com", "www.apsararia.com", "")


def main():
    visited_pages = set()
    queue = [START_URL]
    downloaded_assets = {}
    pages_data = {}
    errors = []

    while queue:
        url = queue.pop(0)
        norm_url = url.split("#")[0]
        if norm_url in visited_pages:
            continue
        visited_pages.add(norm_url)

        try:
            data, content_type, final_url = fetch_bytes(norm_url)
        except Exception as e:
            errors.append({"url": norm_url, "error": str(e)})
            continue

        parsed = urllib.parse.urlparse(final_url)
        rel = parsed.path.lstrip("/") or "index.html"

        if "text/html" not in content_type.lower() and not rel.lower().endswith((".html", ".htm", ".php", ".asp", ".aspx")):
            asset_rel = safe_filename(rel)
            asset_path = os.path.join(ASSETS_DIR, asset_rel)
            os.makedirs(os.path.dirname(asset_path), exist_ok=True)
            with open(asset_path, "wb") as f:
                f.write(data)
            downloaded_assets[norm_url] = asset_rel
            continue

        html = data.decode("utf-8", errors="replace")
        html_rel = safe_filename(rel)
        if not html_rel.lower().endswith((".html", ".htm")):
            html_rel += ".html"
        html_path = os.path.join(RAW_HTML_DIR, html_rel)
        os.makedirs(os.path.dirname(html_path), exist_ok=True)
        with open(html_path, "w", encoding="utf-8") as f:
            f.write(html)

        parser = LinkAndTextParser()
        parser.feed(html)

        raw_text = "".join(parser.text_chunks)
        lines = [line.strip() for line in raw_text.splitlines() if line.strip()]
        clean_text = "\n".join(lines)

        internal_links = []
        external_links = []
        for l in parser.links:
            href = l["href"]
            if not href or href.startswith(("javascript:", "mailto:", "tel:", "#")):
                continue
            abs_url = urllib.parse.urljoin(final_url, href)
            if is_same_site(abs_url):
                abs_clean = abs_url.split("#")[0]
                internal_links.append(abs_clean)
                if abs_clean not in visited_pages and abs_clean not in queue:
                    queue.append(abs_clean)
            else:
                external_links.append(abs_url)

        page_images = []
        for img in parser.images:
            src = img["src"]
            if not src or src.startswith("data:"):
                continue
            abs_img = urllib.parse.urljoin(final_url, src)
            page_images.append({"url": abs_img, "alt": img["alt"]})
            if is_same_site(abs_img) and abs_img not in downloaded_assets:
                try:
                    img_bytes, _, img_final = fetch_bytes(abs_img)
                    img_rel = safe_filename(urllib.parse.urlparse(img_final).path)
                    img_path = os.path.join(ASSETS_DIR, img_rel)
                    os.makedirs(os.path.dirname(img_path), exist_ok=True)
                    with open(img_path, "wb") as f:
                        f.write(img_bytes)
                    downloaded_assets[abs_img] = img_rel
                except Exception as e:
                    errors.append({"url": abs_img, "error": str(e)})

        pages_data[norm_url] = {
            "final_url": final_url,
            "html_file": html_rel,
            "title": parser.title.strip(),
            "text": clean_text,
            "internal_links": sorted(set(internal_links)),
            "external_links": sorted(set(external_links)),
            "images": page_images,
        }
        print(f"Fetched: {norm_url} -> {html_rel} ({len(lines)} lines, {len(page_images)} imgs)")

    summary = {
        "page_count": len(pages_data),
        "asset_count": len(downloaded_assets),
        "pages": pages_data,
        "downloaded_assets": downloaded_assets,
        "errors": errors,
    }
    with open(os.path.join(OUT_DIR, "site_data.json"), "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2, ensure_ascii=False)
    print(f"Done. Pages: {len(pages_data)}, Assets: {len(downloaded_assets)}, Errors: {len(errors)}")


if __name__ == "__main__":
    main()
