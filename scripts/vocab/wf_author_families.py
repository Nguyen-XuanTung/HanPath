"""
VC07 Workflow: Authors Component Families (phonetic & semantic) and Word Families (shared morpheme & semantic fields).
Processes batches in parallel waves of 16, validates via validate_vocab_curriculum.py --families-file,
and saves atomically to .cache/vc_batches/families/.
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
    RULES,
    atomic_write,
    clean_pinyin_str,
    clean_text,
    safe_agent,
)

VC_CACHE = ROOT / ".cache" / "vc_batches"
FAM_OUT = VC_CACHE / "families"
FAM_OUT.mkdir(parents=True, exist_ok=True)
VAL_SCRIPT = str(ROOT / "scripts" / "validate_vocab_curriculum.py")
PYTHON_EXE = r"C:\Python314\python.exe" if Path(r"C:\Python314\python.exe").exists() else (shutil.which("python") or sys.executable)

COMP_FAM_SCHEMA = {
    "type": "array",
    "items": {
        "type": "object",
        "required": ["id", "component", "familyKind", "basePinyin", "coreMeaningVi", "explanationVi", "cautionVi", "members", "contrastTipsVi", "provenance"],
        "properties": {
            "id": {"type": "string"},
            "component": {"type": "string"},
            "familyKind": {"type": "string", "enum": ["phonetic", "semantic"]},
            "basePinyin": {"type": "string"},
            "coreMeaningVi": {"type": "string"},
            "explanationVi": {"type": "string"},
            "cautionVi": {"type": "string"},
            "members": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["char", "pinyin", "viMeaning", "hskLevel", "otherComponent", "otherComponentRoleVi", "sampleWordZh", "sampleWordPinyin", "sampleWordVi"],
                    "properties": {
                        "char": {"type": "string"},
                        "pinyin": {"type": "string"},
                        "viMeaning": {"type": "string"},
                        "hskLevel": {"type": "integer"},
                        "otherComponent": {"type": "string"},
                        "otherComponentRoleVi": {"type": "string"},
                        "sampleWordZh": {"type": "string"},
                        "sampleWordPinyin": {"type": "string"},
                        "sampleWordVi": {"type": "string"},
                    },
                },
            },
            "contrastTipsVi": {"type": "array", "items": {"type": "string"}},
            "provenance": {
                "type": "object",
                "required": ["sourceId", "sourceVersion", "verificationStatus", "notes"],
                "properties": {
                    "sourceId": {"type": "string"},
                    "sourceVersion": {"type": "string"},
                    "verificationStatus": {"type": "string", "enum": ["automated_checked"]},
                    "notes": {"type": "string"},
                },
            },
        },
    },
}

WORD_FAM_SCHEMA = {
    "type": "array",
    "items": {
        "type": "object",
        "required": ["id", "anchor", "anchorPinyin", "anchorMeaningVi", "familyType", "summaryVi", "cautionVi", "members", "provenance"],
        "properties": {
            "id": {"type": "string"},
            "anchor": {"type": "string"},
            "anchorPinyin": {"type": "string"},
            "anchorMeaningVi": {"type": "string"},
            "familyType": {"type": "string", "enum": ["shared_morpheme", "semantic_field"]},
            "summaryVi": {"type": "string"},
            "cautionVi": {"type": "string"},
            "members": {
                "type": "array",
                "items": {
                    "type": "object",
                    "required": ["vocabId", "simplified", "pinyin", "viMeaning", "hskLevel", "relationType", "relationNoteVi"],
                    "properties": {
                        "vocabId": {"type": "string"},
                        "simplified": {"type": "string"},
                        "pinyin": {"type": "string"},
                        "viMeaning": {"type": "string"},
                        "hskLevel": {"type": "integer"},
                        "relationType": {"type": "string", "enum": ["shared_morpheme", "semantic_field", "synonym", "antonym", "homophone", "confusable", "collocation"]},
                        "relationNoteVi": {"type": "string"},
                    },
                },
            },
            "provenance": {
                "type": "object",
                "required": ["sourceId", "sourceVersion", "verificationStatus", "notes"],
                "properties": {
                    "sourceId": {"type": "string"},
                    "sourceVersion": {"type": "string"},
                    "verificationStatus": {"type": "string", "enum": ["automated_checked"]},
                    "notes": {"type": "string"},
                },
            },
        },
    },
}


def norm_cf_list(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    out = []
    for cf in items:
        c = dict(cf)
        c["basePinyin"] = clean_pinyin_str(c.get("basePinyin"))
        c["coreMeaningVi"] = clean_text(c.get("coreMeaningVi"))
        c["explanationVi"] = clean_text(c.get("explanationVi"))
        c["cautionVi"] = clean_text(c.get("cautionVi"))
        c["contrastTipsVi"] = [clean_text(t) for t in c.get("contrastTipsVi", []) if clean_text(t)]
        c["members"] = [
            {
                "char": clean_text(m.get("char"))[:1],
                "pinyin": clean_pinyin_str(m.get("pinyin")),
                "viMeaning": clean_text(m.get("viMeaning")),
                "hskLevel": int(m.get("hskLevel") or 1),
                "otherComponent": clean_text(m.get("otherComponent")),
                "otherComponentRoleVi": clean_text(m.get("otherComponentRoleVi")),
                "sampleWordZh": clean_text(m.get("sampleWordZh")),
                "sampleWordPinyin": clean_pinyin_str(m.get("sampleWordPinyin")),
                "sampleWordVi": clean_text(m.get("sampleWordVi")),
            }
            for m in c.get("members", []) if len(clean_text(m.get("char"))) == 1
        ]
        c["provenance"] = {
            "sourceId": "hanpath-families-curated",
            "sourceVersion": "2026-12",
            "verificationStatus": "automated_checked",
            "notes": "Mạng lưới họ chữ HSK 1-6 kiểm định tự động.",
        }
        out.append(c)
    return out


def norm_wf_list(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    out = []
    for wf in items:
        w = dict(wf)
        w["anchorPinyin"] = clean_pinyin_str(w.get("anchorPinyin"))
        w["anchorMeaningVi"] = clean_text(w.get("anchorMeaningVi"))
        w["summaryVi"] = clean_text(w.get("summaryVi"))
        w["cautionVi"] = clean_text(w.get("cautionVi"))
        w["members"] = [
            {
                "vocabId": clean_text(m.get("vocabId")),
                "simplified": clean_text(m.get("simplified")),
                "pinyin": clean_pinyin_str(m.get("pinyin")),
                "viMeaning": clean_text(m.get("viMeaning")),
                "hskLevel": int(m.get("hskLevel") or 1),
                "relationType": m.get("relationType") if m.get("relationType") in ("shared_morpheme", "semantic_field", "synonym", "antonym", "homophone", "confusable", "collocation") else "shared_morpheme",
                "relationNoteVi": clean_text(m.get("relationNoteVi")),
            }
            for m in w.get("members", [])
        ]
        w["provenance"] = {
            "sourceId": "hanpath-families-curated",
            "sourceVersion": "2026-12",
            "verificationStatus": "automated_checked",
            "notes": "Mạng lưới họ từ HSK 1-6 kiểm định tự động.",
        }
        out.append(w)
    return out


def run_gate(fp: Path) -> tuple[bool, str]:
    res = subprocess.run([PYTHON_EXE, VAL_SCRIPT, "--families-file", str(fp)], capture_output=True, text=True)
    return res.returncode == 0, (res.stdout + "\n" + res.stderr).strip()


cf_seeds: list[dict[str, Any]] = json.loads((VC_CACHE / "component_family_seeds.json").read_text(encoding="utf-8"))
wf_seeds: list[dict[str, Any]] = json.loads((VC_CACHE / "word_family_seeds.json").read_text(encoding="utf-8"))


async def author_cf_batch(idx: int, chunk: list[dict[str, Any]]) -> int:
    out_p = FAM_OUT / f"cf_{idx:03d}.json"
    if out_p.exists():
        return len(json.loads(out_p.read_text(encoding="utf-8")))
    prompt = f"""Biên soạn {len(chunk)} nhóm Họ chữ (ComponentFamily) phục vụ ghi nhớ chữ Hán theo mạng lưới:
{json.dumps(chunk, ensure_ascii=False)}

Chú ý: mỗi thành viên giữ `char, pinyin, hskLevel`, viết `viMeaning` súc tích, `otherComponent`, `otherComponentRoleVi`, và tách `sampleWord` seed thành 3 trường `sampleWordZh, sampleWordPinyin, sampleWordVi`.
Hãy giải thích rõ phần gợi âm chỉ phản ánh xu hướng lịch sử, không phải quy tắc tuyệt đối 100%.
{RULES}"""
    draft = norm_cf_list(await safe_agent(agent, prompt, schema=COMP_FAM_SCHEMA, role=f"ComponentFamily Author #{idx}", model="flash", log_fn=log))
    tmp = FAM_OUT / f"_tmp_cf_{idx}.json"
    atomic_write(tmp, draft)
    ok, msg = run_gate(tmp)
    if not ok:
        repaired = await safe_agent(
            agent,
            f"""Sửa lỗi validator cho {len(draft)} ComponentFamily sau:\n{msg[-1800:]}\nDữ liệu: {json.dumps(draft, ensure_ascii=False)}\n{RULES}""",
            schema=COMP_FAM_SCHEMA,
            role=f"ComponentFamily Repair #{idx}",
            model="flash",
            log_fn=log,
        )
        draft = norm_cf_list(repaired)
        atomic_write(tmp, draft)
        ok2, msg2 = run_gate(tmp)
        if not ok2:
            tmp.unlink(missing_ok=True)
            raise RuntimeError(f"CF batch {idx} failed:\n{msg2}")
    tmp.unlink(missing_ok=True)
    atomic_write(out_p, draft)
    return len(draft)


async def author_wf_batch(idx: int, chunk: list[dict[str, Any]]) -> int:
    out_p = FAM_OUT / f"wf_{idx:03d}.json"
    if out_p.exists():
        return len(json.loads(out_p.read_text(encoding="utf-8")))
    prompt = f"""Biên soạn {len(chunk)} mạng lưới Họ từ (WordFamily):
{json.dumps(chunk, ensure_ascii=False)}

Yêu cầu:
- Giữ chính xác `id, anchor, anchorPinyin, anchorMeaningVi, familyType` và danh sách `members` (`vocabId, simplified, pinyin, hskLevel`).
- Hiệu đính `viMeaning` theo ngữ cảnh thực tế; đặt `relationType` đúng (`shared_morpheme` hoặc `semantic_field` hoặc `synonym`/`antonym`/`confusable`), và viết `relationNoteVi` (1 câu ngắn giải thích mối liên hệ hoặc cách ghép chữ của từ đó, nêu cảnh báo nếu nghĩa không suy trực tiếp được).
{RULES}"""
    draft = norm_wf_list(await safe_agent(agent, prompt, schema=WORD_FAM_SCHEMA, role=f"WordFamily Author #{idx}", model="flash", log_fn=log))
    tmp = FAM_OUT / f"_tmp_wf_{idx}.json"
    atomic_write(tmp, draft)
    ok, msg = run_gate(tmp)
    if not ok:
        repaired = await safe_agent(
            agent,
            f"""Sửa lỗi validator cho {len(draft)} WordFamily sau:\n{msg[-1800:]}\nDữ liệu: {json.dumps(draft, ensure_ascii=False)}\n{RULES}""",
            schema=WORD_FAM_SCHEMA,
            role=f"WordFamily Repair #{idx}",
            model="flash",
            log_fn=log,
        )
        draft = norm_wf_list(repaired)
        atomic_write(tmp, draft)
        ok2, msg2 = run_gate(tmp)
        if not ok2:
            tmp.unlink(missing_ok=True)
            raise RuntimeError(f"WF batch {idx} failed:\n{msg2}")
    tmp.unlink(missing_ok=True)
    atomic_write(out_p, draft)
    return len(draft)


cf_batches = [(i // 20 + 1, cf_seeds[i : i + 20]) for i in range(0, len(cf_seeds), 20)]
wf_batches = [(i // 15 + 1, wf_seeds[i : i + 15]) for i in range(0, len(wf_seeds), 15)]

phase(f"VC07 Phase 1: Author {len(cf_seeds)} Component Families ({len(cf_batches)} batches)")
for w in range(0, len(cf_batches), 16):
    await parallel(cf_batches[w : w + 16], lambda b: author_cf_batch(b[0], b[1]))

phase(f"VC07 Phase 2: Author {len(wf_seeds)} Word Families ({len(wf_batches)} batches)")
for w in range(0, len(wf_batches), 16):
    await parallel(wf_batches[w : w + 16], lambda b: author_wf_batch(b[0], b[1]))

log("VC07 WORKFLOW COMPLETE.")
