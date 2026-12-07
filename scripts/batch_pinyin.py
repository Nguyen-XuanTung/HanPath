#!/usr/bin/env python3
"""
Batch contextual pinyin converter invoked via UTF-8 files by workflow scripts.
Usage:
    python scripts/batch_pinyin.py --in input_strings.json --out output_map.json
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from pinyin_context import to_contextual_pinyin


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--in", dest="in_path", required=True, help="UTF-8 JSON array of Chinese strings")
    parser.add_argument("--out", dest="out_path", required=True, help="UTF-8 JSON object mapping string -> pinyin")
    args = parser.parse_args()

    strings = json.loads(Path(args.in_path).read_text(encoding="utf-8"))
    if not isinstance(strings, list):
        raise ValueError("Input JSON must be a list of strings")

    result: dict[str, str] = {}
    for item in strings:
        if isinstance(item, str) and item not in result:
            result[item] = to_contextual_pinyin(item)

    Path(args.out_path).write_text(json.dumps(result, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main()
