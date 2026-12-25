"""Fix characters of the HSK 3 book words and the HSK 1-2 bridge words in hanzi/hsk-all.json (found by audit_core_words.py).

- Readings: a character with two readings in common words lists both, the commoner first (长 cháng/zhǎng, 地 dì/de,
  还 hái/huán, 得 dé/de/děi, 行 xíng/háng...). 地 and 长 had only the other one; 绩 is jì, not jī.
  The meaning gets the sense of the added reading, marked with its pinyin, keeping the first sense first
  (the word page shows the first sense of a part): 地 was only the particle, 脏 only "nội tạng", 还 had no "trả".
- Hán Việt: 跟 cân, 主 chủ, 姨 di; the reading the words use first (看 khán as in 好看, 易 dị as in 容易, 兴 hứng as in
  兴趣), and a second reading where the second sound is common (乐 lạc/nhạc, 行 hành/hàng, 只 chỉ/chích), written
  "a, b" like 否 "phủ, bĩ".
- 居 is 尸 over 古 (radical 尸), not 户.
- traditional: six characters had a rare variant form (CJK Ext-A) as their traditional form; the traditional form
  of 以, 碗, 最, 法, 留, 拿 is the same character.
- Memory aids that stated a history (裙 worn by kings, 斤 axes once used to compare weights, 机 looms, 块 money cast in lumps,
  打 "nghĩa ban đầu") now give the look or the sound of the parts, and 碗's history note names its variant forms
  instead of a claim that bowls were made of stone.

Each fix applies only while the field still holds the old value, so running it again changes nothing.
Checked against the character data, CC-CEDICT and the Kangxi variants of 碗; not reviewed by a native speaker.
Run: python scripts/v4/fix_core_hanzi.py, then node scripts/build-sentence-bank.ts (hanzi/slim).
"""
import json
import os
import sys

PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "public", "data", "hanzi", "hsk-all.json")

FIXES = {
    "要": {"pinyin": (["yào"], ["yào", "yāo"]), "hanViet": ("yếu", "yếu, yêu"),
          "viMeaning": ("muốn; cần; yêu cầu; sẽ; sắp; sắp sửa; cần phải; nên",
                        "muốn; cần; sẽ, sắp; cần phải; nên; (yāo) đòi, yêu cầu (要求)")},
    "还": {"pinyin": (["hái"], ["hái", "huán"]),
          "viMeaning": ("vẫn, còn, hơn nữa", "vẫn, còn, hơn nữa; (huán) trả lại")},
    "好": {"pinyin": (["hǎo"], ["hǎo", "hào"]), "hanViet": ("hảo", "hảo, hiếu"),
          "viMeaning": ("tốt; thích hợp; đúng; (trước động từ) dễ",
                        "tốt; thích hợp; đúng; (trước động từ) dễ; (hào) thích, ham (爱好)")},
    "几": {"pinyin": (["jǐ"], ["jǐ", "jī"]),
          "viMeaning": ("mấy; vài; cái bàn nhỏ", "mấy; vài; (jī) cái bàn nhỏ (茶几); gần như (几乎)")},
    "觉": {"pinyin": (["jué"], ["jué", "jiào"]),
          "viMeaning": ("cảm thấy; tìm thấy; nghĩ", "cảm thấy; nhận ra; nghĩ; (jiào) giấc ngủ (睡觉)")},
    "便": {"pinyin": (["biàn"], ["biàn", "pián"]),
          "viMeaning": ("thuận tiện; tiện lợi; đơn giản; phù hợp",
                        "thuận tiện; tiện lợi; đơn giản; phù hợp; (pián) rẻ (便宜)")},
    "长": {"pinyin": (["zhǎng"], ["cháng", "zhǎng"]), "hanViet": ("trưởng", "trường, trưởng"),
          "viMeaning": ("trưởng, đứng đầu, lớn lên, người lớn",
                        "dài; (zhǎng) lớn lên, mọc; trưởng, người đứng đầu")},
    "得": {"pinyin": (["dé"], ["dé", "de", "děi"]),
          "viMeaning": ("đạt được; nhận được; giành được",
                        "đạt được; nhận được; giành được; (de) trợ từ nối động từ với bổ ngữ (跑得快); (děi) phải")},
    "地": {"pinyin": (["de"], ["dì", "de"]),
          "viMeaning": ("trợ từ kết cấu: dùng trước động từ hoặc tính từ, liên kết với trạng ngữ bổ nghĩa đứng trước",
                        "đất, mặt đất; nơi, vùng; (de) trợ từ nối trạng ngữ với động từ đứng sau (慢慢地走)")},
    "过": {"pinyin": (["guò"], ["guò", "guo"]),
          "viMeaning": ("băng qua, đi qua, trải qua", "băng qua, đi qua, trải qua; (guo) trợ từ chỉ việc đã từng làm (去过)")},
    "教": {"pinyin": (["jiào"], ["jiāo", "jiào"]),
          "viMeaning": ("dạy; dạy bảo; giáo dục", "dạy; dạy bảo; (jiào) giáo dục, việc dạy học (教室, 教育)")},
    "乐": {"pinyin": (["lè"], ["lè", "yuè"]), "hanViet": ("lạc", "lạc, nhạc"),
          "viMeaning": ("vui, vui vẻ; cười", "vui, vui vẻ; cười; (yuè) âm nhạc (音乐)")},
    "为": {"pinyin": (["wèi"], ["wèi", "wéi"]), "hanViet": ("vị", "vị, vi"),
          "viMeaning": ("vì, bởi vì; để, cho", "vì, bởi vì; để, cho; (wéi) làm, là, trở thành (成为, 以为)")},
    "着": {"pinyin": (["zhe"], ["zhe", "zháo", "zhuó"]),
          "viMeaning": ("đang (trợ từ động thái); chạm vào, bén; mặc",
                        "đang (trợ từ chỉ trạng thái tiếp diễn: 坐着); (zháo) chạm vào, bén; được (睡着, 找着); (zhuó) mặc")},
    "绩": {"pinyin": (["jī"], ["jì"])},
    "子": {"pinyin": (["zi"], ["zǐ", "zi"]),
          "viMeaning": ("con cái; hạt giống; hậu tố danh từ", "con cái; hạt giống; (zi) hậu tố danh từ (桌子)")},
    "假": {"pinyin": (["jiǎ"], ["jiǎ", "jià"]),
          "viMeaning": ("giả; sai; nhân tạo", "giả; sai; nhân tạo; (jià) kỳ nghỉ (放假, 请假)")},
    "干": {"pinyin": (["gàn"], ["gàn", "gān"]),
          "viMeaning": ("làm; thân cây; phần chính; phụ trách", "làm; thân cây; phần chính; phụ trách; (gān) khô; sạch (干净)")},
    "调": {"pinyin": (["diào"], ["diào", "tiáo"]),
          "viMeaning": ("điều chuyển; di chuyển (quân đội hoặc cán bộ); điều tra",
                        "điều chuyển; điều tra (调查); giọng, thanh điệu (声调); (tiáo) điều chỉnh, pha (空调)")},
    "相": {"pinyin": (["xiāng"], ["xiāng", "xiàng"]), "hanViet": ("tương", "tương, tướng"),
          "viMeaning": ("lẫn nhau, tương hỗ, tướng mạo", "lẫn nhau, tương hỗ; (xiàng) tướng mạo; ảnh (照相)")},
    "脏": {"pinyin": (["zàng"], ["zāng", "zàng"]),
          "viMeaning": ("nội tạng, cơ quan bên trong cơ thể", "bẩn; (zàng) nội tạng, cơ quan trong cơ thể (心脏)")},
    "面": {"hanViet": ("diện", "diện, miến"),
          "viMeaning": ("mặt; bên; bề mặt", "mặt; bên; bề mặt; mì, bột mì (面条, 面包)")},
    "行": {"pinyin": (["xíng"], ["xíng", "háng"]), "hanViet": ("hành", "hành, hàng"),
          "viMeaning": ("đi, đi lại; làm, thực hiện; được, ổn",
                        "đi, đi lại; làm, thực hiện; được, ổn; (háng) hàng, dãy; ngành nghề (银行)")},
    "兴": {"pinyin": (["xìng"], ["xìng", "xīng"]), "hanViet": ("hưng", "hứng, hưng"),
          "viMeaning": ("hứng thú; phấn khích; hưng thịnh; dấy lên", "hứng thú (兴趣, 高兴); (xīng) hưng thịnh; dấy lên; phấn khích (兴奋)")},
    "只": {"hanViet": ("chỉ", "chỉ, chích")},
    "看": {"hanViet": ("khan", "khán, khan")},
    "易": {"hanViet": ("dịch", "dị, dịch")},
    "跟": {"hanViet": ("căn", "cân")},
    "主": {"hanViet": ("chúa", "chủ")},
    "姨": {"hanViet": ("dì", "di")},
    "居": {"decomposition": ("⿸户古", "⿸尸古"), "radical": ("户", "尸"),
          "radicalMeaningVi": ("cửa một cánh, hộ gia đình", "thân thể, mái che")},
    "以": {"traditional": ("㕥", "以")},
    "碗": {"traditional": ("㼝", "碗"),
          "etymologyNoteVi": (
              "Thời cổ bát đĩa từng được làm từ đá mài hoặc đất nung (gắn với bộ 石, trong văn bản cổ còn ghi bằng 㼝 với bộ "
              "瓦 đồ gốm), ghép cùng 宛 để ghi âm. Cả chữ giản thể và phồn thể chuẩn hiện đại đều viết là 碗.",
              "Chữ này từng có nhiều dạng viết: 盌 (bộ 皿, đồ đựng), 椀 (bộ 木), 㼝 (bộ 瓦, đồ gốm) và 碗 (bộ 石); dạng nào "
              "cũng lấy 宛 làm phần ghi âm. Dạng chuẩn hiện nay, cả giản thể lẫn phồn thể, là 碗.")},
    "最": {"traditional": ("㝡", "最")},
    "法": {"traditional": ("㳒", "法")},
    "留": {"traditional": ("㽞", "留")},
    "拿": {"traditional": ("㧱", "拿")},
    "裙": {"pedagogicalMnemonic": (
        "Trang phục (衤) thướt tha mà bậc quân vương (君) hay hoàng hậu ngày xưa thường mặc chính là chiếc váy (裙).",
        "Bộ y (衤) chỉ quần áo, 君 (quân) gợi âm. Âm 'quân' gần 'quần', nhưng 裙 là váy; quần là 裤.")},
    "斤": {"pedagogicalMnemonic": (
        "Bốn nét của chữ 斤 ghép thành hình chiếc rìu: lưỡi rìu vát nghiêng ở trên và cán rìu thẳng đứng ở dưới, ngày xưa "
        "dùng rìu để đối chiếu sức nặng thành đơn vị cân.",
        "Bốn nét của chữ 斤 ghép thành hình chiếc rìu: lưỡi rìu vát nghiêng ở trên và cán rìu thẳng đứng ở dưới. Để nhớ "
        "nghĩa 'cân' (nửa ki-lô-gam): một chiếc rìu nặng chừng một cân.")},
    "机": {"pedagogicalMnemonic": (
        "Từ gỗ (木) đóng thành chiếc bàn nhỏ (几), ngày xưa dùng làm khung dệt rồi phát triển thành máy móc (机) hiện đại.",
        "Gỗ (木) đóng thành một khung như chiếc bàn nhỏ (几, cũng gợi âm jī): hình dung cỗ máy đầu tiên bằng gỗ để nhớ "
        "nghĩa 'máy' (机).")},
    "块": {"pedagogicalMnemonic": (
        "Một cục đất (土) bị tách rời ra (夬) thành từng miếng, từng tảng; ngày xưa tiền bạc cũng đúc thành từng thỏi, từng "
        "cục nên 块 còn dùng làm lượng từ chỉ tiền (đồng).",
        "Một cục đất (土) bị tách rời ra (夬) thành từng miếng, từng tảng. Đồng tiền cũng là từng miếng, nên dễ nhớ 块 "
        "còn là đơn vị tiền trong khẩu ngữ (三块钱).")},
    "打": {"pedagogicalMnemonic": (
        "Dùng bàn tay (扌) gõ đóng cái đinh (丁) vào tường, giúp nhớ nghĩa ban đầu là đánh, gõ, đập.",
        "Dùng bàn tay (扌) gõ đóng cái đinh (丁) vào tường, giúp nhớ nghĩa đánh, gõ, đập.")},
}


def main() -> int:
    with open(PATH, encoding="utf-8") as f:
        raw = f.read()
    chars = json.loads(raw)
    dump = (lambda x: json.dumps(x, ensure_ascii=False, indent=2))
    if dump(chars) != raw:
        print("hanzi/hsk-all.json: unknown JSON layout, not touched")
        return 1
    done, kept, changed = set(), [], 0
    for h in chars:
        for field, (old, new) in FIXES.get(h.get("char"), {}).items():
            cur = h.get(field)
            if cur == new:
                done.add((h["char"], field))
            elif cur == old:
                h[field] = new
                done.add((h["char"], field))
                changed += 1
            else:
                kept.append(f"{h['char']} {field}: {cur!r}")
    if changed:
        with open(PATH, "w", encoding="utf-8", newline="") as f:
            f.write(dump(chars))
    print(f"hanzi/hsk-all.json: {changed} fields changed")
    for line in kept:
        print("kept (value differs from the expected old one):", line)
    missing = sorted(f"{c} {f}" for c, fields in FIXES.items() for f in fields if (c, f) not in done)
    if missing:
        print("not applied:", ", ".join(missing))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
