"""Silent resumable HK PTCG illustration cropper (default: G-regulation)."""
import argparse
import io
import json
import re
import time
from pathlib import Path
from urllib.parse import urljoin

import requests
from bs4 import BeautifulSoup
from PIL import Image

BASE_URL = "https://asia.pokemon-card.com"
SEARCH_URL = f"{BASE_URL}/hk/card-search/list/"
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; PTCGArenaAssetTool/1.0)"}
ROOT = Path(__file__).resolve().parent.parent


def fetch(url, params=None, retries=3, timeout=15):
    for attempt in range(retries):
        try:
            r = requests.get(url, params=params, headers=HEADERS, timeout=timeout)
            if r.status_code == 200:
                return r
        except requests.RequestException:
            pass
        time.sleep(0.5 * (2 ** attempt))
    return None


def crop_and_save(img_bytes, out_path, target_w=420):
    with Image.open(io.BytesIO(img_bytes)) as im:
        im = im.convert("RGB")
        w, h = im.size
        box = (int(0.08 * w), int(0.11 * h), int(0.92 * w), int(0.52 * h))
        cropped = im.crop(box)
        cw, ch = cropped.size
        new_h = max(1, int(ch * (target_w / max(1, cw))))
        resized = cropped.resize((target_w, new_h), Image.Resampling.LANCZOS)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        resized.save(out_path, "WEBP", quality=82, method=6)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--era", default="G", help="Regulation mark (e.g. G, H)")
    ap.add_argument("--max-pages", type=int, default=40)
    args = ap.parse_args()
    era = args.era.upper().strip()

    art_dir = ROOT / "assets" / "arts" / era
    json_path = ROOT / "data" / f"cards_{era}.json"
    db = json.loads(json_path.read_text(encoding="utf-8")) if json_path.exists() else {}

    saved = skipped = failed = 0
    seen_ids = set()

    for page in range(1, args.max_pages + 1):
        resp = fetch(SEARCH_URL, params={"regulation_sidebar_form": era, "pageNo": page})
        if not resp:
            break
        soup = BeautifulSoup(resp.text, "html.parser")
        cards = soup.select("li.card a[href*='/card-search/detail/']")
        if not cards:
            break

        for a in cards:
            m = re.search(r"/detail/(\d+)", a.get("href", ""))
            if not m:
                continue
            cid = f"hk_{era.lower()}_{m.group(1)}"
            if cid in seen_ids:
                continue
            seen_ids.add(cid)
            img = a.select_one("img")
            img_src = urljoin(BASE_URL, img.get("src") or img.get("data-original") or "") if img else ""
            name = (img.get("alt") or "").strip() if img else cid
            out_file = art_dir / f"{cid}.webp"
            rel_art = f"assets/arts/{era}/{cid}.webp"

            entry = db.get(cid, {"id": cid, "n": name, "cat": "pokemon", "era": era, "st": 0, "type": "colorless", "hp": 0, "atks": []})
            entry.setdefault("tags", [])
            entry["artUrl"] = rel_art
            db[cid] = entry

            if out_file.exists():
                skipped += 1
                continue
            if not img_src:
                failed += 1
                continue
            time.sleep(0.25)
            ir = fetch(img_src)
            if not ir:
                failed += 1
                continue
            try:
                crop_and_save(ir.content, out_file)
                saved += 1
            except Exception:
                failed += 1

    json_path.parent.mkdir(parents=True, exist_ok=True)
    json_path.write_text(json.dumps(db, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[DONE] Era={era} | Saved={saved} | Skipped={skipped} | Failed={failed}")


if __name__ == "__main__":
    main()
