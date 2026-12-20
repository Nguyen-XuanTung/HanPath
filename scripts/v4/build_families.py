"""Word families by character and meaning, from each word's compoundAnalysis.

Words that share a character are grouped only when the data gives that character the same reading and the same
meaning in them: 发 fā "phát ra" (出发, 发现) is one family, 发 fà "tóc" (头发, 理发) another. Loanwords and
idiomatic words are left out (沙发 has nothing to do with 发). A character used as a noun suffix (子 in 桌子) is
kept as a note, not as a family.

The single-character word is the root. Each of its senses anchors a family: a compound joins the sense whose
wording matches what the character means in that compound (学习 "học kiến thức mới" -> 学 "học, học tập"), and
the root word is a member, so 学 and 学习 point to each other. Readings never mix (长 cháng "dài" and 长 zhǎng
"lớn lên" are different roots). Compounds that match no sense are grouped by their own wording, so 数学, 科学,
哲学 ("môn học, học vấn") stay apart from 学 "học", and 学生 sits under 生 "học sinh", not 生 "sinh ra".

Output: public/data/vocab/families/<0-f>.json, sharded by the character's code point like hanzi/slim:
  { "发": [ { "py": "fā", "m": "phát ra", "w": [[id, word, pinyin, meaning, level], ...] }, ... ] }
A word's family for a character is the group whose "w" contains the word's id. A root word with several senses
can be in several groups; a compound is in one group per character.

Run: python scripts/v4/build_families.py [--show 学发生]   (deterministic; running twice changes nothing)
"""
import collections
import json
import os
import re
import sys
import unicodedata

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
DATA = os.path.join(ROOT, "public", "data")
OUT = os.path.join(DATA, "vocab", "families")
# A part that only shapes the word (noun suffix 子, the 老 of 老虎, a sound-only syllable) has no meaning to group by.
AFFIX = re.compile(r"hậu tố|tiếp tố|tiền tố|không mang nghĩa|yếu tố ghi âm")
# A toneless second syllable that only repeats the first (叔叔 shu, 谢谢 xie). Other neutral-tone syllables keep
# their meaning: 息 in 休息 still means "thở".
NEUTRAL_SUFFIX = re.compile(r"âm tiết lặp|âm láy|lặp lại")
# Tone sandhi is not a different reading: 一 yí/yì and 不 bú group with yī and bù.
BASE_READING = {("一", "yí"): "yī", ("一", "yì"): "yī", ("不", "bú"): "bù"}
# Vietnamese classifiers and nominalisers in front of a meaning: "căn phòng" means the same as "phòng".
LEAD = re.compile(r"^(căn|cái|con|chiếc|sự|việc|cuộc|nỗi|niềm|tấm|người|những|các) ")
TONE = re.compile(r"[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]")


def short_vi(s: str) -> str:
    first = re.split(r"[;；]", s)[0]
    first = re.split(r"\s*\(", first)[0].strip()
    return first[:40]


def phrases(meaning: str) -> list[str]:
    m = re.sub(r"\(.*?\)", "", meaning.lower())
    out = [LEAD.sub("", p.strip(" .")) for p in re.split(r"[,;/，；]| hoặc ", m)]
    return [p for p in out if p and len(p) <= 30]


RESTRICT = re.compile(r"\((chưa |[^)]*nghĩa bóng)")


def sense_phrases(meaning: str) -> list[str]:
    """Phrases of a root word's sense. A qualifier that only explains is dropped ("dài (về không gian…)" is "dài");
    one that restricts stays: "sống (chưa nấu chín)" is raw, not "sống" (to live); "(nghĩa bóng)" is figurative."""
    out, depth, cur = [], 0, ""
    for ch in meaning.lower():
        depth += (ch == "(") - (ch == ")")
        if depth == 0 and ch in ",;/，；":
            out.append(cur)
            cur = ""
        else:
            cur += ch
    out.append(cur)
    out = [p if RESTRICT.search(p) else re.sub(r"\s*\(.*?\)", "", p) for p in out]
    cleaned = [LEAD.sub("", re.sub(r"\s+", " ", p).strip(" .")) for p in out]
    return [p for p in cleaned if p and len(p) <= 40]


def toneless(py: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", py) if not unicodedata.combining(c)).replace("ü", "v")


def label(meaning: str, keep_note: bool = False) -> str:
    """The meaning as a short label, for parts whose meaning is one long description. For an affix the note in
    brackets is the point ("đạt được (đọc thanh nhẹ làm hậu tố)"), so it stays."""
    m = re.split(r"[;；]", meaning)[0] if keep_note else re.sub(r"\s*\(.*?\)", "", re.split(r"[;；]", meaning)[0])
    m = m.strip(" .")
    if keep_note and len(m) <= 72:
        return m
    if len(m) <= 48:
        return m
    return m[:48].rsplit(" ", 1)[0] + "…"


def is_compound(phrase: str, hv_syllables: set[str]) -> bool:
    """"học vấn" is one Sino-Vietnamese word, not "học" + a complement like "học kiến thức mới"."""
    words = phrase.split()
    return len(words) >= 2 and all(w in hv_syllables for w in words)


def match(item: str, root: str, hv_syllables: set[str]) -> int:
    """3 for the same phrase; 1 when the root's phrase is the head of the compound's ("học" / "học kiến thức mới").
    Vietnamese puts the head first. Not the other way round ("sống" is not the head of "sống sượng"), not into a
    Sino-Vietnamese word ("học" / "học vấn"), and not from a qualified sense ("sống (chưa nấu chín)" is raw, not alive).
    "sinh" (生 sinh con) never matches "học sinh": it is not its head."""
    if item == root:
        return 3
    wi, wr = item.split(), root.split()
    if "(" in root or len(wr) >= len(wi) or wi[:len(wr)] != wr or is_compound(item, hv_syllables):
        return 0
    return 1


def contains(longer: str, shorter: str) -> bool:
    return longer != shorter and f" {shorter} " in f" {longer} "


def main() -> int:
    with open(os.path.join(DATA, "hanzi", "hsk-all.json"), encoding="utf-8") as f:
        han_viet = {h["char"]: {s.strip().lower() for s in re.split(r"[,/;]", h.get("hanViet") or "") if s.strip()} for h in json.load(f)}
    hv_syllables = {w for readings in han_viet.values() for r in readings for w in r.split()}
    show = sys.argv[sys.argv.index("--show") + 1] if "--show" in sys.argv else ""
    entries = []
    for level in range(1, 7):
        with open(os.path.join(DATA, "vocab", f"hsk{level}.json"), encoding="utf-8") as f:
            for v in json.load(f):
                entries.append((level, v))
    groups: dict[tuple[str, str], list[dict]] = collections.defaultdict(list)
    # Roots: single-character words, one per reading (生 has two entries for shēng: "sinh con" and "sống, lạ").
    root_words: dict[tuple[str, str], list[dict]] = collections.defaultdict(list)
    for level, v in entries:
        word = v["simplified"]
        if len(word) == 1 and "\u4e00" <= word <= "\u9fff":
            py = (v.get("pinyinDisplay") or "").strip().lower()
            senses = [s.get("viMeaning") or "" for s in v.get("senses") or []] or [v.get("viMeaning") or ""]
            root_words[(word, BASE_READING.get((word, py), py))].append({
                "id": v["id"], "w": word, "py": v.get("pinyinDisplay") or "", "vi": short_vi(v.get("viMeaning") or ""), "L": level,
                "senses": [(label(s), sense_phrases(s)) for s in senses if sense_phrases(s)]})
    for level, v in entries:
        word = v["simplified"]
        ca = v.get("compoundAnalysis") or {}
        if len(word) < 2 or ca.get("kind") in ("loanword", "idiomatic"):
            continue
        # One entry per character of the word. A reduplicated word (姐姐, 渐渐) lists the character twice; the
        # toned part that carries a meaning is the one that says what the character does there.
        best: dict[str, tuple[int, str, str]] = {}
        for part in ca.get("parts") or []:
            seg = part.get("segment") or ""
            if len(seg) != 1:
                continue
            py = (part.get("pinyin") or "").strip().lower()
            meaning = (part.get("meaningVi") or "").strip()
            low = meaning.lower()
            affix = bool(AFFIX.search(low)) or (not TONE.search(py) and (bool(NEUTRAL_SUFFIX.search(low)) or not meaning))
            rank = (0 if affix else 2) + (1 if TONE.search(py) else 0)
            if seg not in best or rank > best[seg][0]:
                best[seg] = (rank, BASE_READING.get((seg, py), py), meaning)
        for seg, (rank, py, meaning) in sorted(best.items()):
            groups[(seg, py)].append({"id": v["id"], "w": word, "py": v.get("pinyinDisplay") or "", "vi": short_vi(v.get("viMeaning") or ""),
                                      "L": level, "ph": phrases(meaning), "label": label(meaning, rank < 2), "suffix": rank < 2})

    # A neutral-tone syllable is the same sound as its toned reading (休息 xi is 息 xī): one key, when only one
    # toned reading of the character fits.
    for (char, py) in sorted(k for k in groups if not TONE.search(k[1])):
        toned = [k for k in groups if k[0] == char and TONE.search(k[1]) and toneless(k[1]) == py]
        if len(toned) == 1:
            groups[toned[0]].extend(groups.pop((char, py)))
    by_char: dict[str, list[dict]] = collections.defaultdict(list)
    stats = collections.Counter()
    row = lambda m: [m["id"], m["w"], m["py"], m["vi"], m["L"]]
    for (char, py), all_items in sorted(groups.items()):
        # Compounds that match a sense of the root word join that sense's family, with the root as a member.
        hv = han_viet.get(char, set())
        senses = [(r, lab, ph) for r in sorted(root_words.get((char, py), []), key=lambda r: (r["L"], r["id"])) for lab, ph in r["senses"]]
        anchored: dict[int, list[dict]] = collections.defaultdict(list)
        matched: dict[int, collections.Counter] = collections.defaultdict(collections.Counter)
        items = []
        for it in all_items:
            best, pick, via = 0, -1, ""
            # A bare Hán Việt reading next to a fuller phrase is ambiguous ("sinh, học sinh hoặc sinh viên" in 招生).
            own = [p for p in it["ph"] if p not in hv] or it["ph"]
            if not it["suffix"]:
                for k, (_, _, sph) in enumerate(senses):
                    for i, p in enumerate(own):
                        for s in sph:
                            score = match(p, s, hv_syllables) * (2 if i == 0 else 1)
                            if score > best:
                                best, pick, via = score, k, s
            if best >= 2:
                anchored[pick].append(it)
                matched[pick][via] += 1
            else:
                items.append(it)
        for k in sorted(anchored):
            root, lab, _ = senses[k]
            # Named by what the members share with the sense: 心's emotion words match "lòng", not "tim".
            top = [re.sub(r"\s*\(.*?\)", "", p) for p, _ in matched[k].most_common(2)]
            lab = ", ".join(dict.fromkeys(x for x in top if x)) or lab
            seen = {root["id"]}
            members = []
            for m in sorted(anchored[k], key=lambda m: (m["L"], m["id"])):
                if m["id"] not in seen:
                    seen.add(m["id"])
                    members.append(m)
            by_char[char].append({"py": py, "m": lab, "w": [row(root)] + [row(m) for m in members]})
            stats["groups"] += 1
            stats["families"] += 1
            stats["rooted"] += 1
            stats["rooted words"] += len(members)
        if not items:
            continue
        # The rest: members sharing an exact meaning phrase belong together (union-find over phrases).
        parent = list(range(len(items)))

        def find(x: int) -> int:
            while parent[x] != x:
                parent[x] = parent[parent[x]]
                x = parent[x]
            return x
        first: dict[str, int] = {}
        suffix_root = None
        for i, it in enumerate(items):
            if it["suffix"]:
                suffix_root = i if suffix_root is None else suffix_root
                parent[find(i)] = find(suffix_root)
                continue
            for p in it["ph"]:
                if p in first:
                    parent[find(i)] = find(first[p])
                else:
                    first[p] = i
        clusters: dict[int, list[dict]] = collections.defaultdict(list)
        for i, it in enumerate(items):
            clusters[find(i)].append(it)
        # Two groups whose main meanings contain one another join ("ngành" and "ngành nghề"), unless the shorter
        # one is only the character's Hán Việt reading: "sinh" must not pull 学生 "học sinh" into 生 "sinh ra".
        # Only main meanings count, so one loose phrase cannot chain unrelated groups together.
        def main_meaning(ms: list[dict]) -> str:
            top = collections.Counter(p for m in ms for p in m["ph"]).most_common(1)
            return top[0][0] if top else ""
        roots = list(clusters)
        labels = {r: main_meaning(clusters[r]) for r in roots if not all(m["suffix"] for m in clusters[r])}
        for a in labels:
            for b in labels:
                if a != b and labels[a] and labels[b] and contains(labels[b], labels[a]) and labels[a] not in hv and find(a) != find(b):
                    parent[find(b)] = find(a)
        clusters = collections.defaultdict(list)
        for i, it in enumerate(items):
            clusters[find(i)].append(it)
        for members in clusters.values():
            seen = set()
            uniq = []
            for m in sorted(members, key=lambda m: (m["L"], m["id"])):
                if m["id"] not in seen:
                    seen.add(m["id"])
                    uniq.append(m)
            is_suffix = all(m["suffix"] for m in uniq)
            top = [p for p, _ in collections.Counter(p for m in uniq for p in m["ph"]).most_common(2)]
            # Without a short phrase (or for an affix), the data's own description of the part is the label.
            fallback = collections.Counter(m["label"] for m in uniq if m["label"]).most_common(1)
            name = fallback[0][0] if (is_suffix or not top) and fallback else ", ".join(top)
            if not name:
                stats["unlabelled"] += 1
                continue
            group = {"py": py, "m": name, "w": [row(m) for m in uniq]}
            if is_suffix:
                group["suffix"] = 1
                stats["suffix"] += 1
            by_char[char].append(group)
            stats["groups"] += 1
            if len(uniq) >= 2:
                stats["families"] += 1
    for char in by_char:
        by_char[char].sort(key=lambda g: (-len(g["w"]), g["py"], g["m"]))

    os.makedirs(OUT, exist_ok=True)
    shards: dict[str, dict] = collections.defaultdict(dict)
    for char in sorted(by_char):
        shards[format(ord(char) % 16, "x")][char] = by_char[char]
    for k in range(16):
        key = format(k, "x")
        with open(os.path.join(OUT, f"{key}.json"), "w", encoding="utf-8", newline="\n") as f:
            json.dump(shards.get(key, {}), f, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    sizes = [os.path.getsize(os.path.join(OUT, f"{format(k, 'x')}.json")) for k in range(16)]
    for char in show:
        for g in by_char.get(char, []):
            print(f"  {char} {g['py']:6} {g['m'][:34]:34} {'(affix) ' if g.get('suffix') else ''}{' '.join(m[1] for m in g['w'])}")
    print(f"characters {len(by_char)}, groups {stats['groups']}, families of 2+ words {stats['families']}, suffix notes {stats['suffix']}, unlabelled {stats['unlabelled']}, "
          f"rooted families {stats['rooted']} ({stats['rooted words']} compounds), "
          f"shard bytes max {max(sizes)} total {sum(sizes)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
