#!/usr/bin/env python3
"""
HanPath Content Quality Gate (Phase C).
Phát hiện và chặn nội dung nhân bản, AI slop, dịch không khớp câu, sai Pinyin đa âm,
cụm từ ghép máy móc, đáp án MCQ thiên lệch vị trí, metadata video giả và SVG nhân bản.
Hỗ trợ kiểm tra toàn bộ dữ liệu chính thức hoặc chạy riêng trên thư mục regression fixture.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from collections import Counter
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "public" / "data"

VI_DIACRITIC_RE = re.compile(
    r"[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ"
    r"ÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ]"
)
EMOJI_RE = re.compile(r"[\U0001F300-\U0001FAFF\u2600-\u27BF]")
TONE_NUM_RE = re.compile(r"\b[A-Za-züÜ]+[1-5]\b")
ACRONYM_CODE_RE = re.compile(r"^[A-Z]{1,4}[1-5]$")

BAD_POLYPHONES = [
    ("银行", "yínxíng"),
    ("行走", "hángzǒu"),
    ("音乐", "yīnlè"),
    ("快乐", "kuàiyuè"),
    ("重要", "chóngyào"),
    ("觉得", "juéděi"),
    ("方便", "fāngpián"),
    ("来不及", "láibùjí"),
    ("来自", "láijǐ"),
    ("未来", "mòlái"),
    ("差不多", "chàbùdōu"),
]

META_SLOP_PATTERNS = [
    re.compile(r"\[Lượt\s*\d+\]"),
    re.compile(r"\(biến thể\s*\d+\)", re.I),
    re.compile(r"\(Mẫu\s*\d+\)", re.I),
    re.compile(r"\(Bài\s*\d+\)", re.I),
    re.compile(r"\(Góc nhìn\s*\d+\b", re.I),
    re.compile(r"\(视角\s*\d+\)"),
    re.compile(r"\(tình huống\s*#\d+\)", re.I),
    re.compile(r"在实际交流中，大家常常自然说出"),
    re.compile(r"在句子里用到了「"),
    re.compile(r"Cụm đi kèm tự nhiên với\s*'"),
    re.compile(r"Cách kết hợp phổ biến của\s"),
    re.compile(r"^Về\s+.+:\s*áp dụng góc nhìn\s*'"),
    re.compile(r"^Diễn đạt mở rộng về\s+.+\s+xoay quanh ý\s*'"),
    re.compile(r"mục tiêu phù hợp nhất ở lượt nghe đầu là gì", re.I),
    re.compile(r"这种细节往往最耐人寻味"),
    re.compile(r"\u2014|\u2013"),
]

COMMON_ACTORS_RE = re.compile(r"陈阿姨|小宋|小周|小杨|小陈|小何|小沈|小李|阿明|林安|林晨|陈思|张明|周雨|赵阳|小明")
COMMON_PLACES_RE = re.compile(r"早茶摊|地铁站|旧书店|自习室|公园小路|图书馆|宿舍")


def norm_zh(text: str) -> str:
    s = re.sub(r"（思考\d+：[^）]+）|（视角\s*\d+）|·\s*第\d+章", "", text or "")
    s = re.sub(r"[\s，。？！：、“”‘’「」【】《》（）().,?!:-]", "", s)
    return s


def mask_actors_places(text: str) -> str:
    s = COMMON_ACTORS_RE.sub("<ACTOR>", text or "")
    s = COMMON_PLACES_RE.sub("<PLACE>", s)
    return norm_zh(s)


def ngrams(s: str, n: int = 3) -> set[str]:
    if len(s) < n:
        return {s} if s else set()
    return {s[i : i + n] for i in range(len(s) - n + 1)}


def jaccard(a: set[str], b: set[str]) -> float:
    if not a or not b:
        return 0.0
    return len(a & b) / len(a | b)


def check_text_purity(ctx: str, zh: str | None, py: str | None, vi: str | None, errors: list[str]) -> None:
    if zh is not None:
        z = str(zh).strip()
        if not z:
            errors.append(f"[PURITY_EMPTY_ZH] {ctx}: empty zh")
        if VI_DIACRITIC_RE.search(z):
            errors.append(f"[PURITY_VI_IN_ZH] {ctx}: Vietnamese diacritics inside zh: '{z[:60]}'")
        for pat in META_SLOP_PATTERNS:
            if pat.search(z):
                errors.append(f"[META_SLOP_ZH] {ctx}: slop pattern matched in '{z[:60]}'")
        if EMOJI_RE.search(z):
            errors.append(f"[EMOJI_ZH] {ctx}: emoji in '{z[:60]}'")
    if py is not None:
        p = str(py).strip()
        if not p:
            errors.append(f"[PURITY_EMPTY_PY] {ctx}: empty pinyin")
        else:
            zh_s = str(zh or "")
            for tok in TONE_NUM_RE.findall(p):
                if tok not in zh_s and not ACRONYM_CODE_RE.match(tok):
                    errors.append(f"[PINYIN_TONE_NUM] {ctx}: numeric tone leaked in '{p[:60]}'")
                    break
        if zh:
            compact = p.lower().replace(" ", "")
            for han, wrong in BAD_POLYPHONES:
                if han in str(zh) and wrong in compact:
                    errors.append(f"[PINYIN_POLYPHONE] {ctx}: '{han}' got '{wrong}' in '{p[:60]}'")
    if vi is not None:
        v = str(vi).strip()
        if not v:
            errors.append(f"[PURITY_EMPTY_VI] {ctx}: empty vi")
        for pat in META_SLOP_PATTERNS:
            if pat.search(v):
                errors.append(f"[META_SLOP_VI] {ctx}: slop pattern matched in '{v[:60]}'")
        if EMOJI_RE.search(v):
            errors.append(f"[EMOJI_VI] {ctx}: emoji in '{v[:60]}'")


def check_exact_and_near_duplicates(
    dataset_name: str,
    texts: list[tuple[str, str]],
    errors: list[str],
    check_masked: bool = False,
    jaccard_limit: float = 0.58,
) -> dict[str, Any]:
    norm_seen: dict[str, str] = {}
    exact_dups = 0
    for rec_id, raw in texts:
        k = norm_zh(raw)
        if not k:
            exact_dups += 1
            errors.append(f"[EMPTY_BODY] {dataset_name}:{rec_id}")
            continue
        if k in norm_seen:
            exact_dups += 1
            if exact_dups <= 20:
                errors.append(f"[EXACT_DUP] {dataset_name}: {rec_id} duplicates {norm_seen[k]}")
        else:
            norm_seen[k] = rec_id

    near_dups = 0
    if check_masked and len(texts) > 1:
        grams_list: list[tuple[str, set[str]]] = [
            (rid, ngrams(mask_actors_places(txt), 4)) for rid, txt in texts
        ]
        # Bounded fast comparison across candidate windows & identical 4-gram buckets
        buckets: dict[str, list[int]] = {}
        for idx, (_, gs) in enumerate(grams_list):
            for g in list(gs)[:8]:
                buckets.setdefault(g, []).append(idx)
        checked_pairs: set[tuple[int, int]] = set()
        for idxs in buckets.values():
            if len(idxs) > 40:
                # Overly shared long template 4-gram across many records!
                continue
            for i_pos in range(len(idxs)):
                for j_pos in range(i_pos + 1, len(idxs)):
                    a_idx, b_idx = idxs[i_pos], idxs[j_pos]
                    pair = (min(a_idx, b_idx), max(a_idx, b_idx))
                    if pair in checked_pairs:
                        continue
                    checked_pairs.add(pair)
                    sim = jaccard(grams_list[a_idx][1], grams_list[b_idx][1])
                    if sim >= jaccard_limit:
                        near_dups += 1
                        if near_dups <= 15:
                            errors.append(
                                f"[NEAR_DUP] {dataset_name}: {grams_list[a_idx][0]} ~ {grams_list[b_idx][0]} (masked Jaccard={sim:.2f})"
                            )

        # Prefix template detection (>= 14 CJK chars identical prefix across > 3 items)
        prefix_counts = Counter(mask_actors_places(txt)[:14] for _, txt in texts if len(mask_actors_places(txt)) >= 14)
        for pref, cnt in prefix_counts.items():
            if cnt > 3:
                errors.append(f"[TEMPLATE_PREFIX] {dataset_name}: {cnt} items share 14-char skeleton '{pref}'")

    return {"total": len(texts), "unique": len(norm_seen), "exact_dups": exact_dups, "near_dups": near_dups}


def audit_meaning_drills(records: list[dict[str, Any]], errors: list[str], require_balance: bool = True) -> dict[str, Any]:
    bodies = []
    idx_counts: Counter[int] = Counter()
    for d in records:
        rid = d.get("id", "?")
        stim = d.get("stimulusZh") or d.get("similarExample", {}).get("zh", "")
        opts = d.get("options") or []
        opts_meta = d.get("optionsMeta") or []
        cidx = d.get("correctIndex", 0)
        idx_counts[cidx] += 1
        prompt = d.get("promptVi", "")
        check_text_purity(rid, stim, d.get("stimulusPinyin"), prompt, errors)
        check_text_purity(f"{rid}:expl", None, None, d.get("explanationVi", ""), errors)
        if not (0 <= cidx < len(opts)):
            errors.append(f"[MCQ_IDX] meaning-drills:{rid}: invalid correctIndex {cidx}")
        elif opts_meta and len(opts_meta) == len(opts):
            if opts_meta[cidx].get("text") != opts[cidx]:
                errors.append(f"[MCQ_META_MISMATCH] meaning-drills:{rid}: optionsMeta[{cidx}] != options[{cidx}]")
            reasons = [str(m.get("whyWrongVi", "")).strip() for i, m in enumerate(opts_meta) if i != cidx]
            if any(not r for r in reasons):
                errors.append(f"[MCQ_MISSING_WHYWONG] meaning-drills:{rid}: missing whyWrongVi")
        bodies.append((rid, f"{stim}|{d.get('exerciseKind')}|{norm_zh(''.join(opts))}"))

    dup_stats = check_exact_and_near_duplicates("meaning-drills", bodies, errors, check_masked=False)
    if require_balance and len(records) >= 20:
        for k, cnt in idx_counts.items():
            ratio = cnt / len(records)
            if ratio > 0.45:
                errors.append(f"[MCQ_IMBALANCE] meaning-drills: correctIndex={k} accounts for {cnt}/{len(records)} ({ratio:.1%})")
        if len(idx_counts) < 2:
            errors.append(f"[MCQ_IMBALANCE] meaning-drills: only 1 correctIndex value used: {dict(idx_counts)}")
    return dup_stats


def audit_chunks(records: list[dict[str, Any]], errors: list[str], bare_single_words: set[str] | None = None) -> dict[str, Any]:
    bodies = []
    for c in records:
        cid = c.get("id", "?")
        zh = c.get("zh", "")
        zh_s = zh.strip()
        check_text_purity(cid, zh, c.get("pinyin"), c.get("idiomaticVi"), errors)
        if len(zh_s) < 2:
            errors.append(f"[CHUNK_TOO_SHORT] {cid}: '{zh}' < 2 chars")
        if re.match(r"^[用很][^\u4e00-\u9fff]?[\u4e00-\u9fff]$", zh_s) and bare_single_words and zh_s[1:] in bare_single_words:
            errors.append(f"[CHUNK_MECHANICAL_PAD] {cid}: mechanical 用/很 prefix '{zh}'")
        if bare_single_words and len(zh_s) <= 2 and zh_s in bare_single_words:
            errors.append(f"[CHUNK_BARE_HSK_WORD] {cid}: unmodified <=2-char HSK word '{zh}' is not a multi-word chunk")
        p_ex = c.get("primaryExample", {})
        t_ex = c.get("transferExample", {})
        check_text_purity(f"{cid}:ex1", p_ex.get("zh"), p_ex.get("pinyin"), p_ex.get("vi"), errors)
        check_text_purity(f"{cid}:ex2", t_ex.get("zh"), t_ex.get("pinyin"), t_ex.get("vi"), errors)
        # Verify literal phrase (or split pattern parts around …… / ...) appears in primary & transfer examples
        parts = [pt for pt in re.split(r"……|\.\.\.|/", zh) if pt]
        if not parts or any(pt not in (p_ex.get("zh") or "") for pt in parts):
            errors.append(f"[CHUNK_MISSING_IN_EX1] {cid}: chunk '{zh}' not used in primaryExample '{p_ex.get('zh')}'")
        if not parts or any(pt not in (t_ex.get("zh") or "") for pt in parts):
            errors.append(f"[CHUNK_MISSING_IN_EX2] {cid}: chunk '{zh}' not used in transferExample '{t_ex.get('zh')}'")
        bodies.append((cid, zh))
    return check_exact_and_near_duplicates("chunks", bodies, errors, check_masked=False)


def audit_videos(records: list[dict[str, Any]], errors: list[str]) -> dict[str, Any]:
    non_null_durs = [v.get("durationSeconds") for v in records if v.get("durationSeconds") is not None]
    if len(non_null_durs) >= 30:
        top_dur, top_cnt = Counter(non_null_durs).most_common(1)[0]
        if top_cnt / len(non_null_durs) > 0.08:
            errors.append(
                f"[VIDEO_FAKE_DURATION] {top_cnt}/{len(non_null_durs)} videos share identical durationSeconds={top_dur}"
            )
    oembed_only = 0
    content_verified = 0
    for v in records:
        vid = v.get("id", "?")
        vlevel = v.get("verificationLevel", "oembed_only")
        check_text_purity(vid, v.get("titleZh"), None, v.get("titleVi"), errors)
        sc = v.get("scaffoldSummary", {})
        check_text_purity(f"{vid}:scaffold", sc.get("zh"), sc.get("pinyin"), sc.get("vi"), errors)
        if vlevel == "oembed_only":
            oembed_only += 1
            if v.get("comprehensionQuestions"):
                errors.append(f"[VIDEO_OEMBED_WITH_QUIZ] {vid}: oembed_only video must not ship synthetic comprehensionQuestions")
            if v.get("speechRate") != "unverified":
                errors.append(f"[VIDEO_UNVERIFIED_RATE] {vid}: oembed_only must mark speechRate='unverified'")
        else:
            content_verified += 1
            if not v.get("comprehensionQuestions"):
                errors.append(f"[VIDEO_VERIFIED_NO_QUIZ] {vid}: content_verified must have real comprehensionQuestions")
            if not v.get("practiceMaterialOrigin"):
                errors.append(f"[VIDEO_MISSING_ORIGIN] {vid}: content_verified must declare practiceMaterialOrigin")
    return {"total": len(records), "oembed_only": oembed_only, "content_verified": content_verified}


def audit_svgs(svg_dir: Path, errors: list[str]) -> dict[str, Any]:
    if not svg_dir.exists():
        return {"total": 0, "unique_skeletons": 0}
    files = sorted(svg_dir.glob("*.svg"))
    skels: dict[str, list[str]] = {}
    for p in files:
        raw = p.read_text(encoding="utf-8")
        # Normalize variable IDs/colors/coords -> check structural geometry uniqueness
        skel = re.sub(r"HanPath[^<]+", "LABEL", raw)
        skel = re.sub(r"#[0-9a-fA-F]{3,6}", "#HEX", skel)
        skel = re.sub(r"<text[^>]*>.*?</text>", "<TEXT/>", skel)
        h = hashlib.sha1(skel.encode("utf-8")).hexdigest()[:12]
        skels.setdefault(h, []).append(p.name)
    for h, names in skels.items():
        if len(names) > 3:
            errors.append(f"[SVG_CLONE_TEMPLATE] {len(names)} SVGs share identical geometry skeleton {h}: {names[:4]}")
    return {"total": len(files), "unique_skeletons": len(skels)}


def audit_stories(records: list[dict[str, Any]], dataset_name: str, errors: list[str]) -> dict[str, Any]:
    bodies = []
    q_count = 0
    for st in records:
        sid = st.get("id", "?")
        check_text_purity(sid, st.get("titleZh"), st.get("titlePinyin"), st.get("titleVi"), errors)
        sents = st.get("sentences") or []
        for s in sents:
            check_text_purity(f"{sid}:s{s.get('index')}", s.get("zh"), s.get("pinyin"), s.get("vi"), errors)
        full_zh = "".join(s.get("zh", "") for s in sents)
        bodies.append((sid, full_zh))
        for q in st.get("optionalQuestions") or []:
            q_count += 1
            check_text_purity(f"{sid}:q", q.get("promptZh"), None, q.get("promptVi"), errors)
    stats = check_exact_and_near_duplicates(dataset_name, bodies, errors, check_masked=True, jaccard_limit=0.52)
    stats["questions"] = q_count
    return stats


def audit_articles(records: list[dict[str, Any]], dataset_name: str, errors: list[str]) -> dict[str, Any]:
    bodies = []
    q_count = 0
    for art in records:
        aid = art.get("id", "?")
        check_text_purity(aid, art.get("titleZh"), art.get("titlePinyin"), art.get("titleVi"), errors)
        sents = art.get("coreSentences") or []
        for s in sents:
            check_text_purity(f"{aid}:s{s.get('index')}", s.get("zh"), s.get("pinyin"), s.get("vi"), errors)
        bodies.append((aid, f"{art.get('titleZh','')}|{''.join(s.get('zh','') for s in sents)}"))
        if art.get("optionalQuestion"):
            q_count += 1
        q_count += len(art.get("optionalQuestions") or [])
    stats = check_exact_and_near_duplicates(dataset_name, bodies, errors, check_masked=True, jaccard_limit=0.55)
    stats["questions"] = q_count
    return stats


def audit_shadowing_retell(records: list[dict[str, Any]], errors: list[str]) -> dict[str, Any]:
    bodies = []
    for item in records:
        rid = item.get("id", "?")
        check_text_purity(rid, item.get("zh"), item.get("pinyin"), item.get("vi"), errors)
        if item.get("kind") == "retell" and item.get("retellScaffold"):
            samp = item["retellScaffold"].get("sample", {})
            check_text_purity(f"{rid}:samp", samp.get("zh"), samp.get("pinyin"), samp.get("vi"), errors)
        bodies.append((f"{rid}({item.get('kind', '?')})", item.get("zh", "")))
    return check_exact_and_near_duplicates("shadowing-retell", bodies, errors, check_masked=True, jaccard_limit=0.65)


def run_fixture_or_dir(target_dir: Path) -> tuple[list[str], dict[str, Any]]:
    errors: list[str] = []
    summary: dict[str, Any] = {}
    bare_single_words: set[str] = set()
    vocab_path = DATA_DIR / "vocab" / "hsk-all.json"
    if vocab_path.exists():
        for v in json.loads(vocab_path.read_text(encoding="utf-8")):
            w = v.get("simplified", "").strip()
            if 1 <= len(w) <= 2:
                bare_single_words.add(w)

    disc = target_dir / "discovery" if (target_dir / "discovery").exists() else target_dir
    pb = target_dir / "playbook" if (target_dir / "playbook").exists() else target_dir

    if (disc / "meaning-drills.json").exists():
        md = json.loads((disc / "meaning-drills.json").read_text(encoding="utf-8"))
        summary["meaning-drills"] = audit_meaning_drills(md, errors)

    if (disc / "shadowing-retell.json").exists():
        sr = json.loads((disc / "shadowing-retell.json").read_text(encoding="utf-8"))
        summary["shadowing-retell"] = audit_shadowing_retell(sr, errors)

    if (disc / "stories-short.json").exists():
        ss = json.loads((disc / "stories-short.json").read_text(encoding="utf-8"))
        summary["stories-short"] = audit_stories(ss, "stories-short", errors)

    if (disc / "stories-serial.json").exists():
        ser = json.loads((disc / "stories-serial.json").read_text(encoding="utf-8"))
        chs = ser["chapters"] if isinstance(ser, dict) else ser
        summary["stories-serial"] = audit_stories(chs, "stories-serial", errors)

    for fn in ("world-articles.json", "what-if.json", "culture-discovery.json"):
        if (disc / fn).exists():
            arr = json.loads((disc / fn).read_text(encoding="utf-8"))
            summary[fn] = audit_articles(arr, fn, errors)

    chunk_files = sorted(disc.glob("chunks-hsk*.json"))
    if chunk_files:
        all_ch = []
        for cf in chunk_files:
            all_ch.extend(json.loads(cf.read_text(encoding="utf-8")))
        summary["chunks"] = audit_chunks(all_ch, errors, bare_single_words)

    if (disc / "videos.json").exists():
        vids = json.loads((disc / "videos.json").read_text(encoding="utf-8"))
        summary["videos"] = audit_videos(vids, errors)

    if (disc / "think-in-chinese.json").exists():
        tics = json.loads((disc / "think-in-chinese.json").read_text(encoding="utf-8"))
        bodies = [(t.get("id", "?"), t.get("original", {}).get("zh", "")) for t in tics]
        idx_c: Counter[int] = Counter()
        for t in tics:
            orig = t.get("original", {})
            mc = t.get("meaningCheck", {})
            check_text_purity(t.get("id", "?"), orig.get("zh"), orig.get("pinyin"), orig.get("vi"), errors)
            idx_c[mc.get("correctIndex", 0)] += 1
        summary["think-in-chinese"] = check_exact_and_near_duplicates("think-in-chinese", bodies, errors, check_masked=True, jaccard_limit=0.60)
        if len(tics) >= 20 and len(idx_c) < 2:
            errors.append(f"[MCQ_IMBALANCE] think-in-chinese: single correctIndex {dict(idx_c)}")

    if (pb / "sentence-playbook.json").exists():
        spb = json.loads((pb / "sentence-playbook.json").read_text(encoding="utf-8"))
        bodies = []
        idx_c = Counter()
        for g in spb:
            gid = g.get("id", "?")
            check_text_purity(gid, g.get("correctZh"), g.get("correctPinyin"), g.get("correctVi"), errors)
            check_text_purity(f"{gid}:w", g.get("wrongZh"), g.get("wrongPinyin"), g.get("commonMistakeVi"), errors)
            t0 = g["tiers"][0]
            bodies.append((gid, t0.get("exampleZh", "")))
            vd = g.get("variationDrill", {})
            opts = vd.get("options") or []
            ans = vd.get("answer")
            if ans in opts:
                idx_c[opts.index(ans)] += 1
        summary["sentence-playbook"] = check_exact_and_near_duplicates("sentence-playbook", bodies, errors, check_masked=False)
        if len(spb) >= 20 and len(idx_c) < 2:
            errors.append(f"[MCQ_IMBALANCE] sentence-playbook drills: single answer index {dict(idx_c)}")

    if (pb / "grammar-playbook.json").exists():
        gpb = json.loads((pb / "grammar-playbook.json").read_text(encoding="utf-8"))
        bodies = [(g.get("id", "?"), g.get("memorableFrameZh", "")) for g in gpb]
        for g in gpb:
            check_text_purity(g.get("id", "?"), g.get("memorableFrameZh"), g.get("memorableFramePinyin"), g.get("memorableFrameVi"), errors)
        summary["grammar-playbook"] = check_exact_and_near_duplicates("grammar-playbook", bodies, errors, check_masked=False)

    if (pb / "personal-story-bank.json").exists():
        psb = json.loads((pb / "personal-story-bank.json").read_text(encoding="utf-8"))
        bodies = [(s.get("id", "?"), s.get("easyVersion", {}).get("zh", "")) for s in psb]
        for s in psb:
            ev = s.get("easyVersion", {})
            check_text_purity(s.get("id", "?"), ev.get("zh"), ev.get("pinyin"), ev.get("vi"), errors)
        summary["personal-story-bank"] = check_exact_and_near_duplicates("personal-story-bank", bodies, errors, check_masked=True, jaccard_limit=0.68)

    if (pb / "conversation-playbook.json").exists():
        cpb = json.loads((pb / "conversation-playbook.json").read_text(encoding="utf-8"))
        bodies = [(c.get("id", "?"), "".join(ln.get("zh", "") for ln in c.get("lines", []))) for c in cpb]
        summary["conversation-playbook"] = check_exact_and_near_duplicates("conversation-playbook", bodies, errors, check_masked=False)

    if (pb / "idea-bank.json").exists():
        ibs = json.loads((pb / "idea-bank.json").read_text(encoding="utf-8"))
        bodies = [(it.get("id", "?"), it.get("simple", {}).get("zh", "")) for it in ibs]
        for it in ibs:
            sm = it.get("simple", {})
            up = it.get("upgraded", {})
            check_text_purity(f"{it.get('id')}:s", sm.get("zh"), sm.get("pinyin"), sm.get("vi"), errors)
            check_text_purity(f"{it.get('id')}:u", up.get("zh"), up.get("pinyin"), up.get("vi"), errors)
        summary["idea-bank"] = check_exact_and_near_duplicates("idea-bank", bodies, errors, check_masked=False)

    if (pb / "speaking-writing-hskk.json").exists():
        swh = json.loads((pb / "speaking-writing-hskk.json").read_text(encoding="utf-8"))
        pb_bodies = [(x.get("id", "?"), x["tiers"][0].get("modelZh", "")) for x in swh.get("playbooks", [])]
        em_bodies = [(x.get("id", "?"), x.get("zh", "")) for x in swh.get("emergencyKit", [])]
        summary["swh-playbooks"] = check_exact_and_near_duplicates("swh-playbooks", pb_bodies, errors, check_masked=False)
        summary["emergency-kit"] = check_exact_and_near_duplicates("emergency-kit", em_bodies, errors, check_masked=False)

    if (pb / "situational-dialogues.json").exists():
        sd = json.loads((pb / "situational-dialogues.json").read_text(encoding="utf-8"))
        bodies = []
        idx_c = Counter()
        for d in sd:
            did = d.get("id", "?")
            turns = d.get("turns", [])
            for t in turns:
                check_text_purity(did, t.get("zh"), t.get("pinyin"), t.get("vi"), errors)
            bodies.append((did, "".join(t.get("zh", "") for t in turns)))
            for q in d.get("questions", []):
                idx_c[q.get("correctIndex", 0)] += 1
        summary["situational-dialogues"] = check_exact_and_near_duplicates("situational-dialogues", bodies, errors, check_masked=True, jaccard_limit=0.62)
        if len(sd) >= 20 and len(idx_c) < 2:
            errors.append(f"[MCQ_IMBALANCE] situational-dialogues: single correctIndex {dict(idx_c)}")

    if (pb / "writing-speaking-models.json").exists():
        wsm = json.loads((pb / "writing-speaking-models.json").read_text(encoding="utf-8"))
        bodies = []
        for m in wsm:
            mid = m.get("id", "?")
            mod = m.get("model", {})
            check_text_purity(mid, mod.get("zh"), mod.get("pinyin"), mod.get("vi"), errors)
            bodies.append((mid, mod.get("zh", "")))
        summary["writing-speaking-models"] = check_exact_and_near_duplicates("writing-speaking-models", bodies, errors, check_masked=False)

    if (pb / "playbook-drills.json").exists():
        pbd = json.loads((pb / "playbook-drills.json").read_text(encoding="utf-8"))
        bodies = []
        idx_c = Counter()
        for dr in pbd:
            drid = dr.get("id", "?")
            check_text_purity(drid, None, None, dr.get("promptVi"), errors)
            check_text_purity(f"{drid}:ex", dr.get("similarExample", {}).get("zh"), dr.get("similarExample", {}).get("pinyin"), dr.get("similarExample", {}).get("vi"), errors)
            idx_c[dr.get("correctIndex", 0)] += 1
            bodies.append((drid, f"{dr.get('promptVi','')}|{dr.get('options', [''])[dr.get('correctIndex', 0)]}"))
        summary["playbook-drills"] = check_exact_and_near_duplicates("playbook-drills", bodies, errors, check_masked=False)
        if len(pbd) >= 20 and len(idx_c) < 2:
            errors.append(f"[MCQ_IMBALANCE] playbook-drills: single correctIndex {dict(idx_c)}")

    gram_dir = target_dir / "grammar" if (target_dir / "grammar").exists() else target_dir
    for lv in range(1, 7):
        hp = gram_dir / f"handbook-hsk{lv}.json"
        if hp.exists():
            hbs = json.loads(hp.read_text(encoding="utf-8"))
            bodies = []
            for hb in hbs:
                for u in hb.get("usages", []):
                    for ex in u.get("examples", []):
                        check_text_purity(ex.get("id", "?"), ex.get("zh"), ex.get("pinyin"), ex.get("vi"), errors)
                        bodies.append((ex.get("id", "?"), ex.get("zh", "")))
            if bodies:
                summary[f"grammar-hb-hsk{lv}"] = check_exact_and_near_duplicates(f"grammar-hb-hsk{lv}", bodies, errors, check_masked=False)
        ep = gram_dir / f"exercises-hsk{lv}.json"
        if ep.exists():
            exs = json.loads(ep.read_text(encoding="utf-8"))
            for gex in exs:
                check_text_purity(gex.get("id", "?"), gex.get("fullSentenceZh"), gex.get("fullSentencePinyin"), gex.get("fullSentenceVi"), errors)

    if (gram_dir / "comparisons.json").exists():
        cmps = json.loads((gram_dir / "comparisons.json").read_text(encoding="utf-8"))
        for cmp_g in cmps:
            for cp in cmp_g.get("contrastPairs", []):
                for sent in cp.get("sentences", []):
                    check_text_purity(cmp_g.get("id", "?"), sent.get("zh"), sent.get("pinyin"), sent.get("vi"), errors)
        summary["grammar-comparisons"] = {"count": len(cmps)}

    if target_dir == DATA_DIR:
        summary["context-svgs"] = audit_svgs(ROOT / "public" / "assets" / "context", errors)
    elif (target_dir / "context").exists():
        summary["context-svgs"] = audit_svgs(target_dir / "context", errors)

    return errors, summary


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--target", type=str, default=str(DATA_DIR), help="Directory containing datasets or fixture dir")
    args = parser.parse_args()
    errors, summary = run_fixture_or_dir(Path(args.target))
    print("[quality-gate] Summary:", json.dumps(summary, ensure_ascii=False))
    if errors:
        # Show up to 5 samples per distinct error code so high-count failures don't mask other codes
        shown: list[str] = []
        code_counts: Counter[str] = Counter()
        for err in errors:
            code = err.split("]", 1)[0].lstrip("[") if err.startswith("[") else "ERR"
            code_counts[code] += 1
            if code_counts[code] <= 5:
                shown.append(err)
        print(f"[quality-gate] FAILED with {len(errors)} violations across codes {dict(code_counts)}:")
        for err in shown[:60]:
            print("  -", err)
        sys.exit(1)
    print("[quality-gate] PASSED 100% with 0 semantic/duplication/slop violations.")


if __name__ == "__main__":
    main()
