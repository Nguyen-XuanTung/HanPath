"""
VC08-VC13 Pass B Workflow: Authors & Independently Reviews all Core 10-Section Lessons for a given HSK level (Args: {"level": 1..6}).
Uses a clean 2-part generation split (Part A: Presentation/Dialogues/Listening/Speaking, Part B: Reading/Writing/Drills)
so every JSON tool response stays compact and reliable, then runs Independent Auditor + Python Quality Gate.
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
_args = globals().get("args") or {}
LEVEL = int(_args.get("level", 1))
OUT_DIR = VC_CACHE / "lessons" / f"hsk{LEVEL}"
OUT_DIR.mkdir(parents=True, exist_ok=True)
VAL_SCRIPT = str(ROOT / "scripts" / "validate_vocab_curriculum.py")
PYTHON_EXE = r"C:\Python314\python.exe" if Path(r"C:\Python314\python.exe").exists() else (shutil.which("python") or sys.executable)

REVIEW_VERDICT_SCHEMA = {
    "type": "object",
    "required": ["approved", "partToFix", "issues"],
    "properties": {
        "approved": {"type": "boolean"},
        "partToFix": {"type": "string", "enum": ["none", "part_a", "part_b", "both"]},
        "issues": {"type": "array", "items": {"type": "string"}},
    },
}

READING_TARGETS = {
    1: "75-120",
    2: "115-190",
    3: "195-330",
    4: "310-510",
    5: "460-740",
    6: "620-960",
}


def run_gate(fp: Path) -> tuple[bool, str]:
    res = subprocess.run([PYTHON_EXE, VAL_SCRIPT, "--lesson-file", str(fp)], capture_output=True, text=True)
    return res.returncode == 0, (res.stdout + "\n" + res.stderr).strip()


bp = json.loads((DATA / "curriculum" / "blueprint.json").read_text(encoding="utf-8"))
vocab_base = json.loads((DATA / "vocab" / "hsk-all.json").read_text(encoding="utf-8"))
grammar_all = json.loads((DATA / "grammar" / "hsk1-6.json").read_text(encoding="utf-8"))

vocab_by_id: dict[str, dict[str, Any]] = {v["id"]: v for v in vocab_base}
vocab_dir = VC_CACHE / "vocab" / f"hsk{LEVEL}"
if vocab_dir.exists():
    for fp in sorted(vocab_dir.glob("batch_*.json")):
        for v in json.loads(fp.read_text(encoding="utf-8")):
            vocab_by_id[v["id"]] = v

gram_by_id = {g["id"]: g for g in grammar_all}

pilot_lessons: dict[str, dict[str, Any]] = {}
pilot_p = VC_CACHE / "pilot" / "pilot_lessons.json"
if pilot_p.exists():
    for pl in json.loads(pilot_p.read_text(encoding="utf-8")):
        pilot_lessons[pl["id"]] = pl

cores = [u for u in bp["units"] if u["hskLevel"] == LEVEL and u["unitKind"] == "core"]


async def author_lesson(l_bp: dict[str, Any]) -> dict[str, Any]:
    lid = l_bp["id"]
    out_p = OUT_DIR / f"{lid}.json"
    if out_p.exists():
        return json.loads(out_p.read_text(encoding="utf-8"))

    if lid in pilot_lessons:
        reused = normalize_lesson(pilot_lessons[lid], l_bp)
        atomic_write(out_p, reused)
        return reused

    words_ctx = [
        {
            "id": vid,
            "simplified": vocab_by_id[vid]["simplified"],
            "pinyin": vocab_by_id[vid]["pinyinDisplay"],
            "pos": vocab_by_id[vid].get("posVi", vocab_by_id[vid].get("pos", "")),
            "vi": vocab_by_id[vid]["viMeaning"],
        }
        for vid in l_bp["newVocabIds"]
        if vid in vocab_by_id
    ]
    grams_ctx = [
        {
            "id": gid,
            "pattern": gram_by_id[gid]["pattern"],
            "title": gram_by_id[gid]["title"],
            "meaning": gram_by_id[gid]["simpleMeaningVi"],
        }
        for gid in l_bp["newGrammarIds"]
        if gid in gram_by_id
    ]
    rev_ctx = [
        {"id": vid, "simplified": vocab_by_id[vid]["simplified"], "pinyin": vocab_by_id[vid]["pinyinDisplay"], "vi": vocab_by_id[vid]["viMeaning"]}
        for vid in l_bp["reviewVocabIds"]
        if vid in vocab_by_id
    ]
    rd_target = READING_TARGETS[LEVEL]
    genre_pool = {
        1: ["short_story", "chat_message", "diary", "introduction", "letter"],
        2: ["short_story", "diary", "chat_message", "email", "letter", "introduction"],
        3: ["short_story", "diary", "email", "notice", "letter", "culture"],
        4: ["short_story", "news_article", "email", "diary", "culture", "manual"],
        5: ["short_story", "news_article", "argumentative_essay", "popular_science", "culture", "diary"],
        6: ["argumentative_essay", "popular_science", "news_article", "short_story", "culture"],
    }[LEVEL]
    suggested_genre = genre_pool[(l_bp["order"] - 1) % len(genre_pool)]

    # Cache intermediate Part A so partial progress survives retries cleanly
    pa_p = OUT_DIR / f"_pa_{lid}.json"
    if pa_p.exists():
        part_a = json.loads(pa_p.read_text(encoding="utf-8"))
    else:
        prompt_a = f"""Biên soạn PHẦN A (Khởi động, Ngữ pháp, Cụm thực tế, Hội thoại, Nghe, Nói) cho bài học `{lid}` (HSK {LEVEL}):
Metadata blueprint: {json.dumps(l_bp, ensure_ascii=False)}
Từ vựng mới ({len(words_ctx)} từ): {json.dumps(words_ctx, ensure_ascii=False)}
Từ cũ ôn lại ({len(rev_ctx)} từ): {json.dumps(rev_ctx, ensure_ascii=False)}
Ngữ pháp liên kết: {json.dumps(grams_ctx, ensure_ascii=False)}

Yêu cầu Phần A:
1. `topicId`: `"{l_bp.get('topicDomain', f'topic-hsk-{LEVEL}')}"`, `objectivesVi`: 2-3 mục tiêu rõ ràng.
2. `lectureSteps`: ôn nhẹ (`warmUpReviewVi`), giải thích trọng tâm bằng tiếng Việt rõ ràng (`coreExplanationVi`), 4-5 ví dụ tiêu biểu dùng từ mới (`simpleExamples`), phân tích chữ & từ ghép nổi bật (`componentBreakdownVi`), 2-3 lỗi sai người Việt hay gặp (`commonMistakesVi`), nhiệm vụ thực tế (`realWorldTaskVi`).
3. `grammarNotes`: giải thích cách dùng ngữ pháp gắn với từ vựng bài.
4. `practicalPhrases`: 5-6 cụm giao tiếp thực tế.
5. `dialogues`: 2 hội thoại tình huống tự nhiên, độ dài lượt câu đa dạng 4-6 lượt, `roles` >= 2, `variationsVi` 2 biến thể giao tiếp.
6. `listeningSection`: `audioType: "tts"`, 5 câu luyện nghe hiểu (`word`, `sentence`, `dialogue_check`) kèm `options`, `optionsMeta` (`pinyin, vi, whyWrongVi`), `explanationVi`, `toneSandhiNoteVi` nếu có.
7. `speakingSection`: 6-8 câu hỏi Speaking thực tế theo chủ đề (không hỏi nghĩa từ, không bịa thông tin cá nhân người học; đánh dấu 1-2 câu `isAdvanced: true`), đủ `keywordHints`, `simpleModel`, `extendedModel`, `sentenceFrameZh/Pinyin/Vi`, `personalizeHintVi`.
{RULES}"""
        part_a = await safe_agent(agent, prompt_a, schema=LESSON_PART_A_SCHEMA, role=f"Lesson Part A {lid}", model="flash", retries=4, log_fn=log)
        atomic_write(pa_p, part_a)

    dlg_summary = [
        {"titleVi": d.get("titleVi", ""), "lines": [ln.get("zh", "") for ln in d.get("lines", [])]}
        for d in part_a.get("dialogues", [])
    ]

    pb_p = OUT_DIR / f"_pb_{lid}.json"
    if pb_p.exists():
        part_b = json.loads(pb_p.read_text(encoding="utf-8"))
    else:
        prompt_b = f"""Biên soạn PHẦN B (Bài đọc độc lập, Viết & Bài tập 3 tầng) cho bài học `{lid}` (HSK {LEVEL}):
Metadata blueprint: {json.dumps(l_bp, ensure_ascii=False)}
Từ vựng mới ({len(words_ctx)} từ): {json.dumps(words_ctx, ensure_ascii=False)}
Từ cũ ôn lại ({len(rev_ctx)} từ): {json.dumps(rev_ctx, ensure_ascii=False)}
Ngữ pháp liên kết: {json.dumps(grams_ctx, ensure_ascii=False)}
Hội thoại ở Phần A (TUYỆT ĐỐI KHÔNG sao chép sang bài đọc): {json.dumps(dlg_summary, ensure_ascii=False)}

Yêu cầu Phần B:
1. `readingSection`: MỘT BÀI ĐỌC ĐỘC LẬP (ưu tiên thể loại `{suggested_genre}`, HOÀN TOÀN TÁCH BIỆT khỏi hội thoại), dài khoảng {rd_target} chữ Hán, lồng ghép tự nhiên >= 40% số từ mới trong bài và từ ôn lại. Từng câu có `chunks`, `simpleZhGloss`, `supplementVocabNotes`, `grammarInContext`, 3 câu hỏi đọc hiểu (`detail`, `main_idea`, `inference`) đủ `optionsMeta` + `evidenceQuoteZh/Pinyin/Vi`, và `retellPromptVi`.
2. `writingSection`: 2 bài tập viết (`make_sentence` + `short_paragraph`/`experience`/`opinion`) đủ `sampleAnswers` (2-3 đáp án hợp lệ), `acceptedPatterns`, `rubricHintsVi`, `geminiUltraPromptVi`.
3. `guidedDrills` (3 câu), `independentDrills` (3 câu), `transferDrills` (2 câu): mỗi câu có đủ `promptPinyin` (nếu `promptZh` có chữ Hán), `answerPinyin`, `answerVi`, `fullSentenceZh/Pinyin/Vi`, `optionsMeta`, `similarExample`.
{RULES}"""
        part_b = await safe_agent(agent, prompt_b, schema=LESSON_PART_B_SCHEMA, role=f"Lesson Part B {lid}", model="flash", retries=4, log_fn=log)
        atomic_write(pb_p, part_b)

    final_item = normalize_lesson({**part_a, **part_b}, l_bp)
    tmp_p = OUT_DIR / f"_tmp_{lid}.json"
    atomic_write(tmp_p, [final_item])
    ok_gate, msg_gate = run_gate(tmp_p)

    # Compact audit summary (avoids huge 100KB echo)
    audit_payload = {
        "id": lid,
        "dialogues": final_item.get("dialogues", []),
        "speakingPrompts": [{"zh": p["zh"], "personalizeHintVi": p["personalizeHintVi"], "simpleModel": p["simpleModel"]} for p in final_item["speakingSection"]["prompts"]],
        "reading": {
            "genre": final_item["readingSection"]["genre"],
            "titleZh": final_item["readingSection"]["titleZh"],
            "charCount": final_item["readingSection"]["charCount"],
            "textZh": "".join(s["zh"] for s in final_item["readingSection"]["sentences"]),
        },
        "writing": final_item["writingSection"]["tasks"],
    }
    verdict = await safe_agent(
        agent,
        f"""Bạn là Independent Curriculum Auditor. Kiểm tra bài học `{lid}` (HSK {LEVEL}):
1. Bài đọc (`reading`) hoàn toàn ĐỘC LẬP với hội thoại, mạch lạc, đúng thể loại, có dùng tự nhiên các từ mới?
2. Hội thoại tự nhiên, không lặp template? Speaking không hỏi nghĩa từ và KHÔNG bịa thông tin cá nhân người học?
3. Tiếng Việt có dấu đầy đủ, không rác CEDICT, không emoji, không em/en dash, Pinyin chuẩn?
Kết quả Python Quality Gate: {'ĐẠT' if ok_gate else 'LỖI:\n' + msg_gate[-1500:]}
Dữ liệu kiểm tra: {json.dumps(audit_payload, ensure_ascii=False)}""",
        schema=REVIEW_VERDICT_SCHEMA,
        role=f"Lesson Auditor {lid}",
        model="flash",
        retries=4,
        log_fn=log,
    )

    if (not ok_gate) or (not verdict.get("approved", True)):
        pfix = verdict.get("partToFix", "both")
        issues_txt = "\n".join(verdict.get("issues", []))
        fix_b = (not ok_gate and any(t in msg_gate for t in ("READING", "WRITING", ":rd#", "NO_READING", "gd-", "id-", "tr-", "rd-", "rq-", "wr-"))) or pfix in ("part_b", "both")
        fix_a = (not ok_gate and any(t in msg_gate for t in (":d0", ":d1", ":d2", "DLG", "NO_DIALOGUES", "LISTENING", "SPEAKING", ":lst", ":spk"))) or pfix in ("part_a", "both")
        if fix_a:
            part_a = await safe_agent(
                agent,
                f"Sửa lỗi Phần A cho `{lid}`:\nPython Gate: {msg_gate[-1200:] if not ok_gate else 'OK'}\nAuditor: {issues_txt}\nPhần A hiện tại: {json.dumps(part_a, ensure_ascii=False)}\n{RULES}",
                schema=LESSON_PART_A_SCHEMA,
                role=f"Lesson Repair-A {lid}",
                model="flash",
                retries=4,
                log_fn=log,
            )
        if fix_b or not fix_a:
            part_b = await safe_agent(
                agent,
                f"Sửa lỗi Phần B cho `{lid}`:\nPython Gate: {msg_gate[-1200:] if not ok_gate else 'OK'}\nAuditor: {issues_txt}\nTừ mới: {json.dumps(words_ctx, ensure_ascii=False)}\nPhần B hiện tại: {json.dumps(part_b, ensure_ascii=False)}\n{RULES}",
                schema=LESSON_PART_B_SCHEMA,
                role=f"Lesson Repair-B {lid}",
                model="flash",
                retries=4,
                log_fn=log,
            )
        final_item = normalize_lesson({**part_a, **part_b}, l_bp)
        atomic_write(tmp_p, [final_item])
        ok2, msg2 = run_gate(tmp_p)
        if not ok2:
            need_a2 = any(t in msg2 for t in (":d0", ":d1", ":d2", "DLG", "NO_DIALOGUES", "LISTENING", "SPEAKING", ":lst", ":spk"))
            need_b2 = any(t in msg2 for t in ("READING", "WRITING", ":rd#", "NO_READING", "gd-", "id-", "tr-", "rd-", "rq-", "wr-"))
            if not need_a2 and not need_b2:
                need_a2 = need_b2 = True
            if need_a2:
                part_a = await safe_agent(
                    agent,
                    f"Sửa dứt điểm lỗi còn sót lại cho Phần A `{lid}`:\n{msg2[-1800:]}\nPhần A: {json.dumps(part_a, ensure_ascii=False)}\n{RULES}",
                    schema=LESSON_PART_A_SCHEMA,
                    role=f"Lesson Repair-A2 {lid}",
                    model="flash",
                    retries=4,
                    log_fn=log,
                )
            if need_b2:
                part_b = await safe_agent(
                    agent,
                    f"Sửa dứt điểm lỗi còn sót lại cho Phần B `{lid}`:\n{msg2[-1800:]}\nPhần B: {json.dumps(part_b, ensure_ascii=False)}\n{RULES}",
                    schema=LESSON_PART_B_SCHEMA,
                    role=f"Lesson Repair-B2 {lid}",
                    model="flash",
                    retries=4,
                    log_fn=log,
                )
            final_item = normalize_lesson({**part_a, **part_b}, l_bp)
            atomic_write(tmp_p, [final_item])
            ok3, msg3 = run_gate(tmp_p)
            if not ok3:
                tmp_p.unlink(missing_ok=True)
                raise RuntimeError(f"Lesson {lid} failed gate after repair:\n{msg3}")

    tmp_p.unlink(missing_ok=True)
    pa_p.unlink(missing_ok=True)
    pb_p.unlink(missing_ok=True)
    atomic_write(out_p, final_item)
    return final_item


phase(f"VC08-13 Lessons HSK {LEVEL}: {len(cores)} core 10-section units")
authored_all: list[dict[str, Any]] = []
for w in range(0, len(cores), 16):
    wave = cores[w : w + 16]
    log(f"HSK {LEVEL} Lessons Wave {w // 16 + 1}: {len(wave)} lessons")
    res = await parallel(wave, author_lesson)
    authored_all.extend(res)

chk_p = OUT_DIR / f"_level_{LEVEL}_lessons_check.json"
atomic_write(chk_p, authored_all)
ok_lv, msg_lv = run_gate(chk_p)
chk_p.unlink(missing_ok=True)
if not ok_lv:
    raise RuntimeError(f"HSK {LEVEL} full level lesson gate failed:\n{msg_lv[:3000]}")

log(f"VC LESSONS HSK {LEVEL} COMPLETE: {len(authored_all)} core lessons passed 100%.")
