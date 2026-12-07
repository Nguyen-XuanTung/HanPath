#!/usr/bin/env python3
"""
Snapshot exact before/after quantitative educational quality metrics across HanPath Wave 1..3 datasets.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from validate_content_quality_gate import DATA_DIR, run_fixture_or_dir  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "docs" / "audit-before-after.json"


def main() -> None:
    phase = sys.argv[1] if len(sys.argv) > 1 else "before"
    errors, summary = run_fixture_or_dir(DATA_DIR)
    doc = {}
    if OUT_PATH.exists():
        doc = json.loads(OUT_PATH.read_text(encoding="utf-8"))
    doc[phase] = {
        "violationCount": len(errors),
        "sampleViolations": errors[:25],
        "datasets": summary,
    }
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(doc, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[audit] Saved '{phase}' snapshot -> {OUT_PATH} ({len(errors)} violations found)")


if __name__ == "__main__":
    main()
