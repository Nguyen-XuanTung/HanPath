"""
VC14 Workflow: Authors & Validates all 37 Cumulative Review and Level Bridge units across HSK 1-6.
Uses 2-part generation split (Part A + Part B) for compact reliable JSON tool output.
Saves atomically under .cache/vc_batches/lessons/reviews/{lid}.json.
"""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any

ROOT = Path(WORKSPACES[0]) if WORKSPACES else Path.cwd()
sys.path.insert(0, str(ROOT / "scripts" / "vocab"))

from vc_workflow_lib import (  # noqa: E402
    LESSON_PART_A_SCHEMA,
    LESSON_PART_B_SCHEMA,
    RULES,
    atomic_write,
    normalize_lesson,
    safe_agent,
)

DATA = ROOT / "public" / "data"
VC_CACHE = ROOT / ".cache" / "vc_batches"
OUT_DIR = VC_CACHE / "lessons" / "reviews"
OUT_DIR.mkdir(parents=True, exist_ok=True)
VAL_SCRIPT = str(ROOT / "scripts" / "validate_vocab_curriculum.py")
PYTHON_EXE = r"C:\Python314\python.exe" if Path(r"C:\Python314\python.exe").exists() else (shutil.which("python") or sys.executable)


def run_gate(fp: Path) -> tuple[bool, str]:
    res = subprocess.run([PYTHON_EXE, VAL_SCRIPT, "--lesson-file", str(fp)], capture_output=True, text=True)
    return res.returncode == 0, (res.stdout + "\n" + res.stderr).strip()


bp = json.loads((DATA / "curriculum" / "blueprint.json").read_text(encoding="utf-8"))
vocab_base = json.loads((DATA / "vocab" / "hsk-all.json").read_text(encoding="utf-8"))
grammar_all = json.loads((DATA / "grammar" / "hsk1-6.json").read_text(encoding="utf-8"))

vocab_by_id: dict[str, dict[str, Any]] = {v["id"]: v for v in vocab_base}
for lv in range(1, 7):
    vdir = VC_CACHE / "vocab" / f"hsk{lv}"
    if vdir.exists():
        for fp in sorted(vdir.glob("batch_*.json")):
            for v in json.loads(fp.read_text(encoding="utf-8")):
                vocab_by_id[v["id"]] = v

gram_by_id = {g["id"]: g for g in grammar_all}
bp_by_id = {u["id"]: u for u in bp["units"]}
review_units = [u for u in bp["units"] if u["unitKind"] != "core"]


async def author_review_unit(r_bp: dict[str, Any]) -> dict[str, Any]:
    lid = r_bp["id"]
    lv = r_bp["hskLevel"]
    out_p = OUT_DIR / f"{lid}.json"
    if out_p.exists():
        return json.loads(out_p.read_text(encoding="utf-8"))

    covered_titles = [
        f"{cid}: {bp_by_id[cid]['titleVi']} ({bp_by_id[cid]['titleZh']})"
        for cid in r_bp.get("coveredLessonIds", [])
        if cid in bp_by_id
    ]
    rev_ctx = [
        {"id": vid, "simplified": vocab_by_id[vid]["simplified"], "pinyin": vocab_by_id[vid]["pinyinDisplay"], "vi": vocab_by_id[vid]["viMeaning"]}
        for vid in r_bp.get("reviewVocabIds", [])
        if vid in vocab_by_id
    ]
    grams_ctx = [
        {"id": gid, "pattern": gram_by_id[gid]["pattern"], "title": gram_by_id[gid]["title"]}
        for gid in r_bp.get("newGrammarIds", [])
        if gid in gram_by_id
    ]
    is_bridge = r_bp["unitKind"] == "level_bridge"
    role_desc = (
        f"ĐÂY LÀ BÀI CHUYỂN TIẾP / TỔNG KẾT CẤP ĐỘ HSK {lv} ({'hoàn thành toàn bộ HSK 1-6' if lv == 6 else f'chuyển tiếp từ HSK {lv} lên HSK {lv + 1}'})."
        if is_bridge else
        f"Đây là bài ÔN TẬP TÍCH LŨY chặng thuộc HSK {lv}, tổng hợp nhiều chủ đề đã học gần đây."
    )

    prompt_a = f"""Biên soạn PHẦN A (Tổng hợp, Ngữ pháp, Cụm thực dụng, Hội thoại, Nghe, Nói) cho đơn vị ôn tập/chuyển tiếp `{lid}` (HSK {lv}, unitKind=`{r_bp['unitKind']}`):
{role_desc}
Metadata blueprint: {json.dumps(r_bp, ensure_ascii=False)}
Các bài cốt lõi được tổng hợp: {json.dumps(covered_titles, ensure_ascii=False)}
Từ vựng ôn tập trọng tâm ({len(rev_ctx)} từ): {json.dumps(rev_ctx, ensure_ascii=False)}
Ngữ pháp liên kết: {json.dumps(grams_ctx, ensure_ascii=False)}

Yêu cầu Phần A:
- `topicId`: `"{r_bp.get('topicDomain', f'review-hsk-{lv}')}"`, `objectivesVi`: 2-3 mục tiêu ôn tập tổng hợp.
- `lectureSteps`: ôn nối mạng lưới từ vựng (từ dễ nhầm, họ từ/chữ), lỗi hay gặp, 4-5 ví dụ tổng hợp, nhiệm vụ thực tế.
- `grammarNotes`: nối lại các điểm ngữ pháp dễ nhầm trong chặng.
- `practicalPhrases`: 5-6 cụm giao tiếp tổng hợp đa tình huống.
- `dialogues`: 1-2 hội thoại tổng hợp đa tình huống, `roles` >= 2, `variationsVi`.
- `listeningSection`: `audioType: "tts"`, 4-5 câu nghe tổng hợp.
- `speakingSection`: 5-7 câu hỏi Speaking tổng hợp theo tình huống thực tế (không hỏi nghĩa từ, không bịa thông tin cá nhân).
{RULES}"""
    part_a = await safe_agent(agent, prompt_a, schema=LESSON_PART_A_SCHEMA, role=f"Review Part A {lid}", model="flash", retries=4, log_fn=log)

    dlg_summary = [{"titleVi": d.get("titleVi", ""), "lines": [ln.get("zh", "") for ln in d.get("lines", [])]} for d in part_a.get("dialogues", [])]
    min_rd = 80 if lv <= 2 else (140 if lv <= 4 else 220)
    prompt_b = f"""Biên soạn PHẦN B (Bài đọc tổng hợp, Viết & Drills đối chiếu) cho `{lid}` (HSK {lv}):
Từ vựng ôn tập ({len(rev_ctx)} từ): {json.dumps(rev_ctx, ensure_ascii=False)}
Ngữ pháp liên kết: {json.dumps(grams_ctx, ensure_ascii=False)}
Hội thoại ở Phần A (KHÔNG sao chép): {json.dumps(dlg_summary, ensure_ascii=False)}

Yêu cầu Phần B:
- `readingSection`: 1 đoạn đọc tổng hợp mạch lạc (>={min_rd} chữ Hán), tách biệt khỏi hội thoại, kết hợp nhiều chủ đề của các bài trước, đủ 3 câu hỏi đọc hiểu + `optionsMeta` + `evidenceQuoteZh/Pinyin/Vi` + `retellPromptVi`.
- `writingSection`: 2 bài viết tổng hợp kèm `sampleAnswers` (2-3 đáp án) + `geminiUltraPromptVi`.
- `guidedDrills` (3), `independentDrills` (3), `transferDrills` (3) tập trung phân biệt từ dễ nhầm & vận dụng tổng hợp (có đủ `promptPinyin`, `answerPinyin`, `answerVi`, `fullSentenceZh/Pinyin/Vi`, `optionsMeta`, `similarExample`).
{RULES}"""
    part_b = await safe_agent(agent, prompt_b, schema=LESSON_PART_B_SCHEMA, role=f"Review Part B {lid}", model="flash", retries=4, log_fn=log)

    draft = normalize_lesson({**part_a, **part_b}, r_bp)
    tmp_p = OUT_DIR / f"_tmp_{lid}.json"
    atomic_write(tmp_p, [draft])
    ok, msg = run_gate(tmp_p)
    if not ok:
        need_a = any(t in msg for t in (":d0", ":d1", ":d2", "DLG", "NO_DIALOGUES", "LISTENING", "SPEAKING", ":lst", ":spk"))
        need_b = any(t in msg for t in ("READING", "WRITING", ":rd#", "NO_READING", "gd-", "id-", "tr-", "rd-", "rq-", "wr-"))
        if not need_a and not need_b:
            need_a = need_b = True
        if need_a:
            part_a = await safe_agent(
                agent,
                f"Sửa lỗi validator cho Phần A `{lid}`:\n{msg[-1800:]}\nPhần A: {json.dumps(part_a, ensure_ascii=False)}\n{RULES}",
                schema=LESSON_PART_A_SCHEMA,
                role=f"Review Repair-A {lid}",
                model="flash",
                retries=4,
                log_fn=log,
            )
        if need_b:
            part_b = await safe_agent(
                agent,
                f"Sửa dứt điểm lỗi validator cho Phần B `{lid}`:\n{msg[-1800:]}\nPhần B: {json.dumps(part_b, ensure_ascii=False)}\n{RULES}",
                schema=LESSON_PART_B_SCHEMA,
                role=f"Review Repair-B {lid}",
                model="flash",
                retries=4,
                log_fn=log,
            )
        draft = normalize_lesson({**part_a, **part_b}, r_bp)
        atomic_write(tmp_p, [draft])
        ok2, msg2 = run_gate(tmp_p)
        if not ok2:
            if any(t in msg2 for t in (":d0", ":d1", ":d2", "DLG", "LISTENING", "SPEAKING", ":lst", ":spk")):
                part_a = await safe_agent(
                    agent,
                    f"Sửa dứt điểm lỗi Phần A `{lid}`:\n{msg2[-1800:]}\nPhần A: {json.dumps(part_a, ensure_ascii=False)}\n{RULES}",
                    schema=LESSON_PART_A_SCHEMA,
                    role=f"Review Repair-A2 {lid}",
                    model="flash",
                    retries=4,
                    log_fn=log,
                )
            else:
                part_b = await safe_agent(
                    agent,
                    f"Sửa dứt điểm lỗi Phần B `{lid}`:\n{msg2[-1800:]}\nPhần B: {json.dumps(part_b, ensure_ascii=False)}\n{RULES}",
                    schema=LESSON_PART_B_SCHEMA,
                    role=f"Review Repair-B2 {lid}",
                    model="flash",
                    retries=4,
                    log_fn=log,
                )
            draft = normalize_lesson({**part_a, **part_b}, r_bp)
            atomic_write(tmp_p, [draft])
            ok3, msg3 = run_gate(tmp_p)
            if not ok3:
                tmp_p.unlink(missing_ok=True)
                raise RuntimeError(f"Review unit {lid} failed gate:\n{msg3}")

    tmp_p.unlink(missing_ok=True)
    atomic_write(out_p, draft)
    return draft


phase(f"VC14 Reviews & Bridges: Authoring {len(review_units)} units")
results: list[dict[str, Any]] = []
for w in range(0, len(review_units), 16):
    wave = review_units[w : w + 16]
    log(f"Review Wave {w // 16 + 1}: {len(wave)} units")
    res = await parallel(wave, author_review_unit)
    results.extend(res)

chk_p = OUT_DIR / "_reviews_full_check.json"
atomic_write(chk_p, results)
ok_all, msg_all = run_gate(chk_p)
chk_p.unlink(missing_ok=True)
if not ok_all:
    raise RuntimeError(f"Review units batch check failed:\n{msg_all[:3000]}")

log(f"VC14 REVIEWS COMPLETE: {len(results)} review/bridge units validated.")
