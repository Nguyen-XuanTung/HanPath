#!/usr/bin/env python3
"""
Prepare compact, static SIL OFL 1.1 fonts in public/fonts/ for offline web UI
and pdf-lib A4 duplex PDF generation (Vietnamese, Pinyin diacritics, Simplified/Traditional Hanzi).
Moves raw 19MB+ source fonts to .cache/raw-sources/fonts/.
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
CACHE_FONTS = ROOT / ".cache" / "raw-sources" / "fonts"
PUBLIC_FONTS = ROOT / "public" / "fonts"
CACHE_DIR = ROOT / ".cache" / "raw-sources"


def collect_hanpath_codepoints() -> set[int]:
    cps: set[int] = set()
    # Basic Latin, Latin-1 Supplement, Latin Extended-A/B, Vietnamese Latin Extended Additional, General Punctuation
    for start, end in [
        (0x0020, 0x024F),
        (0x1E00, 0x1EFF),
        (0x2000, 0x206F),
        (0x3000, 0x303F),
        (0xFF00, 0xFFEF),
        (0x2FF0, 0x2FFF),
    ]:
        cps.update(range(start, end + 1))

    # All chars from HSK 3.0 all 11,000 entries
    hsk_json = CACHE_DIR / "hsk-3.0-all.json"
    if hsk_json.exists():
        for row in json.loads(hsk_json.read_text(encoding="utf-8")):
            for ch in row.get("hanzi", ""):
                cps.add(ord(ch))

    # All chars from official PDF parsed lists
    parsed_json = CACHE_DIR / "official_hsk30_parsed.json"
    if parsed_json.exists():
        for ch in parsed_json.read_text(encoding="utf-8"):
            if ord(ch) > 127:
                cps.add(ord(ch))

    # Traditional & Simplified chars from complete-hsk.min.json
    chsk = CACHE_DIR / "complete-hsk.min.json"
    if chsk.exists():
        for row in json.loads(chsk.read_text(encoding="utf-8")):
            for ch in row.get("simplified", ""):
                cps.add(ord(ch))
            for f in row.get("forms", []):
                for ch in f.get("traditional", ""):
                    cps.add(ord(ch))

    # Top common chars from CVDICT.u8
    cvdict = CACHE_DIR / "CVDICT.u8"
    if cvdict.exists():
        for line in cvdict.read_text(encoding="utf-8", errors="ignore").splitlines():
            if not line or line.startswith("#"):
                continue
            head = line.split("[", 1)[0]
            for ch in head:
                if 0x4E00 <= ord(ch) <= 0x9FFF:
                    cps.add(ord(ch))

    # Box drawing / Tianzige helper chars
    cps.update([0x25A1, 0x25A0, 0x2713, 0x2717, 0x2022, 0x2192, 0x2190])
    return cps


def subset_font(src_font: TTFont, dest_path: Path, unicodes: set[int]) -> None:
    options = subset.Options()
    options.layout_features = ["*"]
    options.name_IDs = ["*"]
    options.notdef_outline = True
    sub = subset.Subsetter(options=options)
    sub.populate(unicodes=unicodes)
    sub.subset(src_font)
    src_font.save(dest_path)
    print(f"[font] wrote {dest_path.name} ({dest_path.stat().st_size:,} bytes)")


def main() -> None:
    CACHE_FONTS.mkdir(parents=True, exist_ok=True)
    PUBLIC_FONTS.mkdir(parents=True, exist_ok=True)

    # Move raw NotoSans-Regular.ttf and LXGWWenKai-Regular.ttf to .cache/raw-sources/fonts/
    for raw_name in ["NotoSans-Regular.ttf", "LXGWWenKai-Regular.ttf"]:
        pub = PUBLIC_FONTS / raw_name
        cached = CACHE_FONTS / raw_name
        if pub.exists() and not cached.exists():
            shutil.move(str(pub), str(cached))
        elif pub.exists():
            pub.unlink()

    noto_src = CACHE_FONTS / "NotoSans-Regular.ttf"
    if noto_src.exists():
        latin_cps: set[int] = set()
        for start, end in [(0x0020, 0x024F), (0x1E00, 0x1EFF), (0x2000, 0x206F), (0x2190, 0x21FF)]:
            latin_cps.update(range(start, end + 1))

        # Instantiate static Regular (wght=400, wdth=100)
        f_reg = instancer.instantiateVariableFont(TTFont(noto_src), {"wght": 400, "wdth": 100})
        subset_font(f_reg, PUBLIC_FONTS / "NotoSans-Static-Regular.ttf", latin_cps)

        # Instantiate static Bold (wght=700, wdth=100)
        f_bold = instancer.instantiateVariableFont(TTFont(noto_src), {"wght": 700, "wdth": 100})
        subset_font(f_bold, PUBLIC_FONTS / "NotoSans-Static-Bold.ttf", latin_cps)

    wenkai_src = CACHE_FONTS / "LXGWWenKai-Regular.ttf"
    if wenkai_src.exists():
        all_cps = collect_hanpath_codepoints()
        print(f"[font] subsetting LXGWWenKai-Regular with {len(all_cps)} codepoints...")
        subset_font(TTFont(wenkai_src), PUBLIC_FONTS / "LXGWWenKai-HSK.ttf", all_cps)


if __name__ == "__main__":
    main()
