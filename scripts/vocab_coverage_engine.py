#!/usr/bin/env python3
"""
Python Vocabulary Coverage Engine (VC04).
Segments Chinese sentences/passages against the 5,400 HSK 3.0 lexicon, classifies tokens into:
  current_lesson, prior_lessons, same_level_unlearned, higher_level, supplement, proper_noun_or_term
and computes multi-factor difficulty metrics for build-time quality gating.
"""

from __future__ import annotations

from collections import Counter
from typing import Any


def is_cjk(ch: str) -> bool:
    cp = ord(ch)
    return (0x4E00 <= cp <= 0x9FFF) or (0x3400 <= cp <= 0x4DBF) or (0xF900 <= cp <= 0xFAFF)


class ChineseSegmenter:
    def __init__(self, words: list[str] | set[str]) -> None:
        self.word_set = {w.strip() for w in words if w and w.strip()}
        self.max_len = min(max((len(w) for w in self.word_set), default=1), 8)

    def segment(self, text: str) -> list[str]:
        chars = list(text)
        fwd = self._forward(chars)
        bwd = self._backward(chars)
        return fwd if len(fwd) < len(bwd) else bwd

    def _forward(self, chars: list[str]) -> list[str]:
        out: list[str] = []
        i = 0
        n = len(chars)
        while i < n:
            ch = chars[i]
            if not is_cjk(ch):
                out.append(ch)
                i += 1
                continue
            matched = ch
            for length in range(min(self.max_len, n - i), 1, -1):
                cand = "".join(chars[i : i + length])
                if cand in self.word_set:
                    matched = cand
                    break
            out.append(matched)
            i += len(matched)
        return out

    def _backward(self, chars: list[str]) -> list[str]:
        out: list[str] = []
        i = len(chars)
        while i > 0:
            ch = chars[i - 1]
            if not is_cjk(ch):
                out.append(ch)
                i -= 1
                continue
            matched = ch
            for length in range(min(self.max_len, i), 1, -1):
                cand = "".join(chars[i - length : i])
                if cand in self.word_set:
                    matched = cand
                    break
            out.append(matched)
            i -= len(matched)
        out.reverse()
        return out


COMPLEX_MARKERS = ("虽然", "但是", "尽管", "然而", "之所以", "是因为", "不但", "而且", "既然", "只要", "只有", "即使", "与其", "宁可", "从而", "以免", "把", "被")


def analyze_coverage(
    text: str,
    target_level: int,
    current_word_ids: set[str],
    prior_word_ids: set[str],
    vocab_by_word: dict[str, list[dict[str, Any]]],
    segmenter: ChineseSegmenter,
    proper_nouns: set[str] | None = None,
) -> dict[str, Any]:
    tokens = segmenter.segment(text)
    counts: Counter[str] = Counter()
    current_hits: set[str] = set()
    prior_hits: set[str] = set()
    higher_hits: set[str] = set()
    cjk_toks = 0
    proper = proper_nouns or set()

    for tok in tokens:
        if not any(is_cjk(c) for c in tok):
            continue
        cjk_toks += 1
        entries = vocab_by_word.get(tok, [])
        m_cur = next((e for e in entries if e["id"] in current_word_ids), None)
        m_pri = next((e for e in entries if e["id"] in prior_word_ids), None)
        low = min(entries, key=lambda e: e["hskLevel"]) if entries else None

        if tok in proper:
            counts["proper_noun_or_term"] += 1
        elif m_cur:
            counts["current_lesson"] += 1
            current_hits.add(tok)
        elif m_pri:
            counts["prior_lessons"] += 1
            prior_hits.add(tok)
        elif low:
            if low["hskLevel"] <= target_level:
                counts["same_level_unlearned"] += 1
            else:
                counts["higher_level"] += 1
                higher_hits.add(tok)
        else:
            counts["supplement"] += 1

    denom = max(1, cjk_toks)
    higher_ratio = (counts["higher_level"] + counts["supplement"]) / denom
    markers = sum(1 for m in COMPLEX_MARKERS if m in text)
    return {
        "cjkTokenCount": cjk_toks,
        "buckets": dict(counts),
        "currentLessonWords": sorted(current_hits),
        "priorLessonWords": sorted(prior_hits),
        "higherLevelWords": sorted(higher_hits),
        "higherOrSupplementRatio": round(higher_ratio, 3),
        "complexMarkerCount": markers,
    }
