"""
GA10a Resumable Workflow: Author & Independently Review 16-format Grammar Practice Exercises per HSK level.
Args: {"level": 1..6}
Covers all 16 Section 14 formats, prioritizing deep coverage for HSK 1-3 (~5-6 per flagship, 2-3 per syllabus)
and balanced HSK 4-6 practice (~4 per flagship, 2 per syllabus). Batches of 16 exercises per call.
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
LEVEL = int(args.get("level", 1))
CATALOG = json.loads((ROOT / "scripts" / "grammar" / "master_catalog.json").read_text(encoding="utf-8"))
OUT_DIR = ROOT / ".cache" / "grammar_batches" / "exercises"
PILOT_DIR = ROOT / ".cache" / "grammar_batches" / "pilot"
OUT_DIR.mkdir(parents=True, exist_ok=True)
VAL_SCRIPT = str(ROOT / "scripts" / "validate_grammar_academy.py")

ALL_16_TYPES = [
    "choose_structure", "fill_blank", "word_order", "find_error",
    "fix_sentence", "choose_situation", "read_choose_image", "compare_expressions",
    "affirm_to_neg", "rewrite_sentence", "complete_dialogue", "make_sentence_image",
    "make_sentence_situation", "translate_context", "listen_identify_structure", "mini_story_prompt",
]

EXERCISES_ARRAY_SCHEMA = {
    "type": "array",
    "items": {
        "type": "object",
        "required": [
            "id", "grammarId", "hskLevel", "functionalGroup", "exerciseType", "audioFirst",
            "promptVi", "answer", "acceptedVariants", "requiredTokens",
            "fullSentenceZh", "fullSentencePinyin", "fullSentenceVi",
            "ruleToRememberVi", "explanationVi", "similarExample", "provenance"
        ],
        "properties": {
            "id": {"type": "string"},
            "grammarId": {"type": "string"},
            "usageId": {"type": "string"},
            "hskLevel": {"type": "integer"},
            "functionalGroup": {
                "type": "string",
                "enum": [
                    "word_order", "pronouns_questions", "numbers_measure", "time_frequency",
                    "degree", "negation", "particles", "modal_verbs", "comparison",
                    "complements", "special_sentences", "clause_relations", "phrases_register"
                ]
            },
            "exerciseType": {"type": "string", "enum": ALL_16_TYPES},
            "audioFirst": {"type": "boolean"},
            "promptVi": {"type": "string"},
            "promptZh": {"type": "string"},
            "promptPinyin": {"type": "string"},
            "promptZhVi": {"type": "string"},
            "stimulusZh": {"type": "string"},
            "stimulusPinyin": {"type": "string"},
            "stimulusVi": {"type": "string"},
            "options": {"type": "array", "items": {"type": "string"}},
            "optionsMeta": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["text"],
                    "properties": {
                        "text": {"type": "string"},
                        "pinyin": {"type": "string"},
                        "vi": {"type": "string"},
                        "whyWrongVi": {"type": "string"}
                    }
                }
            },
            "wordTiles": {"type": "array", "items": {"type": "string"}},
            "correctIndex": {"type": "integer"},
            "answer": {"type": ["string", "array"]},
            "answerPinyin": {"type": "string"},
            "answerVi": {"type": "string"},
            "acceptedVariants": {"type": "array", "items": {"type": "string"}},
            "requiredTokens": {"type": "array", "items": {"type": "string"}},
            "fullSentenceZh": {"type": "string"},
            "fullSentencePinyin": {"type": "string"},
            "fullSentenceVi": {"type": "string"},
            "ruleToRememberVi": {"type": "string"},
            "explanationVi": {"type": "string"},
            "contextValidityNoteVi": {"type": "string"},
            "similarExample": {
                "type": "object",
                "required": ["zh", "pinyin", "vi"],
                "properties": {"zh": {"type": "string"}, "pinyin": {"type": "string"}, "vi": {"type": "string"}}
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
        "fixedEntries": EXERCISES_ARRAY_SCHEMA,
    },
}

RULES_TEXT = """QUY TẮC BẮT BUỘC:
0. TUYỆT ĐỐI KHÔNG đọc file ngoài prompt, KHÔNG chạy shell command — biên soạn/kiểm định trực tiếp và gọi `finish` ngay lượt đầu.
1. Tiếng Việt có dấu tự nhiên. NGHIÊM CẤM em/en dash (—/–), emoji, "tiền tố", "CL:", "LT:", thanh số trong Pinyin.
2. Trắc nghiệm (`choose_structure`, `fill_blank`, `find_error`, `choose_situation`, `read_choose_image`, `compare_expressions`, `complete_dialogue`, `listen_identify_structure`): 3-4 `options`, `optionsMeta` khớp `options` và BẮT BUỘC mỗi phần tử phải có `"text"` khớp nguyên văn phương án tương ứng + `pinyin` + `vi` + `whyWrongVi`, `correctIndex` PHÂN BỔ ĐỀU giữa 0, 1, 2, 3! `listen_identify_structure` đặt `audioFirst: true`.
3. `stimulusZh` / `promptZh`: CHỈ chứa chữ Hán và đánh dấu `(1)` / `(2)` hoặc `A:` / `B:` (TUYỆT ĐỐI KHÔNG viết chữ tiếng Việt như `Câu 1:` bên trong `stimulusZh` hay `promptZh`!).
3. `word_order`: có mảng `wordTiles` đã xáo trộn hợp lý và `answer` là câu đúng ghép lại.
4. `fix_sentence`, `affirm_to_neg`, `rewrite_sentence`, `translate_context`: có `answer` chuẩn và `acceptedVariants`.
5. `make_sentence_image`, `make_sentence_situation`, `mini_story_prompt`: `requiredTokens` chứa từ khóa cấu trúc bắt buộc, `answer` là câu mẫu tham khảo.
6. Mỗi bài nội dung hoàn toàn khác biệt, Pinyin đa âm chuẩn, `provenance.verificationStatus: "automated_checked"` (KHÔNG `"human_reviewed"`).
"""


def atomic_write(path: Path, data: Any) -> None:
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(path)


# Build exercise quota plan for LEVEL
lv_entries = [e for e in CATALOG["entries"] if int(e["hskLevel"]) == LEVEL]
existing_per_gid: dict[str, int] = {}
max_batch = 0
max_ex_num = 0
id_num_re = re.compile(rf"^gex-hsk{LEVEL}-(\d+)$")
for fp in [*(PILOT_DIR.glob("exercises*.json") if PILOT_DIR.exists() else []), *OUT_DIR.glob(f"hsk{LEVEL}_batch_*.json")]:
    m = re.search(rf"hsk{LEVEL}_batch_(\d+)\.json$", fp.name)
    if m:
        max_batch = max(max_batch, int(m.group(1)))
    try:
        for ex in json.loads(fp.read_text(encoding="utf-8")):
            eid = ex.get("id", "")
            mid = id_num_re.match(eid)
            if mid:
                max_ex_num = max(max_ex_num, int(mid.group(1)))
            if int(ex.get("hskLevel", 0)) == LEVEL or fp.parent == PILOT_DIR:
                gid = ex.get("grammarId")
                if gid:
                    existing_per_gid[gid] = existing_per_gid.get(gid, 0) + 1
    except Exception:
        pass

slots: list[dict[str, Any]] = []
type_cursor = 0
ex_seq = max_ex_num
for e in lv_entries:
    gid = e["id"]
    is_flagship = gid.startswith("gh-") or gid.startswith("gram-")
    target = (5 if LEVEL <= 3 else 4) if is_flagship else (2 if LEVEL >= 4 else 3)
    need = max(0, target - existing_per_gid.get(gid, 0))
    for _ in range(need):
        ex_seq += 1
        etype = ALL_16_TYPES[type_cursor % len(ALL_16_TYPES)]
        type_cursor += 1
        slots.append({
            "id": f"gex-hsk{LEVEL}-{ex_seq:04d}",
            "grammarId": gid,
            "hskLevel": LEVEL,
            "functionalGroup": e["functionalGroup"],
            "hanziHeadword": e["hanziHeadword"],
            "title": e["title"],
            "exerciseType": etype,
        })

batches = [(max_batch + i // 16 + 1, slots[i:i + 16]) for i in range(0, len(slots), 16)]


async def process_ex_batch(batch_num: int, batch_slots: list[dict[str, Any]]) -> int:
    out_p = OUT_DIR / f"hsk{LEVEL}_batch_{batch_num:03d}.json"
    tmp_p = OUT_DIR / f"_tmp_ex_{LEVEL}_{batch_num:03d}.json"
    prompt = f"""Biên soạn {len(batch_slots)} bài luyện tập ngữ pháp HSK {LEVEL} theo danh sách đặc tả từng bài sau (mỗi bài dùng đúng `id`, `grammarId`, `hskLevel`, `functionalGroup`, `exerciseType` được giao):
{json.dumps(batch_slots, ensure_ascii=False, indent=2)}

{RULES_TEXT}"""
    draft = await agent(prompt, schema=EXERCISES_ARRAY_SCHEMA, role=f"HSK{LEVEL} Ex Author #{batch_num}", model="flash")
    slot_by_id = {s["id"]: s for s in batch_slots}
    def normalize_ex_list(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
        for ex in items:
            s = slot_by_id.get(ex.get("id", ""))
            if s:
                ex["functionalGroup"] = s["functionalGroup"]
                ex["grammarId"] = s["grammarId"]
                ex["hskLevel"] = s["hskLevel"]
            opts = ex.get("options") or []
            om = ex.get("optionsMeta") or []
            if opts and len(om) == len(opts):
                for oi, txt in enumerate(opts):
                    if isinstance(om[oi], dict) and not om[oi].get("text"):
                        om[oi]["text"] = txt
        return items

    draft = normalize_ex_list(draft)
    tmp_p.write_text(json.dumps(draft, ensure_ascii=False), encoding="utf-8")
    chk = subprocess.run([PYTHON_EXE, VAL_SCRIPT, "--file", str(tmp_p)], capture_output=True, text=True)
    hint = f"\nCẢNH BÁO VALIDATOR:\n{(chk.stdout + chk.stderr)[-2000:]}" if chk.returncode != 0 else "\nValidator Python: PASSED."
    patch = await agent(
        f"""Kiểm định độc lập {len(draft)} bài luyện tập HSK {LEVEL} (KHÔNG đọc file, gọi `finish` ngay):
1. Đáp án, `correctIndex` (trải đều 0/1/2/3), `optionsMeta` khớp 100%; `wordTiles` hợp lệ cho `word_order`; `requiredTokens` chuẩn cho free-writing.
2. Pinyin đa âm chuẩn, câu tự nhiên, không slop / em-dash / en-dash / emoji / "tiền tố".
3. Đưa `id` đạt chuẩn vào `approvedIds`, chỉ đưa bài cần sửa vào `fixedEntries`.
{hint}
Bản thảo:
{json.dumps(draft, ensure_ascii=False)}""",
        schema=REVIEW_PATCH_SCHEMA,
        role=f"HSK{LEVEL} Ex Reviewer #{batch_num}",
        model="flash",
    )
    by_id = {x["id"]: x for x in draft if isinstance(x, dict) and x.get("id")}
    for fx in patch.get("fixedEntries", []):
        if isinstance(fx, dict) and fx.get("id"):
            by_id[fx["id"]] = fx
    final_items = normalize_ex_list([by_id[s["id"]] for s in batch_slots if s["id"] in by_id] or draft)
    tmp_p.write_text(json.dumps(final_items, ensure_ascii=False), encoding="utf-8")
    chk2 = subprocess.run([PYTHON_EXE, VAL_SCRIPT, "--file", str(tmp_p)], capture_output=True, text=True)
    if chk2.returncode != 0:
        repair = await agent(
            f"Sửa các lỗi validator sau cho {len(final_items)} bài tập (KHÔNG đọc file):\n{(chk2.stdout + chk2.stderr)[-2000:]}\n{json.dumps(final_items, ensure_ascii=False)}",
            schema=EXERCISES_ARRAY_SCHEMA,
            role=f"HSK{LEVEL} Ex Repair #{batch_num}",
            model="pro",
        )
        if isinstance(repair, list) and repair:
            final_items = repair
    tmp_p.unlink(missing_ok=True)
    atomic_write(out_p, final_items)
    return len(final_items)


phase(f"GA10a HSK {LEVEL} Exercises: {len(slots)} exercises ({len(batches)} batches)")
written = 0
for w in range(0, len(batches), 16):
    wave = batches[w:w + 16]
    counts = await parallel(wave, lambda b: process_ex_batch(b[0], b[1]))
    written += sum(counts)

# Validate all exercises produced for this level together (balances & duplicates)
lv_check_dir = OUT_DIR / f"_check_hsk{LEVEL}"
lv_check_dir.mkdir(exist_ok=True)
merged_lv: list[dict[str, Any]] = []
for fp in sorted(OUT_DIR.glob(f"hsk{LEVEL}_batch_*.json")):
    merged_lv.extend(json.loads(fp.read_text(encoding="utf-8")))
check_file = lv_check_dir / f"exercises_hsk{LEVEL}.json"
atomic_write(check_file, merged_lv)
gate = subprocess.run([PYTHON_EXE, VAL_SCRIPT, "--file", str(check_file)], capture_output=True, text=True)
print(gate.stdout)
if gate.returncode != 0:
    print(gate.stderr)
    raise RuntimeError(f"HSK {LEVEL} exercise validation failed:\n{gate.stdout}\n{gate.stderr}")
log(f"GA10a HSK {LEVEL} COMPLETE: wrote {written} exercises (total={len(merged_lv)}), PASSED 100%.")
