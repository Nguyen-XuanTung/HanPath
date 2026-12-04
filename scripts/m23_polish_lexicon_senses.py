#!/usr/bin/env python3
"""
M23 Polish: Replace CVDICT surname-only meanings ("họ [Bai2]", "họ [Men2]", etc.)
in public/data/vocab/*.json and public/data/hanzi/hsk-all.json with primary lowercase
meanings from .cache/raw-sources/CVDICT.u8 (filtering out capitalized surname entries).
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "public" / "data"
CVDICT = ROOT / ".cache" / "raw-sources" / "CVDICT.u8"

LINE_RE = re.compile(r"^(\S+)\s+(\S+)\s+\[([^\]]+)\]\s+/(.+)/\s*$")


def clean_sense(raw_slash: str) -> str:
    parts = [p.strip() for p in raw_slash.split("/") if p.strip()]
    kept: list[str] = []
    for p in parts:
        # Bỏ dòng thuần túy họ người hoặc ký hiệu biến thể cổ quá dài
        if p.startswith("họ [") or p.startswith("xem ["):
            continue
        p = re.sub(r"LT:[^;；\s]+", "", p)
        p = re.sub(r"\[[^\]]+\]", "", p)
        p = p.replace("\u2014", ", ").replace("\u2013", "-").strip(" ;,")
        if p and p not in kept:
            kept.append(p)
        if len(kept) >= 3:
            break
    return "; ".join(kept)


def load_cvdict_non_surname() -> tuple[dict[tuple[str, str], str], dict[str, str]]:
    by_simp_py: dict[tuple[str, str], str] = {}
    by_simp: dict[str, str] = {}

    for line in CVDICT.read_text(encoding="utf-8", errors="ignore").splitlines():
        if line.startswith("#") or not line.strip():
            continue
        m = LINE_RE.match(line)
        if not m:
            continue
        _trad, simp, py_num, gloss = m.groups()
        # Bỏ qua mục tên riêng / họ (pinyin viết hoa chữ cái đầu) nếu có nghĩa thường
        is_proper = py_num[:1].isupper()
        cleaned = clean_sense(gloss)
        if not cleaned:
            continue
        key_exact = (simp, py_num.lower().replace("u:", "v"))
        if not is_proper:
            if key_exact not in by_simp_py:
                by_simp_py[key_exact] = cleaned
            if simp not in by_simp:
                by_simp[simp] = cleaned

    return by_simp_py, by_simp


def main() -> None:
    by_simp_py, by_simp = load_cvdict_non_surname()

    # 1. Cập nhật vocab/hsk-all.json và shards hsk1..6.json
    vocab_path = DATA / "vocab" / "hsk-all.json"
    vocab: list[dict[str, Any]] = json.loads(vocab_path.read_text(encoding="utf-8"))
    v_fixed = 0

    override_core = {
        "门": "cửa; cổng",
        "把": "nắm; cầm; dùng trong câu chữ 把 đưa tân ngữ lên trước động từ",
        "白": "màu trắng; rõ ràng; vô ích",
        "百": "một trăm; nhiều",
        "高": "cao; cao lớn",
        "万": "mười nghìn (1 vạn)",
        "方": "phương hướng; hình vuông; phương pháp",
        "花": "hoa; tiêu (tiền, thời gian)",
        "黄": "màu vàng",
        "张": "mở ra; lượng từ cho vật phẳng (tờ, tấm, vé, bàn)",
        "李": "quả mận; hành lý (trong 行李)",
        "陈": "trình bày; cũ",
        "林": "rừng cây",
        "周": "chu vi; tuần; vòng",
        "赵": "họ Triệu",
        "钱": "tiền bạc",
        "孙": "cháu (nội, ngoại)",
        "马": "con ngựa",
        "牛": "con bò",
        "羊": "con dê, con cừu",
        "毛": "lông; hào (đơn vị tiền tệ)",
        "汤": "canh, súp",
        "米": "gạo; mét",
        "金": "vàng; kim loại",
        "石": "đá",
        "田": "ruộng đồng",
        "叶": "lá cây",
        "程": "quá trình; hành trình",
        "谢": "cảm ơn; héo tàn",
        "戴": "đội (mũ), đeo (kính, đồng hồ)",
        "夏": "mùa hè",
        "秋": "mùa thu",
    }

    for v in vocab:
        cur = v["viMeaning"]
        w = v["simplified"]
        py_num = v["pinyinNumbered"].lower().replace(" ", "")
        needs_fix = cur.startswith("họ [") or "đỡ em bé" in cur or cur.startswith("cầm; nắm; đỡ em bé")
        if w in override_core and v["hskLevel"] <= 3:
            new_m = override_core[w]
        elif needs_fix:
            new_m = by_simp_py.get((w, py_num)) or by_simp.get(w) or ""
        else:
            new_m = ""

        if new_m and new_m != cur:
            v["viMeaning"] = new_m
            if v.get("senses"):
                v["senses"][0]["viMeaning"] = new_m
            v_fixed += 1

    vocab_path.write_text(json.dumps(vocab, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for lv in range(1, 7):
        shard = [v for v in vocab if v["hskLevel"] == lv]
        (DATA / "vocab" / f"hsk{lv}.json").write_text(
            json.dumps(shard, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
        )

    # 2. Cập nhật hanzi/hsk-all.json
    hanzi_path = DATA / "hanzi" / "hsk-all.json"
    hanzi: list[dict[str, Any]] = json.loads(hanzi_path.read_text(encoding="utf-8"))
    h_fixed = 0
    for h in hanzi:
        ch = h["char"]
        cur = h["viMeaning"]
        if ch in override_core:
            h["viMeaning"] = override_core[ch]
            h_fixed += 1
        elif cur.startswith("họ ["):
            repl = by_simp.get(ch)
            if repl:
                h["viMeaning"] = repl
                h_fixed += 1

    hanzi_path.write_text(json.dumps(hanzi, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"[m23] Polished {v_fixed} vocab entries and {h_fixed} hanzi entries (replaced surname-only glosses).")


if __name__ == "__main__":
    main()
