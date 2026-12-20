"""Add Hán Việt trap notes (hanVietWarning) for words whose Sino-Vietnamese reading leads a Vietnamese learner to a
wrong meaning: 表情 is a facial expression, not "biểu tình"; 手段 is usually neutral, unlike "thủ đoạn".

Only empty fields are filled: a warning already in the data is never overwritten. Written in vocab/hskN.json and
vocab/hsk-all.json alike (the dictionary page reads hsk-all). Authored by Claude from standard usage, not reviewed
by a native speaker. Running it again changes nothing.

Run: python scripts/v4/add_hanviet_warnings.py, then node scripts/build-sentence-bank.ts (lesson vocab shards).
"""
import json
import os
import sys

DATA = os.path.join(os.path.dirname(__file__), "..", "..", "public", "data", "vocab")

WARNINGS = {
    "v-63": ("工作", "'Đi công tác' tiếng Trung là 出差; 工作 là làm việc, công việc."),
    "v-231": ("先生", "Không phải 'thầy' như 'tiên sinh' trong truyện cũ: 先生 là ông, ngài, hoặc chồng (我先生)."),
    "v-343": ("告诉", "Không phải 'tố cáo' (举报): 告诉 là nói cho ai biết (告诉我)."),
    "v-495": ("走", "Hán Việt 'tẩu' gợi 'chạy trốn', nhưng 走 là đi, rời đi; chạy là 跑."),
    "v-503": ("爱人", "Ở Trung Quốc đại lục, 爱人 là vợ hoặc chồng, không phải 'người yêu' (男朋友, 女朋友)."),
    "v-759": ("留学", "'Du học' là 留学; 游学 là chuyến học kết hợp du lịch ngắn ngày."),
    "v-830": ("生气", "Nghĩa thường dùng là tức giận (别生气), không phải 'sinh khí, sức sống'."),
    "v-1134": ("单位", "Ngoài 'đơn vị đo', 单位 thường là nơi làm việc, cơ quan (你在哪个单位工作？)."),
    "v-1368": ("骄傲", "Ngoài 'kiêu ngạo', 骄傲 còn là 'tự hào' theo nghĩa tốt (为你感到骄傲)."),
    "v-1446": ("困难", "Hán Việt là 'khốn nan', đừng lẫn với 'khốn nạn' trong tiếng Việt: 困难 chỉ là khó khăn."),
    "v-1778": ("文章", "Thường là một bài viết, bài báo cụ thể (一篇文章), không phải 'văn chương' nói chung."),
    "v-2065": ("表情", "Không phải 'biểu tình' (游行, 示威): 表情 là nét mặt, biểu cảm."),
    "v-2688": ("老婆", "Không phải 'bà lão' (老太太): 老婆 là vợ, cách gọi thân mật."),
    "v-3048": ("手段", "'Thủ đoạn' trong tiếng Việt gần như luôn xấu; 手段 thường trung tính: phương thức, biện pháp "
                       "(技术手段). Chỉ xấu khi ngữ cảnh nói rõ (耍手段)."),
    "v-3269": ("小姐", "Không mang nghĩa 'tiểu thư nhà giàu': 小姐 là cách gọi cô gái trẻ. Gọi nhân viên nhà hàng nên "
                       "dùng 服务员, vì ở một số nơi 小姐 mang nghĩa xấu."),
    "v-3891": ("地道", "Đọc dìdao (thanh nhẹ) là 'chính gốc, chuẩn' (地道的北京菜); nghĩa 'địa đạo, đường hầm' đọc dìdào."),
    "v-4280": ("教训", "Thường là 'bài học rút ra' (吸取教训) hoặc 'dạy cho một bài học, mắng'; không trang trọng như "
                       "'giáo huấn'."),
}


def layout(raw: str, d):
    for dump in (lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":")),
                 lambda x: json.dumps(x, ensure_ascii=False, indent=2)):
        if dump(d) == raw:
            return dump
    return None


def main() -> int:
    seen = set()
    for name in [f"hsk{n}.json" for n in range(1, 7)] + ["hsk-all.json"]:
        path = os.path.join(DATA, name)
        with open(path, encoding="utf-8") as f:
            raw = f.read()
        words = json.loads(raw)
        dump = layout(raw, words)
        if dump is None:
            print(f"{name}: unknown JSON layout, not touched")
            return 1
        added = 0
        for v in words:
            item = WARNINGS.get(v.get("id"))
            if not item:
                continue
            word, text = item
            if v["simplified"] != word:
                print(f"{name}: {v['id']} is {v['simplified']}, expected {word}; skipped")
                return 1
            seen.add(v["id"])
            if not v.get("hanVietWarning"):
                v["hanVietWarning"] = text
                added += 1
        if added:
            with open(path, "w", encoding="utf-8", newline="") as f:
                f.write(dump(words))
        print(f"{name}: {added} warnings added")
    missing = sorted(set(WARNINGS) - seen)
    if missing:
        print("not found:", ", ".join(missing))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
