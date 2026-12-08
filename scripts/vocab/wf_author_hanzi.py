"""
VC06 Workflow: Resumable Author + Patch-Only Independent Reviewer for all 1,940 HSK 1-6 Hanzi.
Reuses validated pilot Hanzi from .cache/vc_batches/pilot/pilot_hanzi.json,
processes remaining characters in batches of 25 across parallel waves of 16,
and stores atomic results under .cache/vc_batches/hanzi/batch_XXX.json.
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any

ROOT = Path(WORKSPACES[0]) if WORKSPACES else Path.cwd()
sys.path.insert(0, str(ROOT / "scripts" / "vocab"))

from vc_workflow_lib import (  # noqa: E402
    HANZI_ARRAY_SCHEMA,
    HANZI_REVIEW_PATCH_SCHEMA,
    RULES,
    atomic_write,
    normalize_hanzi,
    safe_agent,
)

SEED_PATH = ROOT / ".cache" / "vc_batches" / "hanzi_seeds.json"
PILOT_PATH = ROOT / ".cache" / "vc_batches" / "pilot" / "pilot_hanzi.json"
OUT_DIR = ROOT / ".cache" / "vc_batches" / "hanzi"
OUT_DIR.mkdir(parents=True, exist_ok=True)
VAL_SCRIPT = str(ROOT / "scripts" / "validate_vocab_curriculum.py")
PYTHON_EXE = r"C:\Python314\python.exe" if Path(r"C:\Python314\python.exe").exists() else (shutil.which("python") or sys.executable)


def run_gate(fp: Path) -> tuple[bool, str]:
    res = subprocess.run([PYTHON_EXE, VAL_SCRIPT, "--hanzi-file", str(fp)], capture_output=True, text=True)
    return res.returncode == 0, (res.stdout + "\n" + res.stderr).strip()


def collect_done_chars() -> tuple[set[str], int]:
    done: set[str] = set()
    max_num = 0
    if PILOT_PATH.exists():
        for h in json.loads(PILOT_PATH.read_text(encoding="utf-8")):
            if h.get("char"):
                done.add(h["char"])
    for fp in OUT_DIR.glob("batch_*.json"):
        m = re.search(r"batch_(\d+)\.json$", fp.name)
        if m:
            max_num = max(max_num, int(m.group(1)))
        try:
            for h in json.loads(fp.read_text(encoding="utf-8")):
                if h.get("char"):
                    done.add(h["char"])
        except Exception:
            pass
    return done, max_num


async def process_batch(batch_num: int, seeds_chunk: list[dict[str, Any]], seed_by_ch: dict[str, dict[str, Any]]) -> int:
    out_p = OUT_DIR / f"batch_{batch_num:03d}.json"
    tmp_p = OUT_DIR / f"_tmp_{batch_num:03d}.json"
    min_lv = min(s["recognitionLevel"] for s in seeds_chunk)
    prompt = f"""Biên soạn phân tích cấu tạo, giải thích thành phần và mẹo ghi nhớ cho {len(seeds_chunk)} chữ Hán HSK (Batch #{batch_num}):
{json.dumps(seeds_chunk, ensure_ascii=False)}

Yêu cầu:
- Giữ chính xác `char, traditional, recognitionLevel, writingLevel, pinyin, strokeCount, decomposition, etymologyType, semanticComponent, phoneticComponent, vocabIds, radical, radicalMeaningVi, structureType`.
- `viMeaning`: nghĩa tiếng Việt cốt lõi, sạch, không thừa ký hiệu từ điển thô.
- `components`: phân tách thành phần thực tế với `role` (`radical`, `semantic`, `phonetic`, `structural`), `meaningVi`, `pinyin`.
- `confusableDetails`: dựa trên `candidateConfusables` (nếu hữu ích) để chọn 1-3 chữ ĐƠN (1 ký tự) dễ nhầm kèm giải thích khác biệt nét/bộ thủ; nếu không có để `[]`.
{RULES}"""
    draft = await safe_agent(agent, prompt, schema=HANZI_ARRAY_SCHEMA, role=f"Hanzi Author #{batch_num} (HSK {min_lv}+)", model="flash", log_fn=log)
    norm_draft = [normalize_hanzi(x, seed_by_ch[x["char"]]) if x.get("char") in seed_by_ch else x for x in draft]
    atomic_write(tmp_p, norm_draft)
    ok, msg = run_gate(tmp_p)
    err_hint = "" if ok else f"\nLỖI VALIDATOR PYTHON (BẮT BUỘC SỬA HẾT):\n{msg[-2000:]}"

    patch = await safe_agent(
        agent,
        f"""Bạn là Independent Hanzi & Etymology Reviewer. Kiểm định {len(norm_draft)} chữ Hán Batch #{batch_num}:
1. Không tự bịa từ nguyên cổ; tách biệt rõ cấu tạo thực tế vs mẹo liên tưởng; không gọi mọi thành phần là bộ thủ.
2. Không dùng mẫu sáo rỗng "Nhóm âm X: ghép với bộ Y"; không em/en dash, emoji, `"human_reviewed"`.
3. Chữ nào đạt 100%, đưa vào `approvedChars`. CHỈ trả bản đầy đủ đã sửa vào `fixedEntries` cho các chữ cần sửa.
{err_hint}
Dữ liệu: {json.dumps(norm_draft, ensure_ascii=False)}
{RULES}""",
        schema=HANZI_REVIEW_PATCH_SCHEMA,
        role=f"Hanzi Reviewer #{batch_num}",
        model="flash",
        log_fn=log,
    )
    by_ch = {x["char"]: x for x in norm_draft if isinstance(x, dict) and x.get("char")}
    for fx in patch.get("fixedEntries", []):
        if isinstance(fx, dict) and fx.get("char"):
            by_ch[fx["char"]] = normalize_hanzi(fx, seed_by_ch[fx["char"]]) if fx["char"] in seed_by_ch else fx
    final_items = [by_ch[s["char"]] for s in seeds_chunk if s["char"] in by_ch] or norm_draft

    atomic_write(tmp_p, final_items)
    ok2, msg2 = run_gate(tmp_p)
    if not ok2:
        repaired = await safe_agent(
            agent,
            f"""Sửa dứt điểm các lỗi validator Python sau đây (trả lại đủ {len(final_items)} chữ sạch 100%):
{msg2[-2000:]}
Dữ liệu: {json.dumps(final_items, ensure_ascii=False)}
{RULES}""",
            schema=HANZI_ARRAY_SCHEMA,
            role=f"Hanzi Repair #{batch_num}",
            model="flash",
            log_fn=log,
        )
        final_items = [normalize_hanzi(x, seed_by_ch[x["char"]]) if x.get("char") in seed_by_ch else x for x in repaired]
        atomic_write(tmp_p, final_items)
        ok3, msg3 = run_gate(tmp_p)
        if not ok3:
            tmp_p.unlink(missing_ok=True)
            raise RuntimeError(f"Hanzi batch {batch_num} failed after repair:\n{msg3}")
    tmp_p.unlink(missing_ok=True)
    atomic_write(out_p, final_items)
    return len(final_items)


all_seeds: list[dict[str, Any]] = json.loads(SEED_PATH.read_text(encoding="utf-8"))
seed_by_ch = {s["char"]: s for s in all_seeds}
done_chars, last_num = collect_done_chars()
remaining = [s for s in all_seeds if s["char"] not in done_chars]
remaining.sort(key=lambda s: (s["recognitionLevel"], s["char"]))

batches: list[tuple[int, list[dict[str, Any]]]] = []
seq = last_num
for i in range(0, len(remaining), 25):
    seq += 1
    batches.append((seq, remaining[i : i + 25]))

phase(f"VC06 Hanzi Breakdown: {len(done_chars)} done, authoring {len(remaining)} remaining ({len(batches)} batches)")
total_written = 0
for w in range(0, len(batches), 16):
    wave = batches[w : w + 16]
    log(f"Hanzi Wave {w // 16 + 1}: {len(wave)} parallel batches")
    counts = await parallel(wave, lambda b: process_batch(b[0], b[1], seed_by_ch))
    total_written += sum(counts)

log(f"VC06 WORKFLOW COMPLETE: wrote {total_written} Hanzi entries.")
