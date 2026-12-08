"""
GA05-GA08 Resumable Batch Workflow for HanPath Grammar Academy (per HSK Level 1-6).
Args: {"level": 1..6}
Pipeline per batch (chunks of 2 for gh-/gram- flagship, chunks of 4 for syl-g- syllabus):
  1. Author agent (1-turn JSON generation using RULES_TEXT, zero file/shell calls)
  2. Inline Python validator (validate_grammar_academy.py --file)
  3. Patch-only Independent Reviewer agent (fixes Stage 2 + linguistic/Pinyin issues)
  4. Atomic save to .cache/grammar_batches/hsk{level}/batch_{k:03d}.json
Runs in concurrent waves of 10 batches, then runs --level cross-batch gate with auto-repair.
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
OUT_DIR = ROOT / ".cache" / "grammar_batches" / f"hsk{LEVEL}"
PILOT_DIR = ROOT / ".cache" / "grammar_batches" / "pilot"
OUT_DIR.mkdir(parents=True, exist_ok=True)
VAL_SCRIPT = str(ROOT / "scripts" / "validate_grammar_academy.py")

HANDBOOK_ARRAY_SCHEMA = {
    "type": "array",
    "items": {
        "type": "object",
        "required": [
            "id", "hskLevel", "introLevel", "extendedLevels", "legacyHsk2Level",
            "syllabusStandard", "syllabusNoteVi", "functionalGroup", "functionalGroupLabelVi",
            "hanziHeadword", "pinyin", "titleVi", "pattern", "quickUnderstandingVi",
            "usages", "formulas", "notes", "commonErrors", "comparisons",
            "comparisonIds", "dialogues", "selfApplyFrames", "quickMemoryVi",
            "prerequisites", "provenance"
        ],
        "properties": {
            "id": {"type": "string"},
            "hskLevel": {"type": "integer"},
            "introLevel": {"type": "integer"},
            "extendedLevels": {"type": "array", "items": {"type": "integer"}},
            "legacyHsk2Level": {"type": ["integer", "null"]},
            "syllabusStandard": {"type": "string"},
            "syllabusNoteVi": {"type": "string"},
            "functionalGroup": {"type": "string"},
            "functionalGroupLabelVi": {"type": "string"},
            "hanziHeadword": {"type": "string"},
            "pinyin": {"type": "string"},
            "titleVi": {"type": "string"},
            "pattern": {"type": "string"},
            "quickUnderstandingVi": {"type": "string"},
            "usages": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["id", "usageNumber", "titleVi", "meaningVi", "situationVi", "hskLevel", "formula", "conditionsVi", "specialNoteVi", "examples"],
                    "properties": {
                        "id": {"type": "string"},
                        "usageNumber": {"type": "integer"},
                        "titleVi": {"type": "string"},
                        "meaningVi": {"type": "string"},
                        "situationVi": {"type": "string"},
                        "hskLevel": {"type": "integer"},
                        "formula": {
                            "type": "object",
                            "required": ["id", "labelVi", "formulaText", "parts", "conditionNoteVi"],
                            "properties": {
                                "id": {"type": "string"},
                                "labelVi": {"type": "string"},
                                "formulaText": {"type": "string"},
                                "parts": {
                                    "type": "array",
                                    "items": {
                                        "type": "object",
                                        "required": ["text", "role"],
                                        "properties": {
                                            "text": {"type": "string"},
                                            "role": {"type": "string", "enum": ["fixed", "required", "optional"]}
                                        }
                                    }
                                },
                                "conditionNoteVi": {"type": "string"}
                            }
                        },
                        "conditionsVi": {"type": "string"},
                        "specialNoteVi": {"type": "string"},
                        "examples": {
                            "type": "array",
                            "items": {
                                "type": "object",
                                "required": ["id", "zh", "pinyin", "vi", "highlightTokens", "sentenceForm", "topicTag", "level", "register", "vocabNotes", "audioType"],
                                "properties": {
                                    "id": {"type": "string"},
                                    "zh": {"type": "string"},
                                    "pinyin": {"type": "string"},
                                    "vi": {"type": "string"},
                                    "highlightTokens": {"type": "array", "items": {"type": "string"}},
                                    "sentenceForm": {"type": "string", "enum": ["affirmative", "negative", "interrogative", "dialogue", "contrast"]},
                                    "contextVi": {"type": "string"},
                                    "topicTag": {"type": "string"},
                                    "level": {"type": "integer"},
                                    "register": {"type": "string", "enum": ["spoken", "neutral", "written"]},
                                    "vocabNotes": {
                                        "type": "array",
                                        "items": {
                                            "type": "object",
                                            "required": ["word", "pinyin", "vi"],
                                            "properties": {
                                                "word": {"type": "string"},
                                                "pinyin": {"type": "string"},
                                                "vi": {"type": "string"},
                                                "wordHskLevel": {"type": "integer"}
                                            }
                                        }
                                    },
                                    "audioType": {"type": "string", "enum": ["tts"]}
                                }
                            }
                        }
                    }
                }
            },
            "formulas": {"type": "array", "items": {"type": "object"}},
            "notes": {
                "type": "object",
                "required": ["commonCasesVi", "inappropriateCasesVi", "nuanceAndRegisterVi", "importantExceptionsVi", "vietnameseTrapsVi"],
                "properties": {
                    "commonCasesVi": {"type": "array", "items": {"type": "string"}},
                    "inappropriateCasesVi": {"type": "array", "items": {"type": "string"}},
                    "nuanceAndRegisterVi": {"type": "string"},
                    "importantExceptionsVi": {"type": "array", "items": {"type": "string"}},
                    "vietnameseTrapsVi": {"type": "array", "items": {"type": "string"}}
                }
            },
            "commonErrors": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["wrongZh", "wrongPinyin", "wrongVi", "correctZh", "correctPinyin", "correctVi", "whyWrongVi"],
                    "properties": {
                        "wrongZh": {"type": "string"},
                        "wrongPinyin": {"type": "string"},
                        "wrongVi": {"type": "string"},
                        "correctZh": {"type": "string"},
                        "correctPinyin": {"type": "string"},
                        "correctVi": {"type": "string"},
                        "whyWrongVi": {"type": "string"}
                    }
                }
            },
            "comparisons": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["targetPattern", "differenceVi", "correctExample", "wrongSentence", "wrongPinyin", "correctPinyin", "correctVi", "whyWrongVi"],
                    "properties": {
                        "targetPattern": {"type": "string"},
                        "differenceVi": {"type": "string"},
                        "correctExample": {
                            "type": "object",
                            "required": ["id", "zh", "pinyin", "vi"],
                            "properties": {
                                "id": {"type": "string"},
                                "zh": {"type": "string"},
                                "pinyin": {"type": "string"},
                                "vi": {"type": "string"}
                            }
                        },
                        "wrongSentence": {"type": "string"},
                        "wrongPinyin": {"type": "string"},
                        "correctPinyin": {"type": "string"},
                        "correctVi": {"type": "string"},
                        "whyWrongVi": {"type": "string"}
                    }
                }
            },
            "comparisonIds": {"type": "array", "items": {"type": "string"}},
            "dialogues": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["id", "titleVi", "contextVi", "hskLevel", "lines"],
                    "properties": {
                        "id": {"type": "string"},
                        "titleVi": {"type": "string"},
                        "contextVi": {"type": "string"},
                        "hskLevel": {"type": "integer"},
                        "lines": {
                            "type": "array",
                            "items": {
                                "type": "object",
                                "required": ["speaker", "zh", "pinyin", "vi", "highlightTokens"],
                                "properties": {
                                    "speaker": {"type": "string"},
                                    "zh": {"type": "string"},
                                    "pinyin": {"type": "string"},
                                    "vi": {"type": "string"},
                                    "highlightTokens": {"type": "array", "items": {"type": "string"}}
                                }
                            }
                        }
                    }
                }
            },
            "selfApplyFrames": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["id", "titleVi", "patternZh", "frameZh", "framePinyin", "frameVi", "slots"],
                    "properties": {
                        "id": {"type": "string"},
                        "titleVi": {"type": "string"},
                        "patternZh": {"type": "string"},
                        "frameZh": {"type": "string"},
                        "framePinyin": {"type": "string"},
                        "frameVi": {"type": "string"},
                        "slots": {"type": "array", "items": {"type": "object"}}
                    }
                }
            },
            "quickMemoryVi": {"type": "array", "items": {"type": "string"}},
            "prerequisites": {"type": "array", "items": {"type": "string"}},
            "provenance": {
                "type": "object",
                "required": ["sourceId", "sourceVersion", "verificationStatus", "notes"],
                "properties": {
                    "sourceId": {"type": "string"},
                    "sourceVersion": {"type": "string"},
                    "verificationStatus": {"type": "string", "enum": ["automated_checked", "source_verified"]},
                    "notes": {"type": "string"}
                }
            }
        }
    }
}

REVIEW_PATCH_SCHEMA = {
    "type": "object",
    "required": ["approvedIds", "fixedEntries"],
    "properties": {
        "approvedIds": {"type": "array", "items": {"type": "string"}},
        "fixedEntries": HANDBOOK_ARRAY_SCHEMA,
    },
}

RULES_TEXT = """QUY TẮC BẮT BUỘC (TUÂN THỦ 100%):
0. TUYỆT ĐỐI KHÔNG đọc file ngoài prompt, KHÔNG chạy shell command hay Python script — biên soạn/kiểm định trực tiếp từ dữ liệu prompt và gọi tool `finish` ngay trong lượt đầu tiên!
1. Tiếng Việt có dấu đầy đủ, tự nhiên, sư phạm, không dịch từng chữ.
2. NGHIÊM CẤM tuyệt đối: em dash (— U+2014), en dash (– U+2013), emoji, cụm "tiền tố", "CL:", "LT:", "dạng biến thể", thanh số trong pinyin hiển thị (như ma1, zong3), chữ Hán kẹp dấu gạch đứng A|B. Dùng dấu "-" ASCII hoặc dấu phẩy nếu cần.
3. NGHIÊM CẤM nhân bản ví dụ bằng cách đổi chủ ngữ/tên riêng! Mỗi ví dụ (ngay cả giữa các mục khác nhau trong cùng batch) phải có động từ, tân ngữ, chủ đề và tình huống hoàn toàn khác biệt (kết hợp học tập, công sở, gia đình, ăn uống, mua sắm, đi lại, công nghệ, du lịch, sức khỏe, thể thao).
4. Pinyin khớp từng âm tiết chữ Hán, chuẩn chữ đa âm (银行 yínháng, 音乐 yīnyuè, 快乐 kuàilè, 觉得 juéde, 差不多 chàbuduō, 一点儿 yìdiǎnr, 认真地 rènzhēn de, 说得 shuō de, 每天都 měitiān dōu, 归还 guīhuán, 还有 hái yǒu, 着凉 zháoliáng, 看着 kàn zhe, 不得不 bùdébù, 得去 děi qù) và biến điệu 一/不.
5. Không tạo quy tắc tuyệt đối sai ngữ dụng: 已经 không bắt buộc luôn có 了; 不 vẫn dùng được trong quá khứ cho thói quen cũ/ý chí từ chối; 一直 tùy khung thời gian; 死了 là khẩu ngữ cường điệu.
6. KHÔNG bao giờ đặt `verificationStatus` là `"human_reviewed"`. Đặt `"automated_checked"` với `sourceId: "hanpath-grammar-curated"`, `sourceVersion: "2026-12"`.
7. Mọi `highlightTokens` phải nằm nguyên văn trong câu `zh` tương ứng.
8. Mỗi `selfApplyFrame` có `slots` (có thể là `[]` hoặc mảng slot có `slotKey`, `labelVi`, `slotType`, `suggestions` đúng chuẩn).
"""


def atomic_write(path: Path, data: Any) -> None:
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(path)


def collect_done_ids() -> tuple[set[str], int]:
    done: set[str] = set()
    max_batch_num = 0
    for d in [PILOT_DIR, OUT_DIR]:
        if not d.exists():
            continue
        for fp in d.glob("*.json"):
            if fp.name.startswith("_"):
                continue
            m = re.search(r"batch_(\d+)\.json$", fp.name)
            if m and d == OUT_DIR:
                max_batch_num = max(max_batch_num, int(m.group(1)))
            try:
                obj = json.loads(fp.read_text(encoding="utf-8"))
                items = obj if isinstance(obj, list) else obj.get("handbooks", [])
                for it in items:
                    if isinstance(it, dict) and it.get("id"):
                        done.add(it["id"])
            except Exception:
                pass
    return done, max_batch_num


def run_validator_on_file(fp: Path) -> tuple[bool, str]:
    res = subprocess.run([PYTHON_EXE, VAL_SCRIPT, "--file", str(fp)], capture_output=True, text=True)
    return res.returncode == 0, (res.stdout + "\n" + res.stderr).strip()


async def process_batch(batch_num: int, entries: list[dict[str, Any]], kind_label: str) -> int:
    out_p = OUT_DIR / f"batch_{batch_num:03d}.json"
    tmp_p = OUT_DIR / f"_tmp_{batch_num:03d}.json"
    meta_json = json.dumps(entries, ensure_ascii=False, indent=2)
    is_flagship = kind_label == "flagship"
    usage_req = (
        "2-4 cách dùng riêng biệt (theo sát `targetUsageCount`), mỗi cách dùng 4-5 ví dụ đa dạng (khẳng định, phủ định, nghi vấn, hội thoại/đối chiếu)"
        if is_flagship
        else "1-3 cách dùng chân thực đúng phạm vi mục này (tuyệt đối không nhồi nhét vô lý nếu mục chỉ có 1 chức năng rõ), mỗi cách dùng 3-4 ví dụ đa dạng"
    )
    prompt = f"""Biên soạn đầy đủ {len(entries)} bài Cẩm nang ngữ pháp HSK {LEVEL} (batch #{batch_num}, {kind_label}) đạt chuẩn 10 phần thống nhất của HanPath:
{meta_json}

Yêu cầu cho MỖI mục:
- Giữ chính xác `id`, `hskLevel`, `introLevel`, `extendedLevels`, `legacyHsk2Level`, `syllabusStandard`, `syllabusNoteVi`, `functionalGroup`, `functionalGroupLabelVi`, `comparisonIds`, `prerequisites`.
- `quickUnderstandingVi`: 1-3 câu tiếng Việt trả lời trực tiếp dùng để làm gì, khi nào dùng.
- `usages`: {usage_req}. Ghi `vocabNotes` nếu ví dụ có từ vượt cấp (tự ước lượng, KHÔNG đọc file).
- `formulas`: phân biệt rõ `fixed` / `required` / `optional`.
- `notes`: đầy đủ 5 trường (`commonCasesVi`, `inappropriateCasesVi`, `nuanceAndRegisterVi`, `importantExceptionsVi`, `vietnameseTrapsVi`).
- `commonErrors`: 2-3 lỗi người Việt hay mắc.
- `comparisons`: 1-2 cấu trúc gần nghĩa có đối chiếu đúng/sai.
- `dialogues`: 1 hội thoại 3 lượt tự nhiên có `highlightTokens`.
- `selfApplyFrames`: 1-2 khung lắp ghép câu có `slots` gợi ý chuẩn xác.
- `quickMemoryVi`: 2-4 dòng súc tích đúc kết cốt lõi.

{RULES_TEXT}"""
    draft = await agent(prompt, schema=HANDBOOK_ARRAY_SCHEMA, role=f"HSK{LEVEL} Author #{batch_num} ({kind_label})", model="flash")
    tmp_p.write_text(json.dumps(draft, ensure_ascii=False), encoding="utf-8")
    ok, val_out = run_validator_on_file(tmp_p)
    err_hint = (
        f"\nCẢNH BÁO TỪ VALIDATOR PYTHON (BẮT BUỘC SỬA HẾT):\n{val_out[-2500:]}"
        if not ok
        else "\nValidator Python sơ bộ: PASSED (hãy kiểm tra lại chất lượng sư phạm, ngữ pháp và sắc thái tự nhiên)."
    )

    review_prompt = f"""Bạn là Independent Chinese Grammar & Vietnamese Pedagogical Reviewer cho HSK {LEVEL}.
Hãy kiểm định độc lập {len(draft)} bài dưới đây (KHÔNG đọc file, KHÔNG chạy shell command — kiểm định rồi gọi `finish` ngay):
1. Đúng ngữ pháp tiếng Trung, đúng lượng từ/trật tự từ/bổ ngữ, không quy tắc tuyệt đối thiếu căn cứ.
2. Pinyin khớp từng âm tiết chữ Hán, chuẩn chữ đa âm & thanh nhẹ, 0 thanh số.
3. Không nhân bản ví dụ chỉ đổi chủ ngữ; mỗi ví dụ khác động từ & bối cảnh; `highlightTokens` nằm nguyên văn trong `zh`.
4. Tiếng Việt tự nhiên, không em/en dash, không emoji, không "tiền tố", `verificationStatus != "human_reviewed"`.
5. Nếu bài nào đạt 100%, đưa `id` vào `approvedIds`. CHỈ đưa bản đầy đủ đã sửa vào `fixedEntries` cho các bài cần sửa.
{err_hint}

Bản thảo batch #{batch_num}:
{json.dumps(draft, ensure_ascii=False)}"""
    rev_model = "pro" if is_flagship else "flash"
    patch = await agent(review_prompt, schema=REVIEW_PATCH_SCHEMA, role=f"HSK{LEVEL} Reviewer #{batch_num}", model=rev_model)
    by_id = {x["id"]: x for x in draft if isinstance(x, dict) and x.get("id")}
    for fx in patch.get("fixedEntries", []):
        if isinstance(fx, dict) and fx.get("id"):
            by_id[fx["id"]] = fx
    ent_by_id = {e["id"]: e for e in entries}
    final_items = [by_id[e["id"]] for e in entries if e["id"] in by_id] or draft
    for it in final_items:
        cat = ent_by_id.get(it.get("id", ""))
        if cat:
            it["functionalGroup"] = cat["functionalGroup"]
            it["functionalGroupLabelVi"] = cat["functionalGroupLabelVi"]
            it["hskLevel"] = cat["hskLevel"]
            it["introLevel"] = cat["introLevel"]
            it["extendedLevels"] = cat["extendedLevels"]
            it["legacyHsk2Level"] = cat["legacyHsk2Level"]

    # Final automated gate + 1 repair turn on pro if any validator error remains
    tmp_p.write_text(json.dumps(final_items, ensure_ascii=False), encoding="utf-8")
    ok2, val_out2 = run_validator_on_file(tmp_p)
    if not ok2:
        repair = await agent(
            f"""Sửa dứt điểm các lỗi kỹ thuật còn lại do validator Python báo sau đây (KHÔNG đọc file, trả lại đủ {len(final_items)} bài đã sửa sạch 100%):
{val_out2[-2500:]}

Dữ liệu:
{json.dumps(final_items, ensure_ascii=False)}""",
            schema=HANDBOOK_ARRAY_SCHEMA,
            role=f"HSK{LEVEL} Repair #{batch_num}",
            model="pro",
        )
        if isinstance(repair, list) and repair:
            final_items = repair
    tmp_p.unlink(missing_ok=True)
    atomic_write(out_p, final_items)
    return len(final_items)


done_ids, last_num = collect_done_ids()
lv_entries = [e for e in CATALOG["entries"] if int(e["hskLevel"]) == LEVEL]
remaining = [e for e in lv_entries if e["id"] not in done_ids]
flagship = [e for e in remaining if e["id"].startswith("gh-") or e["id"].startswith("gram-")]
syllabus = [e for e in remaining if e["id"] not in {x["id"] for x in flagship}]

batches: list[tuple[int, list[dict[str, Any]], str]] = []
seq = last_num
for i in range(0, len(flagship), 2):
    seq += 1
    batches.append((seq, flagship[i:i + 2], "flagship"))
for i in range(0, len(syllabus), 4):
    seq += 1
    batches.append((seq, syllabus[i:i + 4], "syllabus"))

phase(f"HSK {LEVEL}: Author & Review {len(remaining)} remaining entries ({len(batches)} batches)")
log(f"Already completed in pilot/hsk{LEVEL}: {len(done_ids)}; remaining: {len(remaining)} (flagship={len(flagship)}, syllabus={len(syllabus)})")

total_written = 0
for w in range(0, len(batches), 16):
    wave = batches[w:w + 16]
    log(f"Running HSK {LEVEL} wave {w // 16 + 1}: {len(wave)} parallel batches")
    counts = await parallel(wave, lambda b: process_batch(b[0], b[1], b[2]))
    total_written += sum(counts)

phase(f"HSK {LEVEL}: Cross-Batch Quality Gate & Auto-Repair")
for attempt in range(2):
    res = subprocess.run([PYTHON_EXE, VAL_SCRIPT, "--level", str(LEVEL)], capture_output=True, text=True)
    print(res.stdout)
    if res.returncode == 0:
        break
    print(res.stderr)
    bad_gids = {e["id"] for e in lv_entries if e["id"] in res.stdout or e["id"] in res.stderr}
    if not bad_gids:
        raise RuntimeError(f"HSK {LEVEL} validation failed: {res.stdout[-1500:]}")
    for fp in sorted(OUT_DIR.glob("batch_*.json")):
        arr = json.loads(fp.read_text(encoding="utf-8"))
        if any(x.get("id") in bad_gids for x in arr):
            repaired = await agent(
                f"""Sửa các lỗi trùng câu / sai Pinyin liên batch trong file `{fp.name}` dựa trên danh sách lỗi sau (thay các câu trùng bằng ví dụ hoàn toàn mới, KHÔNG đọc file):
{res.stdout[-2500:]}

Dữ liệu file hiện tại:
{json.dumps(arr, ensure_ascii=False)}""",
                schema=HANDBOOK_ARRAY_SCHEMA,
                role=f"Cross-Batch Repair {fp.name}",
                model="pro",
            )
            if isinstance(repaired, list) and len(repaired) == len(arr):
                atomic_write(fp, repaired)

final_chk = subprocess.run([PYTHON_EXE, VAL_SCRIPT, "--level", str(LEVEL)], capture_output=True, text=True)
print(final_chk.stdout)
if final_chk.returncode != 0:
    raise RuntimeError(f"HSK {LEVEL} final gate failed:\n{final_chk.stdout}\n{final_chk.stderr}")
log(f"HSK {LEVEL} COMPLETE: wrote {total_written} new entries, gate PASSED 100%.")
