#!/usr/bin/env python3
"""
Download SIL OFL 1.1 licensed TTF fonts into public/fonts/ for offline web UI
and pdf-lib A4 duplex workbook generation (Vietnamese, Pinyin diacritics, Simplified Hanzi).
"""

from __future__ import annotations

from pathlib import Path
import requests

ROOT = Path(__file__).resolve().parent.parent
FONTS_DIR = ROOT / "public" / "fonts"

FONTS = [
    (
        "NotoSans-Regular.ttf",
        [
            "https://github.com/notofonts/latin-greek-cyrillic/raw/main/fonts/NotoSans/hinted/ttf/NotoSans-Regular.ttf",
            "https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/notosans/NotoSans%5Bwdth%2Cwght%5D.ttf",
        ],
    ),
    (
        "NotoSans-Bold.ttf",
        [
            "https://github.com/notofonts/latin-greek-cyrillic/raw/main/fonts/NotoSans/hinted/ttf/NotoSans-Bold.ttf",
        ],
    ),
    (
        "LXGWWenKai-Regular.ttf",
        [
            "https://github.com/lxgw/LxgwWenKai/releases/download/v1.511/LXGWWenKai-Regular.ttf",
            "https://github.com/lxgw/LxgwWenKai/releases/download/v1.330/LXGWWenKai-Regular.ttf",
        ],
    ),
    (
        "JetBrainsMono-Regular.ttf",
        [
            "https://github.com/JetBrains/JetBrainsMono/raw/master/fonts/ttf/JetBrainsMono-Regular.ttf",
        ],
    ),
]


def main() -> None:
    FONTS_DIR.mkdir(parents=True, exist_ok=True)
    headers = {"User-Agent": "HanPath-Font-Fetcher/1.0"}
    for fname, urls in FONTS:
        dest = FONTS_DIR / fname
        if dest.exists() and dest.stat().st_size > 10_000:
            print(f"[cached] {fname} ({dest.stat().st_size:,} bytes)")
            continue
        ok = False
        for url in urls:
            try:
                print(f"[downloading] {fname} <- {url}")
                with requests.get(url, headers=headers, stream=True, timeout=60, allow_redirects=True) as r:
                    if r.status_code == 200:
                        tmp = dest.with_suffix(".part")
                        with tmp.open("wb") as f:
                            for chunk in r.iter_content(chunk_size=1024 * 256):
                                if chunk:
                                    f.write(chunk)
                        if tmp.stat().st_size > 10_000:
                            tmp.replace(dest)
                            print(f"  saved {fname} ({dest.stat().st_size:,} bytes)")
                            ok = True
                            break
                        tmp.unlink(missing_ok=True)
                    else:
                        print(f"  HTTP {r.status_code}")
            except Exception as exc:
                print(f"  error: {exc}")
        if not ok:
            print(f"[WARN] Could not download {fname}")


if __name__ == "__main__":
    main()
