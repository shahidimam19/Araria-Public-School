import json
import os
import re
import ssl
import urllib.parse
import urllib.request

OUT_DIR = os.path.dirname(os.path.abspath(__file__))
ASSETS_DIR = os.path.join(OUT_DIR, "assets")
os.makedirs(ASSETS_DIR, exist_ok=True)

CTX = ssl.create_default_context()
CTX.check_hostname = False
CTX.verify_mode = ssl.CERT_NONE

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
}


def fetch(url):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=25, context=CTX) as resp:
        return resp.read(), resp.headers.get("Content-Type", "")


def parse_jsonp(raw_text):
    m = re.match(r"^\s*[^(]+\((.*)\)\s*;?\s*$", raw_text, re.DOTALL)
    inner = m.group(1) if m else raw_text
    val = json.loads(inner)
    if isinstance(val, str):
        val = json.loads(val)
    return val


def download_file(url, subdir):
    try:
        data, _ = fetch(url)
        parsed = urllib.parse.urlparse(url)
        fname = os.path.basename(urllib.parse.unquote(parsed.path)) or "file"
        fname = re.sub(r"[^a-zA-Z0-9._\-]", "_", fname)
        target_dir = os.path.join(ASSETS_DIR, subdir)
        os.makedirs(target_dir, exist_ok=True)
        path = os.path.join(target_dir, fname)
        with open(path, "wb") as f:
            f.write(data)
        return os.path.join("assets", subdir, fname).replace("\\", "/")
    except Exception as e:
        return {"error": str(e), "url": url}


def main():
    results = {}

    endpoints = {
        "marquee": "https://www.parentsalarm.com/Service/WebMarqueejsonp?id=1712&callback=cb",
        "notices": "https://www.parentsalarm.com/Service/NoticeBoardLst?instids=1712&callback=cb",
        "gallery": "https://www.parentsalarm.com/Service/WebGalleryjsonp?id=1712&callback=cb",
        "downloads": "https://www.parentsalarm.com/Service/WebDownloadjsonp?id=1712&callback=cb",
    }

    for name, url in endpoints.items():
        try:
            raw, _ = fetch(url)
            parsed = parse_jsonp(raw.decode("utf-8", errors="replace"))
            results[name] = parsed
            print(f"{name}: {len(parsed) if isinstance(parsed, list) else type(parsed).__name__} items")
        except Exception as e:
            results[name] = {"error": str(e)}
            print(f"{name}: ERROR {e}")

    # Download gallery images
    gallery_files = []
    if isinstance(results.get("gallery"), list):
        for idx, item in enumerate(results["gallery"]):
            path_url = item.get("AttachmentPath")
            if path_url:
                local = download_file(path_url, "gallery")
                gallery_files.append({"title": item.get("GalleryName"), "group": item.get("wbGal", {}).get("GalleryTitle"), "url": path_url, "local": local})
    results["gallery_downloaded"] = gallery_files

    # Download CSS and extra img assets from apsararia.com
    extra_urls = [
        ("https://www.apsararia.com/assets/css/style.css", "css"),
        ("https://www.apsararia.com/assets/img/favicon.png", "img"),
        ("https://www.apsararia.com/assets/img/about_us.png", "img"),
        ("https://www.apsararia.com/assets/img/about-img.png", "img"),
        ("https://www.apsararia.com/assets/img/Faci-09-library.png", "img"),
        ("https://www.apsararia.com/assets/img/Faci-03-transport.png", "img"),
    ]
    extra_downloaded = {}
    for u, sub in extra_urls:
        extra_downloaded[u] = download_file(u, sub)

    # Check style.css for background images
    css_path = os.path.join(ASSETS_DIR, "css", "style.css")
    if os.path.exists(css_path):
        css_text = open(css_path, encoding="utf-8", errors="replace").read()
        bg_imgs = re.findall(r"url\(([^)]+)\)", css_text)
        for bg in bg_imgs:
            bg_clean = bg.strip("'\" ")
            if not bg_clean or bg_clean.startswith("data:"):
                continue
            abs_bg = urllib.parse.urljoin("https://www.apsararia.com/assets/css/style.css", bg_clean)
            if abs_bg.endswith((".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg")):
                extra_downloaded[abs_bg] = download_file(abs_bg, "img")

    # Download mandatory disclosure PDFs referenced inside Mandatory-Public-Disclosure1.pdf
    pdf_names = [
        "Affiliation Certificate.pdf",
        "Trust Deed.pdf",
        "NOC.pdf",
        "RTE.pdf",
        "BuildingCertificate.pdf",
        "Fire Certificate.pdf",
        "Copy Self Certificate.pdf",
        "Water Certificate.pdf",
        "Fee Structure.pdf",
        "Academic Calender.pdf",
        "SchoolManagingCommittee.pdf",
        "PARENT TEACHER ASSOCIATION.pdf",
        "RESULT.pdf",
    ]
    pdf_results = {}
    for pname in pdf_names:
        u = "https://www.apsararia.com/" + urllib.parse.quote(pname)
        pdf_results[pname] = download_file(u, "docs")

    results["extra_downloaded"] = extra_downloaded
    results["disclosure_pdfs"] = pdf_results

    with open(os.path.join(OUT_DIR, "dynamic_data.json"), "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2, ensure_ascii=False)
    print("Saved dynamic_data.json")


if __name__ == "__main__":
    main()
