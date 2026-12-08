"""
VC08-VC13 Pass A Workflow: Authors & Independently Reviews all Vocab Dossiers for a given HSK level (Args: {"level": 1..6}).
Uses lesson-aligned batches (10-15 words/batch) across waves of 16, reuses VC05 pilot vocab,
injects homograph POS disambiguation hints, enforces strict Python Quality Gate + cross-batch dedup.
"""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any

ROOT = Path(WORKSPACES[0]) if WORKSPACES else Path.cwd()
sys.path.insert(0, str(ROOT / "scripts" / "vocab"))

from vc_workflow_lib import (  # noqa: E402
    RULES,
    VOCAB_ARRAY_SCHEMA,
    VOCAB_REVIEW_PATCH_SCHEMA,
    atomic_write,
    normalize_vocab,
    safe_agent,
)

DATA = ROOT / "public" / "data"
VC_CACHE = ROOT / ".cache" / "vc_batches"
LEVEL = int((args or {}).get("level", 1))
OUT_DIR = VC_CACHE / "vocab" / f"hsk{LEVEL}"
OUT_DIR.mkdir(parents=True, exist_ok=True)
VAL_SCRIPT = str(ROOT / "scripts" / "validate_vocab_curriculum.py")
PYTHON_EXE = r"C:\Python314\python.exe" if Path(r"C:\Python314\python.exe").exists() else (shutil.which("python") or sys.executable)


def run_gate(fp: Path) -> tuple[bool, str]:
    res = subprocess.run([PYTHON_EXE, VAL_SCRIPT, "--vocab-file", str(fp)], capture_output=True, text=True)
    return res.returncode == 0, (res.stdout + "\n" + res.stderr).strip()


bp = json.loads((DATA / "curriculum" / "blueprint.json").read_text(encoding="utf-8"))
vocab_all = json.loads((DATA / "vocab" / "hsk-all.json").read_text(encoding="utf-8"))
base_meta = json.loads((VC_CACHE / "baseline_vocab_meta.json").read_text(encoding="utf-8"))
homograph_data = json.loads((VC_CACHE / "homograph_audit.json").read_text(encoding="utf-8"))
vocab_by_id = {v["id"]: v for v in vocab_all}

homo_map: dict[str, list[dict[str, Any]]] = {}
if isinstance(homograph_data, list):
    for g in homograph_data:
        if isinstance(g, dict) and g.get("simplified"):
            homo_map[g["simplified"]] = g.get("entries", [])

pilot_by_id: dict[str, dict[str, Any]] = {}
pilot_p = VC_CACHE / "pilot" / "pilot_vocab.json"
if pilot_p.exists():
    for pv in json.loads(pilot_p.read_text(encoding="utf-8")):
        pilot_by_id[pv["id"]] = pv

cores = [u for u in bp["units"] if u["hskLevel"] == LEVEL and u["unitKind"] == "core"]
batches: list[dict[str, Any]] = []
for u in cores:
    lid = u["id"]
    vids = u["newVocabIds"]
    chunks = [vids[i : i + 14] for i in range(0, len(vids), 14)] if len(vids) > 15 else [vids]
    for pi, chunk in enumerate(chunks, 1):
        batches.append({
            "key": f"{lid}_p{pi}",
            "lid": lid,
            "titleVi": u["titleVi"],
            "situationVi": u.get("situationVi", ""),
            "vids": chunk,
        })


def build_homo_hints(vids: list[str]) -> str:
    notes = []
    for vid in vids:
        v = vocab_by_id[vid]
        w = v["simplified"]
        if w in homo_map:
            siblings = [f"{e['id']} (HSK {e['hskLevel']}, pos={e['pos']} {e['posVi']}, pinyin={e['pinyinDisplay']})" for e in homo_map[w]]
            notes.append(f"- {vid} '{w}': từ loại BẮT BUỘC là `{v['pos']}` ({v['posVi']}), pinyin `{v['pinyinDisplay']}`. Các mục cùng mặt chữ: {', '.join(siblings)}. KHÔNG viết nhầm nghĩa của mục đồng hình khác từ loại!")
    return ("\nCẢNH BÁO TỪ ĐỒNG HÌNH (ĐẶC BIỆT QUAN TRỌNG):\n" + "\n".join(notes)) if notes else ""


async def author_batch(b: dict[str, Any]) -> list[dict[str, Any]]:
    key = b["key"]
    lid = b["lid"]
    out_p = OUT_DIR / f"batch_{key}.json"
    if out_p.exists():
        return json.loads(out_p.read_text(encoding="utf-8"))

    # Check if fully covered by VC05 pilot
    if all(vid in pilot_by_id for vid in b["vids"]):
        reused = [normalize_vocab(pilot_by_id[vid], {**base_meta[vid], "id": vid, "lessonId": lid}) for vid in b["vids"]]
        atomic_write(out_p, reused)
        return reused

    words_in = [
        {
            "id": v["id"],
            "hskLevel": v["hskLevel"],
            "simplified": v["simplified"],
            "traditional": v["traditional"],
            "pinyinDisplay": v["pinyinDisplay"],
            "pos": v["pos"],
            "posVi": v["posVi"],
            "currentViMeaning": v["viMeaning"],
            "hanViet": v.get("hanViet"),
            "lessonId": lid,
            "lessonTheme": b["titleVi"],
        }
        for vid in b["vids"]
        for v in [vocab_by_id[vid]]
    ]
    homo_block = build_homo_hints(b["vids"])

    prompt = f"""Biên soạn hồ sơ từ vựng chuyên sâu cho {len(words_in)} từ HSK {LEVEL} thuộc bài `{lid}` ({b['titleVi']} - {b['situationVi']}):
{json.dumps(words_in, ensure_ascii=False)}
{homo_block}

Yêu cầu cho MỖI từ:
- Giữ chính xác `id, hskLevel, simplified, traditional, pinyinDisplay, pos, posVi, lessonId`.
- `viMeaning`: nghĩa tiếng Việt CHUẨN xác, tự nhiên theo đúng từ loại `pos`, loại bỏ rác từ điển và sửa mọi nghĩa sai do đồng hình (ví dụ: 别 phó từ = đừng; 本 lượng từ = cuốn/quyển; 会 danh từ = hội/buổi họp; 两 lượng từ = lạng (50g); 喂 thán từ = a lô).
- `compoundAnalysis`: phân tích ghép chữ giúp dễ nhớ (`compositional`, `semi_compositional`, `idiomatic`, `loanword`, `reduplication`, hoặc `single_char` cho từ 1 chữ). Với từ không suy ra nghĩa trực tiếp từ từng chữ (như 东西, 小心, 马虎), giải thích nghĩa toàn từ trước rồi mới nói liên tưởng.
- `memoryTipVi`: 1-2 câu mẹo ghi nhớ thực tế, dễ hình dung.
- `usageDetails`: `measureWords` (lượng từ hay đi cùng nếu là danh từ, hoặc `[]`), `sentencePositionVi`, `nuanceVi`, `spokenVsWrittenVi`.
- `collocations`: 3-4 cụm kết hợp tự nhiên (`喜欢看书`...) và `collocationItems` có đủ `zh, pinyin, vi`.
- `examples`: ĐÚNG 3 câu ví dụ HOÀN TOÀN KHÁC NHAU (khác bối cảnh, khác cấu trúc câu, KHÔNG đổi ngôi Tôi/Bạn/Anh ấy, KHÔNG câu sáo rỗng), bắt buộc chứa từ mục tiêu:
  1. `simple`: câu ngắn rõ nghĩa.
  2. `conversational`: câu hội thoại đời sống tự nhiên.
  3. `extended`: câu giàu ngữ cảnh phù hợp HSK {LEVEL} (chỉ đặt `isExtendedKnowledge: true` + `vocabNotes` nếu chủ ý dùng từ ngoài cấp độ để làm rõ sắc thái).
- `nearSynonyms`, `antonyms`, `commonMistake` cụ thể cho người Việt học tiếng Trung.
{RULES}"""

    draft = await safe_agent(agent, prompt, schema=VOCAB_ARRAY_SCHEMA, role=f"Vocab Author HSK {LEVEL} {key}", model="flash", log_fn=log)
    norm_draft = [normalize_vocab(x, {**base_meta[x["id"]], "id": x["id"], "lessonId": lid}) if x.get("id") in base_meta else x for x in draft]

    tmp_p = OUT_DIR / f"_tmp_{key}.json"
    atomic_write(tmp_p, norm_draft)
    ok, msg = run_gate(tmp_p)
    err_hint = "" if ok else f"\nLỖI VALIDATOR PYTHON (BẮT BUỘC SỬA HẾT):\n{msg[-2000:]}"

    patch = await safe_agent(
        agent,
        f"""Bạn là Independent Chinese Lexicography Reviewer. Kiểm định {len(norm_draft)} từ vựng `{key}` (HSK {LEVEL}):
1. Đúng từ loại `pos` và nghĩa tiếng Việt tự nhiên (đặc biệt kiểm tra từ đồng hình)?
2. Mỗi từ đủ 3 ví dụ ĐỘC LẬP có chứa từ mục tiêu, KHÔNG trùng khuôn câu, KHÔNG đổi ngôi Tôi/Bạn?
3. Không có Pinyin sai đa âm tiết, không thanh số, không dấu gạch ngang dài, không rác CEDICT?
Từ nào đạt 100% đưa id vào `approvedIds`; CHỈ xuất bản đầy đủ đã sửa vào `fixedEntries` cho từ có vấn đề.
{err_hint}
Dữ liệu: {json.dumps(norm_draft, ensure_ascii=False)}
{RULES}""",
        schema=VOCAB_REVIEW_PATCH_SCHEMA,
        role=f"Vocab Reviewer HSK {LEVEL} {key}",
        model="flash",
        log_fn=log,
    )
    by_id = {x["id"]: x for x in norm_draft if isinstance(x, dict) and x.get("id")}
    for fx in patch.get("fixedEntries", []):
        if isinstance(fx, dict) and fx.get("id") in base_meta:
            by_id[fx["id"]] = normalize_vocab(fx, {**base_meta[fx["id"]], "id": fx["id"], "lessonId": lid})
    final_items = [by_id[vid] for vid in b["vids"] if vid in by_id]
    if len(final_items) != len(b["vids"]):
        missing_ids = [vid for vid in b["vids"] if vid not in by_id]
        log(f"[Vocab {key}] Missing IDs from response: {missing_ids}, repairing")

    atomic_write(tmp_p, final_items)
    ok2, msg2 = run_gate(tmp_p)
    if not ok2 or len(final_items) != len(b["vids"]):
        repaired = await safe_agent(
            agent,
            f"""Sửa dứt điểm lỗi cho batch `{key}` (BẮT BUỘC trả về ĐÚNG {len(words_in)} từ theo ID `{b['vids']}`):
Lỗi: {msg2[-2000:] if not ok2 else 'Thiếu số lượng mục từ'}
Danh sách gốc tham chiếu: {json.dumps(words_in, ensure_ascii=False)}
Bản hiện tại: {json.dumps(final_items, ensure_ascii=False)}
{RULES}""",
            schema=VOCAB_ARRAY_SCHEMA,
            role=f"Vocab Repair HSK {LEVEL} {key}",
            model="flash",
            log_fn=log,
        )
        final_items = [normalize_vocab(x, {**base_meta[x["id"]], "id": x["id"], "lessonId": lid}) if x.get("id") in base_meta else x for x in repaired]
        atomic_write(tmp_p, final_items)
        ok3, msg3 = run_gate(tmp_p)
        if not ok3:
            repaired2 = await safe_agent(
                agent,
                f"""ĐỐI CHIẾU TỪNG CHỮ HÁN VÀ TỪNG ÂM TIẾT PINYIN! Sửa dứt điểm lỗi cuối cùng dưới đây cho batch `{key}` (giữ nguyên toàn bộ từ khác, chỉ viết lại thật khớp các mục lỗi):
{msg3[-2000:]}
Dữ liệu hiện tại: {json.dumps(final_items, ensure_ascii=False)}
{RULES}""",
                schema=VOCAB_ARRAY_SCHEMA,
                role=f"Vocab Repair-2 HSK {LEVEL} {key}",
                model="flash",
                log_fn=log,
            )
            final_items = [normalize_vocab(x, {**base_meta[x["id"]], "id": x["id"], "lessonId": lid}) if x.get("id") in base_meta else x for x in repaired2]
            atomic_write(tmp_p, final_items)
            ok4, msg4 = run_gate(tmp_p)
            if not ok4:
                tmp_p.unlink(missing_ok=True)
                raise RuntimeError(f"Vocab batch {key} failed after 2 repairs:\n{msg4}")

    tmp_p.unlink(missing_ok=True)
    atomic_write(out_p, final_items)
    return final_items


phase(f"VC08-13 Vocab HSK {LEVEL}: {len(cores)} lessons -> {len(batches)} batches")
all_batches_data: list[list[dict[str, Any]]] = []
for w in range(0, len(batches), 16):
    wave = batches[w : w + 16]
    log(f"HSK {LEVEL} Vocab Wave {w // 16 + 1}: {len(wave)} batches")
    res = await parallel(wave, author_batch)
    all_batches_data.extend(res)

# Cross-batch deduplication & level validation
seen_ex: dict[str, tuple[str, str]] = {}
dup_word_ids: dict[str, dict[str, Any]] = {}
batch_map: dict[str, tuple[Path, list[dict[str, Any]]]] = {}
for b, items in zip(batches, all_batches_data):
    fp = OUT_DIR / f"batch_{b['key']}.json"
    batch_map[b["key"]] = (fp, items)
    for item in items:
        for ex in item.get("examples", []):
            nz = "".join(c for c in ex.get("zh", "") if "\u4e00" <= c <= "\u9fff")
            if nz in seen_ex and seen_ex[nz][0] != item["id"]:
                dup_word_ids[item["id"]] = (item, b["key"])
            elif nz:
                seen_ex[nz] = (item["id"], b["key"])

if dup_word_ids:
    log(f"HSK {LEVEL}: Found {len(dup_word_ids)} cross-batch duplicate example(s), regenerating colliding words...")
    coll_items = [pair[0] for pair in dup_word_ids.values()]
    fixed_coll = await safe_agent(
        agent,
        f"""Các từ dưới đây bị trùng câu ví dụ với từ khác trong cùng cấp HSK {LEVEL}. Hãy viết lại 3 câu ví dụ HOÀN TOÀN MỚI cho từng từ (giữ nguyên mọi ID và metadata):
{json.dumps(coll_items, ensure_ascii=False)}
{RULES}""",
        schema=VOCAB_ARRAY_SCHEMA,
        role=f"Vocab Dedup Repair HSK {LEVEL}",
        model="flash",
        log_fn=log,
    )
    fixed_by_id = {x["id"]: x for x in fixed_coll if isinstance(x, dict) and x.get("id")}
    updated_keys: set[str] = set()
    for vid, (orig, bkey) in dup_word_ids.items():
        if vid in fixed_by_id:
            fp, items = batch_map[bkey]
            for idx, it in enumerate(items):
                if it["id"] == vid:
                    items[idx] = normalize_vocab(fixed_by_id[vid], {**base_meta[vid], "id": vid, "lessonId": orig["lessonId"]})
            updated_keys.add(bkey)
    for bkey in updated_keys:
        fp, items = batch_map[bkey]
        atomic_write(fp, items)

# Final full-level gate check
merged_level = [it for _, items in [batch_map[b["key"]] for b in batches] for it in items]
chk_p = OUT_DIR / f"_level_{LEVEL}_full_check.json"
atomic_write(chk_p, merged_level)
ok_lv, msg_lv = run_gate(chk_p)
chk_p.unlink(missing_ok=True)
if not ok_lv:
    raise RuntimeError(f"HSK {LEVEL} level vocab validation failed:\n{msg_lv[:3000]}")

log(f"VC VOCAB HSK {LEVEL} COMPLETE: {len(merged_level)} entries verified with 0 duplicates.")
