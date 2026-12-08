"""
GA09 Resumable Workflow: Author & Independently Review all remaining Grammar Comparison Groups (cmp-001..cmp-131).
Skips groups already saved in pilot/ or comparisons/. Saves to .cache/grammar_batches/comparisons/batch_{k:03d}.json.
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
PYTHON_EXE = r"C:\Python314\python.exe" if Path(r"C:\Python314\python.exe").exists() else (shutil.which("python") or sys.executable)
CATALOG = json.loads((ROOT / "scripts" / "grammar" / "master_catalog.json").read_text(encoding="utf-8"))
OUT_DIR = ROOT / ".cache" / "grammar_batches" / "comparisons"
PILOT_DIR = ROOT / ".cache" / "grammar_batches" / "pilot"
OUT_DIR.mkdir(parents=True, exist_ok=True)
VAL_SCRIPT = str(ROOT / "scripts" / "validate_grammar_academy.py")

COMPARISONS_ARRAY_SCHEMA = {
    "type": "array",
    "items": {
        "type": "object",
        "required": [
            "id", "hskLevel", "functionalGroup", "isPriorityGroup", "items", "titleVi",
            "relatedGrammarIds", "similarityVi", "differencesVi", "usageConditionsVi",
            "wordOrderComparisonVi", "nuanceAndRegisterVi", "contrastPairs",
            "interchangeableCasesVi", "nonInterchangeableCasesVi", "exceptionsNoteVi",
            "drills", "provenance"
        ],
        "properties": {
            "id": {"type": "string"},
            "hskLevel": {"type": "integer"},
            "functionalGroup": {"type": "string"},
            "isPriorityGroup": {"type": "boolean"},
            "items": {"type": "array", "items": {"type": "string"}},
            "titleVi": {"type": "string"},
            "relatedGrammarIds": {"type": "array", "items": {"type": "string"}},
            "similarityVi": {"type": "string"},
            "differencesVi": {"type": "string"},
            "usageConditionsVi": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["item", "conditionVi"],
                    "properties": {"item": {"type": "string"}, "conditionVi": {"type": "string"}}
                }
            },
            "wordOrderComparisonVi": {"type": "string"},
            "nuanceAndRegisterVi": {"type": "string"},
            "contrastPairs": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["contextVi", "sentences", "noteVi"],
                    "properties": {
                        "contextVi": {"type": "string"},
                        "sentences": {
                            "type": "array",
                            "items": {
                                "type": "object",
                                "required": ["zh", "pinyin", "vi"],
                                "properties": {"zh": {"type": "string"}, "pinyin": {"type": "string"}, "vi": {"type": "string"}}
                            }
                        },
                        "noteVi": {"type": "string"}
                    }
                }
            },
            "interchangeableCasesVi": {"type": "string"},
            "nonInterchangeableCasesVi": {"type": "string"},
            "exceptionsNoteVi": {"type": "string"},
            "drills": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": [
                        "id", "promptVi", "sentenceWithBlank", "sentencePinyin", "sentenceVi",
                        "options", "optionsMeta", "correctIndex", "answer", "answerPinyin", "answerVi",
                        "fullSentenceZh", "fullSentencePinyin", "fullSentenceVi",
                        "ruleToRememberVi", "explanationVi", "similarExample"
                    ],
                    "properties": {
                        "id": {"type": "string"},
                        "promptVi": {"type": "string"},
                        "sentenceWithBlank": {"type": "string"},
                        "sentencePinyin": {"type": "string"},
                        "sentenceVi": {"type": "string"},
                        "options": {"type": "array", "items": {"type": "string"}},
                        "optionsMeta": {"type": "array", "items": {"type": "object"}},
                        "correctIndex": {"type": "integer"},
                        "answer": {"type": "string"},
                        "answerPinyin": {"type": "string"},
                        "answerVi": {"type": "string"},
                        "fullSentenceZh": {"type": "string"},
                        "fullSentencePinyin": {"type": "string"},
                        "fullSentenceVi": {"type": "string"},
                        "ruleToRememberVi": {"type": "string"},
                        "explanationVi": {"type": "string"},
                        "similarExample": {"type": "object"}
                    }
                }
            },
            "provenance": {"type": "object"}
        }
    }
}

REVIEW_PATCH_SCHEMA = {
    "type": "object",
    "required": ["approvedIds", "fixedEntries"],
    "properties": {
        "approvedIds": {"type": "array", "items": {"type": "string"}},
        "fixedEntries": COMPARISONS_ARRAY_SCHEMA,
    },
}

RULES_TEXT = """QUY TẮC BẮT BUỘC:
0. TUYỆT ĐỐI KHÔNG đọc file ngoài prompt, KHÔNG chạy shell command — biên soạn/kiểm định trực tiếp và gọi `finish` ngay lượt đầu.
1. Tiếng Việt có dấu tự nhiên. NGHIÊM CẤM em dash (—), en dash (–), emoji, "tiền tố", "CL:", "LT:", thanh số trong Pinyin, hoặc đặt quy tắc tuyệt đối thiếu căn cứ.
2. Đủ 9 phần so sánh (similarityVi, differencesVi, usageConditionsVi, wordOrderComparisonVi, nuanceAndRegisterVi, >= 3 contrastPairs, interchangeableCasesVi, nonInterchangeableCasesVi, exceptionsNoteVi) + 3-4 drills có `correctIndex` trải đều qua 0, 1, 2 (tuyệt đối không dồn 0).
3. `optionsMeta` phải có từng object `{"text": "...", "pinyin": "...", "vi": "...", "whyWrongVi": "..."}` khớp đúng thứ tự với `options`.
4. `provenance`: `{"sourceId": "hanpath-grammar-curated", "sourceVersion": "2026-12", "verificationStatus": "automated_checked", "notes": "Đối chiếu đa tác tử cho HanPath"}` (KHÔNG dùng `"human_reviewed"`).
"""


def atomic_write(path: Path, data: Any) -> None:
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(path)


done_ids: set[str] = set()
last_num = 0
for d in [PILOT_DIR, OUT_DIR]:
    if not d.exists():
        continue
    for fp in d.glob("*.json"):
        if fp.name.startswith("_") or ("comparison" not in fp.name and d == PILOT_DIR):
            continue
        m = re.search(r"batch_(\d+)\.json$", fp.name)
        if m and d == OUT_DIR:
            last_num = max(last_num, int(m.group(1)))
        try:
            obj = json.loads(fp.read_text(encoding="utf-8"))
            if isinstance(obj, list):
                for it in obj:
                    if isinstance(it, dict) and it.get("id"):
                        done_ids.add(it["id"])
        except Exception:
            pass

remaining = [c for c in CATALOG["comparisons"] if c["id"] not in done_ids]
batches = [(last_num + i // 4 + 1, remaining[i:i + 4]) for i in range(0, len(remaining), 4)]


async def process_cmp_batch(batch_num: int, entries: list[dict[str, Any]]) -> int:
    out_p = OUT_DIR / f"batch_{batch_num:03d}.json"
    tmp_p = OUT_DIR / f"_tmp_cmp_{batch_num:03d}.json"
    prompt = f"""Biên soạn {len(entries)} bài Phân biệt ngữ pháp (Comparison Groups) đầy đủ 9 phần + 3-4 bài tập phân biệt cho mỗi nhóm:
{json.dumps(entries, ensure_ascii=False, indent=2)}

{RULES_TEXT}"""
    is_priority = any(bool(e.get("isPriorityGroup")) for e in entries)
    draft = await agent(prompt, schema=COMPARISONS_ARRAY_SCHEMA, role=f"Comparison Author #{batch_num}", model="flash")
    tmp_p.write_text(json.dumps(draft, ensure_ascii=False), encoding="utf-8")
    chk = subprocess.run([PYTHON_EXE, VAL_SCRIPT, "--file", str(tmp_p)], capture_output=True, text=True)
    hint = f"\nCẢNH BÁO VALIDATOR:\n{(chk.stdout + chk.stderr)[-2000:]}" if chk.returncode != 0 else "\nValidator Python: PASSED."
    patch = await agent(
        f"""Kiểm định độc lập {len(draft)} bài phân biệt ngữ pháp (KHÔNG đọc file, gọi `finish` ngay):
1. Kiểm tra không ép phân biệt giả tạo ở chỗ có thể thay thế được.
2. Kiểm tra Pinyin đa âm chuẩn, correctIndex phân bổ đều giữa 0/1/2, optionsMeta khớp options.
3. Đưa `id` đạt chuẩn vào `approvedIds`, chỉ đưa bài cần sửa vào `fixedEntries`.
{hint}
Bản thảo:
{json.dumps(draft, ensure_ascii=False)}""",
        schema=REVIEW_PATCH_SCHEMA,
        role=f"Comparison Reviewer #{batch_num}",
        model="pro" if is_priority else "flash",
    )
    by_id = {x["id"]: x for x in draft if isinstance(x, dict) and x.get("id")}
    for fx in patch.get("fixedEntries", []):
        if isinstance(fx, dict) and fx.get("id"):
            by_id[fx["id"]] = fx
    ent_by_id = {e["id"]: e for e in entries}
    final_items = [by_id[e["id"]] for e in entries if e["id"] in by_id] or draft
    for cmp_g in final_items:
        cat = ent_by_id.get(cmp_g.get("id", ""))
        if cat:
            cmp_g["functionalGroup"] = cat["functionalGroup"]
            cmp_g["hskLevel"] = cat["hskLevel"]
            cmp_g["isPriorityGroup"] = cat["isPriorityGroup"]
        for dr in cmp_g.get("drills", []):
            opts = dr.get("options") or []
            om = dr.get("optionsMeta") or []
            if opts and len(om) == len(opts):
                for oi, txt in enumerate(opts):
                    if isinstance(om[oi], dict) and not om[oi].get("text"):
                        om[oi]["text"] = txt
    tmp_p.write_text(json.dumps(final_items, ensure_ascii=False), encoding="utf-8")
    chk2 = subprocess.run([PYTHON_EXE, VAL_SCRIPT, "--file", str(tmp_p)], capture_output=True, text=True)
    if chk2.returncode != 0:
        repair = await agent(
            f"Sửa các lỗi validator sau cho {len(final_items)} bài comparison (KHÔNG đọc file):\n{(chk2.stdout + chk2.stderr)[-2000:]}\n{json.dumps(final_items, ensure_ascii=False)}",
            schema=COMPARISONS_ARRAY_SCHEMA,
            role=f"Comparison Repair #{batch_num}",
            model="pro",
        )
        if isinstance(repair, list) and repair:
            final_items = repair
    tmp_p.unlink(missing_ok=True)
    atomic_write(out_p, final_items)
    return len(final_items)


phase(f"GA09 Comparisons: {len(remaining)} remaining ({len(batches)} batches)")
written = 0
for w in range(0, len(batches), 16):
    wave = batches[w:w + 16]
    counts = await parallel(wave, lambda b: process_cmp_batch(b[0], b[1]))
    written += sum(counts)

phase("GA09 Comparisons Quality Gate")
gate = subprocess.run([PYTHON_EXE, VAL_SCRIPT, "--target", str(OUT_DIR)], capture_output=True, text=True)
print(gate.stdout)
if gate.returncode != 0:
    raise RuntimeError(f"Comparison validation failed:\n{gate.stdout}\n{gate.stderr}")
log(f"GA09 COMPLETE: authored {written} comparison groups, PASSED 100%.")
