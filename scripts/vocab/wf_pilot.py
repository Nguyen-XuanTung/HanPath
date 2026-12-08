"""
VC05 Quality Pilot Workflow (HSK 1-6 Representative Sample):
Authors and independently validates:
  1. Pilot Hanzi breakdowns (~110-130 chars from 6 representative HSK 1-6 lessons + benchmark chars)
  2. Pilot Vocab dossiers (~110 words from those 6 lessons)
  3. 6 Full 10-Section Pilot Lessons (1 per HSK 1..6)
Saves cleanly under .cache/vc_batches/pilot/ and runs strict Python Quality Gate.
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
    HANZI_ARRAY_SCHEMA,
    LESSON_PART_A_SCHEMA,
    LESSON_PART_B_SCHEMA,
    RULES,
    VOCAB_ARRAY_SCHEMA,
    atomic_write,
    normalize_hanzi,
    normalize_lesson,
    normalize_vocab,
    safe_agent,
)

DATA = ROOT / "public" / "data"
PILOT_DIR = ROOT / ".cache" / "vc_batches" / "pilot"
PILOT_DIR.mkdir(parents=True, exist_ok=True)
VAL_SCRIPT = str(ROOT / "scripts" / "validate_vocab_curriculum.py")
PYTHON_EXE = r"C:\Python314\python.exe" if Path(r"C:\Python314\python.exe").exists() else (shutil.which("python") or sys.executable)


def run_gate(flag: str, path: Path) -> tuple[bool, str]:
    res = subprocess.run([PYTHON_EXE, VAL_SCRIPT, flag, str(path)], capture_output=True, text=True)
    return res.returncode == 0, (res.stdout + "\n" + res.stderr).strip()


bp = json.loads((DATA / "curriculum" / "blueprint.json").read_text(encoding="utf-8"))
vocab_all = json.loads((DATA / "vocab" / "hsk-all.json").read_text(encoding="utf-8"))
base_meta = json.loads((ROOT / ".cache" / "vc_batches" / "baseline_vocab_meta.json").read_text(encoding="utf-8"))
homograph_data = json.loads((ROOT / ".cache" / "vc_batches" / "homograph_audit.json").read_text(encoding="utf-8"))
hanzi_seeds = json.loads((ROOT / ".cache" / "vc_batches" / "hanzi_seeds.json").read_text(encoding="utf-8"))
grammar_all = json.loads((DATA / "grammar" / "hsk1-6.json").read_text(encoding="utf-8"))

vocab_by_id = {v["id"]: v for v in vocab_all}
seed_by_ch = {h["char"]: h for h in hanzi_seeds}
gram_by_id = {g["id"]: g for g in grammar_all}
homo_forms = {g["simplified"]: g for g in homograph_data if isinstance(g, dict) and g.get("simplified")} if isinstance(homograph_data, list) else {}

pilot_lessons_bp: list[dict[str, Any]] = []
for lv in range(1, 7):
    cores = [u for u in bp["units"] if u["hskLevel"] == lv and u["unitKind"] == "core"]
    pick = cores[min(5, len(cores) - 1)]
    pilot_lessons_bp.append(pick)

pilot_vids = [vid for u in pilot_lessons_bp for vid in u["newVocabIds"]]
pilot_chars = sorted({ch for vid in pilot_vids for ch in vocab_by_id[vid]["simplified"] if ch in seed_by_ch})
for must_ch in ("妈", "休", "林", "困", "清", "晴", "请", "情", "睛", "电", "学", "一", "二", "十"):
    if must_ch in seed_by_ch and must_ch not in pilot_chars:
        pilot_chars.append(must_ch)

phase(f"VC05 Pilot Step 1: Author & Review {len(pilot_chars)} Pilot Hanzi")
hanzi_chunks = [pilot_chars[i : i + 25] for i in range(0, len(pilot_chars), 25)]


async def author_hanzi_chunk(idx: int, chars: list[str]) -> list[dict[str, Any]]:
    out_p = PILOT_DIR / f"hanzi_{idx:02d}.json"
    if out_p.exists():
        return json.loads(out_p.read_text(encoding="utf-8"))
    seeds_in = [seed_by_ch[c] for c in chars]
    prompt = f"""Biên soạn phân tích cấu tạo và mẹo ghi nhớ cho {len(seeds_in)} chữ Hán (Pilot VC05):
{json.dumps(seeds_in, ensure_ascii=False)}

Yêu cầu:
- Giữ chính xác `char, traditional, recognitionLevel, writingLevel, pinyin, strokeCount, decomposition, etymologyType, semanticComponent, phoneticComponent, vocabIds, radical, radicalMeaningVi, structureType`.
- `components`: phân tách từng thành phần kèm `role` (`radical`, `semantic`, `phonetic`, `structural`), `meaningVi`, `pinyin`.
- `attestedAnalysis`: mô tả khách quan kết cấu và vai trò từng thành phần (với hình thanh, ghi rõ gợi âm chỉ phản ánh cách đọc lịch sử, có thể khác âm/thanh điệu hiện đại). Không gọi mọi thành phần là bộ thủ.
- `etymologyNoteVi` & `etymologyConfidence`: chỉ ghi chú từ nguyên khi có căn cứ từ dữ liệu nguồn (`verified_source`); nếu dựa trên kết cấu chữ hiện đại chọn `modern_structure_only` và đặt `etymologyNoteVi: null` nếu không chắc chắn.
- `pedagogicalMnemonic` & `mnemonicKind`: câu chuyện liên tưởng sinh động dễ nhớ (ví dụ 妈: 女 phụ nữ + 马 ngựa, mẹ chăm chỉ vất vả như ngựa; 休: 亻 người + 木 cây, người tựa cây nghỉ ngơi; 困: 囗 khung tường + 木 cây, cây bị vây quanh mắc kẹt). Nếu chữ quá đơn giản (一, 二, 十...) mà đặt chuyện gượng ép hơn mặt chữ thì đặt `mnemonicKind: "none"` và `pedagogicalMnemonic: ""`.
- `modernSenseNoteVi`: giải thích riêng nếu nghĩa hiện đại mở rộng xa mẹo nhớ (ví dụ 困 còn nghĩa buồn ngủ, khốn khó).
- `confusableDetails`: 1-3 chữ Hán ĐƠN (đúng 1 ký tự chữ Hán) dễ nhầm kèm giải thích khác biệt nét/bộ thủ; nếu không có để `[]`.
{RULES}"""
    draft = await safe_agent(agent, prompt, schema=HANZI_ARRAY_SCHEMA, role=f"Pilot Hanzi Author #{idx}", model="flash", log_fn=log)
    normed = [normalize_hanzi(x, seed_by_ch[x["char"]]) if x.get("char") in seed_by_ch else x for x in draft]
    tmp = PILOT_DIR / f"_tmp_h_{idx}.json"
    atomic_write(tmp, normed)
    ok, msg = run_gate("--hanzi-file", tmp)
    review = await safe_agent(
        agent,
        f"""Kiểm định độc lập {len(normed)} chữ Hán (sửa mọi lỗi validator nếu có, không tự bịa từ nguyên, không đánh đồng bộ thủ với thành phần gợi âm):
{'' if ok else 'LỖI VALIDATOR:\n' + msg[-1800:]}
Dữ liệu: {json.dumps(normed, ensure_ascii=False)}
{RULES}""",
        schema=HANZI_ARRAY_SCHEMA,
        role=f"Pilot Hanzi Reviewer #{idx}",
        model="flash",
        log_fn=log,
    )
    final_items = [normalize_hanzi(x, seed_by_ch[x["char"]]) if x.get("char") in seed_by_ch else x for x in review]
    atomic_write(tmp, final_items)
    ok2, msg2 = run_gate("--hanzi-file", tmp)
    if not ok2:
        repaired = await safe_agent(
            agent,
            f"""Sửa dứt điểm các lỗi validator sau cho {len(final_items)} chữ Hán:
{msg2[-2000:]}
Dữ liệu: {json.dumps(final_items, ensure_ascii=False)}
{RULES}""",
            schema=HANZI_ARRAY_SCHEMA,
            role=f"Pilot Hanzi Repair #{idx}",
            model="flash",
            log_fn=log,
        )
        final_items = [normalize_hanzi(x, seed_by_ch[x["char"]]) if x.get("char") in seed_by_ch else x for x in repaired]
        atomic_write(tmp, final_items)
        ok3, msg3 = run_gate("--hanzi-file", tmp)
        if not ok3:
            tmp.unlink(missing_ok=True)
            raise RuntimeError(f"Pilot hanzi chunk {idx} failed:\n{msg3}")
    tmp.unlink(missing_ok=True)
    atomic_write(out_p, final_items)
    return final_items


hz_res = await parallel(list(enumerate(hanzi_chunks, 1)), lambda t: author_hanzi_chunk(t[0], t[1]))
pilot_hanzi = [item for sub in hz_res for item in sub]
atomic_write(PILOT_DIR / "pilot_hanzi.json", pilot_hanzi)

phase(f"VC05 Pilot Step 2: Author & Review {len(pilot_vids)} Pilot Vocab")


async def author_vocab_for_lesson(l_bp: dict[str, Any]) -> list[dict[str, Any]]:
    lid = l_bp["id"]
    out_p = PILOT_DIR / f"vocab_{lid}.json"
    if out_p.exists():
        return json.loads(out_p.read_text(encoding="utf-8"))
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
            "lessonTheme": l_bp["titleVi"],
        }
        for vid in l_bp["newVocabIds"]
        for v in [vocab_by_id[vid]]
    ]
    homo_notes = [
        f"- {w['simplified']} ({w['id']}, pos={w['pos']} {w['posVi']}, pinyin={w['pinyinDisplay']}): chú ý tách đúng nghĩa theo từ loại."
        for w in words_in
        if w["simplified"] in homo_forms
    ]
    homo_block = ("\nCẢNH BÁO TỪ ĐỒNG HÌNH:\n" + "\n".join(homo_notes)) if homo_notes else ""
    prompt = f"""Biên soạn hồ sơ từ vựng chuyên sâu cho {len(words_in)} từ thuộc bài {lid} ({l_bp['titleVi']}, HSK {l_bp['hskLevel']}):
{json.dumps(words_in, ensure_ascii=False)}
{homo_block}

Yêu cầu cho MỖI từ:
- Giữ nguyên `id, hskLevel, simplified, traditional, pinyinDisplay, pos, posVi, lessonId`.
- `viMeaning`: hiệu đính nghĩa tiếng Việt CHÍNH XÁC theo đúng từ loại `pos` (đặc biệt cẩn thận từ đồng hình như 别, 会, 只, 本, 点, 喂).
- `compoundAnalysis`: phân tích ghép chữ có ích (chỉ tách từng chữ khi nghĩa suy ra hợp lý như 电脑, 图书馆; với từ 1 chữ dùng `kind: "single_char"`; với từ không suy trực tiếp được như 东西/小心/马虎 dùng `idiomatic` hoặc `semi_compositional`, giải thích nghĩa toàn từ trước rồi mới nói liên tưởng).
- `memoryTipVi`: mẹo ghi nhớ ngắn gọn sắc nét.
- `usageDetails`: lượng từ hay đi kèm (`measureWords`), vị trí trong câu, sắc thái, văn nói vs văn viết.
- `collocations`: 3-4 cụm kết hợp tự nhiên (`喜欢看书`, `听音乐`...) và `collocationItems` có đầy đủ `zh, pinyin, vi`.
- `examples`: ĐÚNG 3 câu ví dụ riêng biệt có chứa từ mục tiêu:
  1. `simple`: câu ngắn dễ hiểu để nắm nghĩa.
  2. `conversational`: câu giao tiếp thực tế.
  3. `extended`: câu mở rộng giàu ngữ cảnh (đặt `isExtendedKnowledge: true` nếu có từ vượt cấp và ghi `vocabNotes`).
- `nearSynonyms`, `antonyms`, `commonMistake` cụ thể (không chung chung).
{RULES}"""
    draft = await safe_agent(agent, prompt, schema=VOCAB_ARRAY_SCHEMA, role=f"Pilot Vocab Author {lid}", model="flash", log_fn=log)
    normed = [normalize_vocab(x, {**base_meta[x["id"]], "id": x["id"], "lessonId": lid}) if x.get("id") in base_meta else x for x in draft]
    tmp = PILOT_DIR / f"_tmp_v_{lid}.json"
    atomic_write(tmp, normed)
    ok, msg = run_gate("--vocab-file", tmp)
    review = await safe_agent(
        agent,
        f"""Kiểm định độc lập {len(normed)} từ vựng bài {lid} (sửa nếu thiếu từ mục tiêu trong ví dụ, trùng mẫu câu đổi ngôi, sai pinyin/đa âm, sai từ loại đồng hình):
{'' if ok else 'LỖI VALIDATOR:\n' + msg[-1800:]}
Dữ liệu: {json.dumps(normed, ensure_ascii=False)}
{RULES}""",
        schema=VOCAB_ARRAY_SCHEMA,
        role=f"Pilot Vocab Reviewer {lid}",
        model="flash",
        log_fn=log,
    )
    final_items = [normalize_vocab(x, {**base_meta[x["id"]], "id": x["id"], "lessonId": lid}) if x.get("id") in base_meta else x for x in review]
    atomic_write(tmp, final_items)
    ok2, msg2 = run_gate("--vocab-file", tmp)
    if not ok2:
        repaired = await safe_agent(
            agent,
            f"""Sửa dứt điểm các lỗi validator sau cho {len(final_items)} từ bài {lid}:
{msg2[-2000:]}
Dữ liệu: {json.dumps(final_items, ensure_ascii=False)}
{RULES}""",
            schema=VOCAB_ARRAY_SCHEMA,
            role=f"Pilot Vocab Repair {lid}",
            model="flash",
            log_fn=log,
        )
        final_items = [normalize_vocab(x, {**base_meta[x["id"]], "id": x["id"], "lessonId": lid}) if x.get("id") in base_meta else x for x in repaired]
        atomic_write(tmp, final_items)
        ok3, msg3 = run_gate("--vocab-file", tmp)
        if not ok3:
            tmp.unlink(missing_ok=True)
            raise RuntimeError(f"Pilot vocab {lid} failed:\n{msg3}")
    tmp.unlink(missing_ok=True)
    atomic_write(out_p, final_items)
    return final_items


vb_res = await parallel(pilot_lessons_bp, author_vocab_for_lesson)
pilot_vocab = [item for sub in vb_res for item in sub]
atomic_write(PILOT_DIR / "pilot_vocab.json", pilot_vocab)
pilot_vocab_by_id = {v["id"]: v for v in pilot_vocab}

phase("VC05 Pilot Step 3: Author & Review 6 Complete 10-Section Pilot Lessons (HSK 1-6)")


async def author_pilot_lesson(l_bp: dict[str, Any]) -> dict[str, Any]:
    lid = l_bp["id"]
    out_p = PILOT_DIR / f"lesson_{lid}.json"
    if out_p.exists():
        return json.loads(out_p.read_text(encoding="utf-8"))
    lv = l_bp["hskLevel"]
    words_ctx = [
        {
            "id": vid,
            "simplified": pilot_vocab_by_id[vid]["simplified"],
            "pinyin": pilot_vocab_by_id[vid]["pinyinDisplay"],
            "vi": pilot_vocab_by_id[vid]["viMeaning"],
        }
        for vid in l_bp["newVocabIds"]
    ]
    grams_ctx = [
        {"id": gid, "pattern": gram_by_id[gid]["pattern"], "title": gram_by_id[gid]["title"]}
        for gid in l_bp["newGrammarIds"]
        if gid in gram_by_id
    ]
    rev_ctx = [
        {"id": vid, "simplified": vocab_by_id[vid]["simplified"], "pinyin": vocab_by_id[vid]["pinyinDisplay"], "vi": vocab_by_id[vid]["viMeaning"]}
        for vid in l_bp["reviewVocabIds"]
        if vid in vocab_by_id
    ]
    rd_target = {1: "75-115", 2: "115-185", 3: "195-320", 4: "310-500", 5: "460-720", 6: "620-950"}[lv]
    pa_p = PILOT_DIR / f"_pa_{lid}.json"
    if pa_p.exists():
        part_a = json.loads(pa_p.read_text(encoding="utf-8"))
    else:
        prompt_a = f"""Biên soạn PHẦN A (Khởi động, Ngữ pháp, Cụm thực dụng, Hội thoại, Nghe, Nói) cho bài học mẫu `{lid}` (HSK {lv}):
Metadata blueprint: {json.dumps(l_bp, ensure_ascii=False)}
Từ vựng mới chính ({len(words_ctx)} từ): {json.dumps(words_ctx, ensure_ascii=False)}
Từ cũ ôn lại: {json.dumps(rev_ctx, ensure_ascii=False)}
Ngữ pháp liên kết: {json.dumps(grams_ctx, ensure_ascii=False)}

Yêu cầu Phần A:
1. `topicId`: dùng `"{l_bp.get('topicDomain', f'topic-hsk-{lv}')}"`, `objectivesVi`: 2-3 mục tiêu rõ ràng.
2. `lectureSteps`: giải thích rõ ràng bằng tiếng Việt, 4-5 ví dụ đơn giản chuẩn pinyin/Việt, phân tích kết cấu chữ & từ ghép tiêu biểu, lỗi thường gặp, nhiệm vụ thực tế.
3. `grammarNotes`: giải thích cách dùng ngữ pháp của bài gắn với chính từ vựng trong bài.
4. `practicalPhrases`: 5-6 cụm giao tiếp thực dụng kết hợp từ mới vừa học.
5. `dialogues`: 2 hội thoại có tình huống rõ ràng, `roles` >= 2 vai, độ dài tự nhiên 4-6 lượt, `variationsVi` 2 biến thể giao tiếp.
6. `listeningSection`: `audioType: "tts"`, 5 bài nghe hiểu (nghe từ, nghe câu, nghe đoạn ngắn) có câu hỏi + `optionsMeta` + ghi chú biến điệu (`toneSandhiNoteVi`) nếu có.
7. `speakingSection`: 6-8 câu hỏi Speaking thực tế theo chủ đề (không hỏi nghĩa từ vựng), có `keywordHints`, `simpleModel`, `extendedModel`, `sentenceFrameZh/Pinyin/Vi` và `personalizeHintVi` (KHÔNG bịa thông tin cá nhân người học). Đánh dấu `isAdvanced: true` cho 1-2 câu mở rộng.
{RULES}"""
        part_a = await safe_agent(agent, prompt_a, schema=LESSON_PART_A_SCHEMA, role=f"Pilot Lesson Part A {lid}", model="flash", retries=4, log_fn=log)
        atomic_write(pa_p, part_a)

    dlg_summary = [
        {"titleVi": d.get("titleVi", ""), "lines": [ln.get("zh", "") for ln in d.get("lines", [])]}
        for d in part_a.get("dialogues", [])
    ]
    pb_p = PILOT_DIR / f"_pb_{lid}.json"
    if pb_p.exists():
        part_b = json.loads(pb_p.read_text(encoding="utf-8"))
    else:
        prompt_b = f"""Biên soạn PHẦN B (Bài đọc độc lập, Viết & Bài tập 3 tầng) cho bài học mẫu `{lid}` (HSK {lv}):
Metadata blueprint: {json.dumps(l_bp, ensure_ascii=False)}
Từ vựng mới chính ({len(words_ctx)} từ): {json.dumps(words_ctx, ensure_ascii=False)}
Từ cũ ôn lại: {json.dumps(rev_ctx, ensure_ascii=False)}
Ngữ pháp liên kết: {json.dumps(grams_ctx, ensure_ascii=False)}
Hội thoại ở Phần A (TUYỆT ĐỐI KHÔNG sao chép sang bài đọc): {json.dumps(dlg_summary, ensure_ascii=False)}

Yêu cầu Phần B:
1. `readingSection`: MỘT ĐOẠN VĂN / CÂU CHUYỆN ĐỘC LẬP hoàn chỉnh (KHÔNG sao chép hội thoại!), độ dài khoảng {rd_target} chữ Hán, lồng ghép tự nhiên >= 40% số từ mới trong bài và từ ôn lại. Mỗi câu có `chunks`, `simpleZhGloss`, `supplementVocabNotes`, `grammarInContext`, 3 câu hỏi đọc hiểu (`detail`, `main_idea`, `inference`) có `optionsMeta` & `evidenceQuoteZh/Pinyin/Vi`, và `retellPromptVi`.
2. `writingSection`: 2 bài tập viết (`make_sentence` + `short_paragraph`/`experience`/`opinion`) có `sampleAnswers` (2-3 đáp án hợp lệ), `acceptedPatterns`, `rubricHintsVi`, `geminiUltraPromptVi`.
3. `guidedDrills` (3 bài), `independentDrills` (3 bài), `transferDrills` (2 bài): MỖI bài tập PHẢI có đủ `promptPinyin`, `answerPinyin`, `answerVi`, `fullSentenceZh/Pinyin/Vi`, `optionsMeta`, `similarExample`.
{RULES}"""
        part_b = await safe_agent(agent, prompt_b, schema=LESSON_PART_B_SCHEMA, role=f"Pilot Lesson Part B {lid}", model="flash", retries=4, log_fn=log)
        atomic_write(pb_p, part_b)

    final_item = normalize_lesson({**part_a, **part_b}, l_bp)
    tmp = PILOT_DIR / f"_tmp_l_{lid}.json"
    atomic_write(tmp, [final_item])
    ok, msg = run_gate("--lesson-file", tmp)
    def _repair_targets(err_msg: str) -> tuple[bool, bool]:
        need_a = any(t in err_msg for t in (":d0", ":d1", ":d2", "DLG", "NO_DIALOGUES", "LISTENING", "SPEAKING", ":lst", ":spk"))
        need_b = any(t in err_msg for t in ("READING", "WRITING", ":rd#", "NO_READING", "gd-", "id-", "tr-", "rd-", "rq-", "wr-"))
        if not need_a and not need_b:
            return True, True
        return need_a, need_b

    if not ok:
        need_a, need_b = _repair_targets(msg)
        if need_a:
            part_a = await safe_agent(
                agent,
                f"Sửa dứt điểm lỗi Phần A cho `{lid}`:\n{msg[-2000:]}\nPhần A: {json.dumps(part_a, ensure_ascii=False)}\n{RULES}",
                schema=LESSON_PART_A_SCHEMA,
                role=f"Pilot Lesson Repair-A {lid}",
                model="flash",
                retries=4,
                log_fn=log,
            )
        if need_b:
            part_b = await safe_agent(
                agent,
                f"Sửa dứt điểm lỗi Phần B cho `{lid}`:\n{msg[-2000:]}\nPhần B: {json.dumps(part_b, ensure_ascii=False)}\n{RULES}",
                schema=LESSON_PART_B_SCHEMA,
                role=f"Pilot Lesson Repair-B {lid}",
                model="flash",
                retries=4,
                log_fn=log,
            )
        final_item = normalize_lesson({**part_a, **part_b}, l_bp)
        atomic_write(tmp, [final_item])
        ok2, msg2 = run_gate("--lesson-file", tmp)
        if not ok2:
            need_a2, need_b2 = _repair_targets(msg2)
            if need_a2:
                part_a = await safe_agent(
                    agent,
                    f"Sửa dứt điểm lỗi còn lại Phần A cho `{lid}`:\n{msg2[-2000:]}\nPhần A: {json.dumps(part_a, ensure_ascii=False)}\n{RULES}",
                    schema=LESSON_PART_A_SCHEMA,
                    role=f"Pilot Lesson Repair-A2 {lid}",
                    model="flash",
                    retries=4,
                    log_fn=log,
                )
            if need_b2:
                part_b = await safe_agent(
                    agent,
                    f"Sửa dứt điểm lỗi còn lại Phần B cho `{lid}`:\n{msg2[-2000:]}\nPhần B: {json.dumps(part_b, ensure_ascii=False)}\n{RULES}",
                    schema=LESSON_PART_B_SCHEMA,
                    role=f"Pilot Lesson Repair-B2 {lid}",
                    model="flash",
                    retries=4,
                    log_fn=log,
                )
            final_item = normalize_lesson({**part_a, **part_b}, l_bp)
            atomic_write(tmp, [final_item])
            ok3, msg3 = run_gate("--lesson-file", tmp)
            if not ok3:
                tmp.unlink(missing_ok=True)
                raise RuntimeError(f"Pilot lesson {lid} failed:\n{msg3}")
    tmp.unlink(missing_ok=True)
    pa_p.unlink(missing_ok=True)
    pb_p.unlink(missing_ok=True)
    atomic_write(out_p, final_item)
    return final_item


pilot_lessons = await parallel(pilot_lessons_bp, author_pilot_lesson)
atomic_write(PILOT_DIR / "pilot_lessons.json", pilot_lessons)
log(f"VC05 PILOT COMPLETE: {len(pilot_hanzi)} Hanzi, {len(pilot_vocab)} Vocab, {len(pilot_lessons)} full 10-section lessons PASSED 100%.")
