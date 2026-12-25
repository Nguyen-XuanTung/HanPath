"""Fix word entries of the HSK 3 book, the HSK 1-2 bridge words and the hard words, found by audit_core_words.py.

Each fix names one field of one word, the value it must have now and the value it gets. A field is changed only when
it still holds the old value (None: only when empty), so running the script again changes nothing and a value someone
has edited since is left alone (reported as "kept"). Written in vocab/hsk1-3.json and, where the field is the same
there, vocab/hsk-all.json. Each file keeps its JSON layout.

- pinyinNumbered spelled from a wrong split (身高 sheng1ao1, 蛋糕 dang4ao1).
- Hán Việt: wrong readings (饺 giảo, 做 tố, 爬 bà, 要 yāo yêu, 好 hào hiếu, 又 hựu, 你 nễ as in hanzi/hsk-all.json,
  面 in 面包/方便面 is 麵 miến) and empty ones filled from the characters' readings (以为 dĩ vi, 该 cai...).
- hanVietWarning: new traps (only empty fields), and four notes that named no real trap rewritten
  (关心, 简单, 认真, 医院). Each is a meaning the Hán Việt suggests and the word does not have.
- Hard words (还/再/又, 就/才, 该/应该/得, 觉得/认为/以为, 刚/刚才, 一点儿/有点儿, 还是): nearSynonyms that were bare
  words get the difference and a short example, in the format the data already uses ("X (pinyin): ...").
  还: future repetition is not always 再 (你明天还来吗？ is right); suggestions and invitations take 再.
- 正: the tip stated a history of the character; it now gives the look of it as an association. 马路 and 行李: the
  summaries stated a history without a source (roads for horse carts; 李 "đồ dùng").

Authored by Claude against CC-CEDICT and the hanzi data, not reviewed by a native speaker.
Run: python scripts/v4/fix_core_entries.py, then node scripts/build-sentence-bank.ts (lesson vocab shards).
"""
import json
import os
import sys

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "public", "data", "vocab")
EMPTY = None

# id: (headword, {field: (old, new)}). A field path with dots reaches into objects and lists
# (compoundAnalysis.parts.1.meaningVi).
FIXES = {
    # ---- pinyinNumbered
    "v-827": ("身高", {"pinyinNumbered": ("sheng1ao1", "shen1gao1")}),
    "v-580": ("蛋糕", {"pinyinNumbered": ("dang4ao1", "dan4gao1"), "hanViet": (EMPTY, "đản cao")}),
    # ---- Hán Việt corrected
    "v-90": ("饺子", {"hanViet": ("giáo tử", "giảo tử")}),
    "v-126": ("面包", {"hanViet": ("diện bao", "miến bao")}),
    "v-146": ("你", {"hanViet": ("nhĩ", "nễ")}),
    "v-147": ("你好", {"hanViet": ("nhĩ hảo", "nễ hảo")}),
    "v-148": ("你们", {"hanViet": ("nhĩ môn", "nễ môn")}),
    "v-300": ("做饭", {"hanViet": ("tác phạn", "tố phạn")}),
    "v-302": ("爱好", {"hanViet": ("ái hảo", "ái hiếu")}),
    "v-789": ("爬", {"hanViet": ("ba", "bà")}),
    "v-920": ("要求", {"hanViet": ("yếu cầu", "yêu cầu")}),
    "v-812": ("裙子", {"hanViet": ("quần tí", "quần tử"),
                       "hanVietWarning": (EMPTY, "Hán Việt 'quần' nhưng 裙子 là váy; quần là 裤子 (kùzi).")}),
    # ---- Hán Việt filled
    "v-930": ("以为", {"hanViet": (EMPTY, "dĩ vi"),
                       "nearSynonyms": (["认为 (rènwéi, cho rằng, nêu quan điểm khách quan)", "觉得 (juéde, cảm thấy, thấy rằng)"],
                                        ["认为 (rènwéi): cho rằng, nêu nhận định của mình, không hàm ý là sai. 我认为这个办法很好。",
                                         "觉得 (juéde): cảm thấy, thấy rằng; nói ý kiến nhẹ nhàng. 我觉得有点儿冷。"])}),
    "v-938": ("饮料", {"hanViet": (EMPTY, "ẩm liệu")}),
    "v-869": ("碗", {"hanViet": (EMPTY, "oản")}),
    "v-620": ("方便面", {"hanViet": (EMPTY, "phương tiện miến")}),
    "v-797": ("骑", {"hanViet": (EMPTY, "kỵ")}),
    "v-778": ("难看", {"hanViet": (EMPTY, "nan khán")}),
    "v-561": ("迟到", {"hanViet": (EMPTY, "trì đáo")}),
    "v-670": ("红绿灯", {"hanViet": (EMPTY, "hồng lục đăng")}),
    "v-698": ("检查", {"hanViet": (EMPTY, "kiểm tra")}),
    "v-525": ("必须", {"hanViet": (EMPTY, "tất tu")}),
    "v-754": ("辆", {"hanViet": (EMPTY, "lượng")}),
    "v-833": ("试", {"hanViet": (EMPTY, "thí")}),
    "v-606": ("短裤", {"hanViet": (EMPTY, "đoản khố")}),
    "v-668": ("合适", {"hanViet": (EMPTY, "hợp thích")}),
    "v-905": ("新鲜", {"hanViet": (EMPTY, "tân tiên")}),
    "v-538": ("不但", {"hanViet": (EMPTY, "bất đãn")}),
    "v-611": ("而且", {"hanViet": (EMPTY, "nhi thả")}),
    "v-615": ("发烧", {"hanViet": (EMPTY, "phát thiêu")}),
    "v-730": ("看来", {"hanViet": (EMPTY, "khán lai")}),
    "v-808": ("请假", {"hanViet": (EMPTY, "thỉnh giả")}),
    "v-707": ("街", {"hanViet": (EMPTY, "nhai")}),
    "v-820": ("伞", {"hanViet": (EMPTY, "tản")}),
    "v-952": ("雨衣", {"hanViet": (EMPTY, "vũ y")}),
    "v-999": ("做客", {"hanViet": (EMPTY, "tố khách")}),
    "v-744": ("蓝", {"hanViet": (EMPTY, "lam")}),
    "v-765": ("马路", {"hanViet": (EMPTY, "mã lộ")}),
    "v-705": ("脚", {"hanViet": (EMPTY, "cước")}),
    "v-798": ("奇怪", {"hanViet": (EMPTY, "kỳ quái")}),
    "v-799": ("其实", {"hanViet": (EMPTY, "kỳ thực")}),
    "v-995": ("嘴", {"hanViet": (EMPTY, "chủy")}),
    "v-750": ("脸", {"hanViet": (EMPTY, "kiểm")}),
    "v-742": ("矿泉水", {"hanViet": (EMPTY, "khoáng tuyền thủy")}),
    "v-616": ("发生", {"hanViet": (EMPTY, "phát sinh")}),
    "v-35": ("电话", {"hanViet": (EMPTY, "điện thoại")}),
    "v-88": ("见", {"hanViet": (EMPTY, "kiến")}),
    "v-330": ("但", {"hanViet": (EMPTY, "đãn")}),
    "v-383": ("裤子", {"hanViet": (EMPTY, "khố tử")}),
    "v-401": ("门口", {"hanViet": (EMPTY, "môn khẩu")}),
    "v-438": ("虽然", {"hanViet": (EMPTY, "tuy nhiên"),
                       "hanVietWarning": (EMPTY, "'Tuy nhiên' tiếng Việt là 'nhưng' (但是, 不过); 虽然 là 'tuy, mặc dù', "
                                                 "mở đầu vế thứ nhất: 虽然很累，但是很开心。")}),
    "v-440": ("疼", {"hanViet": (EMPTY, "đông")}),
    "v-61": ("给", {"hanViet": (EMPTY, "cấp")}),
    "v-451": ("网上", {"hanViet": (EMPTY, "võng thượng")}),
    # ---- new Hán Việt traps
    "v-982": ("中间", {"hanVietWarning": (EMPTY, "Không phải 'trung gian' (người môi giới là 中介): 中间 là ở giữa, "
                                                 "khoảng giữa (我坐在他们中间).")}),
    "v-902": ("心里", {"hanVietWarning": (EMPTY, "Âm 'tâm lý' nhưng 心里 là trong lòng (心里很高兴); 'tâm lý' tiếng Việt là "
                                                 "心理 (cũng đọc xīnlǐ).")}),
    "v-1000": ("作业", {"hanVietWarning": (EMPTY, "Không phải 'tác nghiệp' ở công trường: với học sinh, 作业 là bài tập về nhà "
                                                  "(做作业).")}),
    "v-843": ("数学", {"hanVietWarning": (EMPTY, "Hán Việt 'số học' nhưng 数学 là toán học, môn toán nói chung.")}),
    "v-852": ("提高", {"hanVietWarning": (EMPTY, "Không phải 'đề cao' (coi trọng, tôn vinh): 提高 là nâng cao, làm tăng lên "
                                                 "(提高水平).")}),
    "v-729": ("开心", {"hanVietWarning": (EMPTY, "'Khai tâm' không có nghĩa trong tiếng Việt hằng ngày: 开心 là vui vẻ "
                                                 "(玩得很开心).")}),
    "v-942": ("邮件", {"hanVietWarning": (EMPTY, "Hán Việt 'bưu kiện' nhưng 邮件 nay thường là email (发邮件); gói hàng gửi "
                                                 "qua bưu điện là 包裹.")}),
    "v-978": ("只是", {"hanVietWarning": (EMPTY, "Không phải 'chỉ thị' (mệnh lệnh, là 指示): 只是 là chỉ là, chỉ có điều.")}),
    "v-885": ("习惯", {"hanVietWarning": (EMPTY, "Không phải 'tập quán' của cả cộng đồng (风俗, 习俗): 习惯 là thói quen của "
                                                 "một người, hoặc động từ 'quen' (习惯了).")}),
    "v-673": ("后天", {"hanVietWarning": (EMPTY, "Hằng ngày 后天 là ngày kia, không phải 'hậu thiên' (do học mà có).")}),
    "v-747": ("离开", {"hanVietWarning": (EMPTY, "Không phải 'ly khai' (tách khỏi một tổ chức, quốc gia): 离开 chỉ là rời "
                                                 "khỏi (离开家).")}),
    "v-623": ("房子", {"hanVietWarning": (EMPTY, "Không phải 'phòng': 房子 là ngôi nhà, căn hộ; một phòng là 房间.")}),
    "v-700": ("检票", {"hanVietWarning": (EMPTY, "Không phải 'kiểm phiếu' bầu cử (计票): 检票 là soát vé (ở ga, rạp).")}),
    "v-818": ("容易", {"hanVietWarning": (EMPTY, "Âm 'dung dị' không dùng trong tiếng Việt hằng ngày: 容易 là dễ, hoặc dễ "
                                                 "(xảy ra) như 容易感冒.")}),
    "v-375": ("酒店", {"hanVietWarning": (EMPTY, "Không phải quán rượu: 酒店 thường là khách sạn (住酒店).")}),
    "v-424": ("商场", {"hanVietWarning": (EMPTY, "Không phải 'thương trường' (môi trường kinh doanh): 商场 là trung tâm mua "
                                                 "sắm.")}),
    "v-494": ("自己", {"hanVietWarning": (EMPTY, "Không liên quan đến 'tự kỷ' (bệnh, là 自闭症): 自己 là tự mình, bản thân.")}),
    "v-944": ("游戏", {"hanVietWarning": (EMPTY, "Hán Việt 'du hí' (vui chơi); 游戏 là trò chơi, kể cả trò chơi điện tử "
                                                 "(玩游戏).")}),
    # ---- 乐 in 音乐 is "âm nhạc" as in 乐器 and 乐曲. With "nhạc" a Hán Việt reading of 乐, the family builder drops the
    # bare reading as ambiguous, and "khúc nhạc" (a piece of music) alone kept 音乐 out of their family.
    "v-935": ("音乐", {"compoundAnalysis.parts.1.meaningVi": ("nhạc, khúc nhạc", "âm nhạc, nhạc")}),
    # ---- summaries shown on the word page that stated a history without a source
    "v-765": ("马路", {"compoundAnalysis.summaryVi": (
        'Vốn chỉ con đường rộng rãi cho xe ngựa đi lại ngày xưa, nay dùng phổ biến để chỉ đường cái, lòng đường rộng trong đô thị.',
        "马 (ngựa) + 路 (đường). Nghĩa nay là đường cái, lòng đường cho xe chạy trong thành phố (过马路: qua đường); "
        "chữ 马 không còn mang nghĩa ngựa trong từ này.")}),
    # 李 is not "plum" or the surname here. 行李 meant an envoy in the Zuozhuan (行李之往来); "đồ dùng" had no source.
    "v-909": ("行李", {"compoundAnalysis.summaryVi": (
        "Nghĩa toàn từ là 'hành lý' mang theo khi đi xa. Trong chữ ghép có chữ '行' (đi lại) kết hợp với '李' (đọc thanh nhẹ, vốn bắt nguồn từ cách gọi đồ dùng hoặc người đi sứ thời xưa).",
        "Nghĩa cả từ là hành lý mang theo khi đi xa. 行 là đi; 李 đọc thanh nhẹ, không mang nghĩa 'quả mận' hay họ Lý "
        "trong từ này (trong văn cổ, 行李 từng chỉ người đi sứ)."),
        "compoundAnalysis.parts.1.meaningVi": ('họ Lý (trong từ cổ chỉ người đi sứ hoặc đồ mang theo trên đường)', "đọc thanh nhẹ, không mang nghĩa riêng trong từ này")}),
    # ---- warnings that named no real trap
    "v-655": ("关心", {"hanVietWarning": ("Nghĩa là 'quan tâm, chăm lo', không phải 'quan tâm' kiểu tò mò.",
                                          "关心 là quan tâm, lo cho người hay việc (关心父母); 'quan tâm đến' theo nghĩa thích "
                                          "thú nói 对……感兴趣 (我对音乐感兴趣).")}),
    "v-699": ("简单", {"hanVietWarning": ("Nghĩa là 'đơn giản', không phải 'đơn giản hóa' kiểu thiếu thốn.",
                                          "Tiếng Việt nói 'đơn giản', tiếng Trung là 简单 (giản đơn), hai chữ theo thứ tự "
                                          "ngược lại.")}),
    "v-817": ("认真", {"hanVietWarning": ("Nghĩa là 'nghiêm túc, chăm chỉ', không phải 'nhận chân'.",
                                          "Âm 'nhận chân' không gợi ra nghĩa: 认真 là nghiêm túc, chăm chú (认真学习).")}),
    "v-257": ("医院", {"hanVietWarning": ("Nghĩa là 'bệnh viện', không phải 'y viện' nhỏ.",
                                          "医院 là bệnh viện; phòng khám nhỏ là 诊所 (zhěnsuǒ).")}),
    # ---- hard words
    "v-67": ("还", {
        "nearSynonyms": (["再 (zài)", "也 (yě)"], [
            "再 (zài): lại, lần sau mới làm; dùng cho lời mời, đề nghị. 明天再来吧。",
            "又 (yòu): lại, cho việc đã lặp lại rồi. 他昨天又迟到了。",
            "也 (yě): cũng, người khác làm cùng việc. 我去，他也去。"]),
        "commonMistake": (
            "Rất dễ nhầm âm đọc 'hái' (phó từ: vẫn, còn) với 'huán' (động từ: trả lại, hoàn lại) khi viết cùng chữ '还'. "
            "Ngoài ra, khi diễn tả thêm một hành động chưa xảy ra trong tương lai như 'ngày mai lại đến', tiếng Trung dùng "
            "'再' (zài), không dùng '还'.",
            "Rất dễ nhầm âm đọc 'hái' (phó từ: vẫn, còn) với 'huán' (động từ: trả lại, hoàn lại) khi viết cùng chữ '还'. "
            "Lời mời, đề nghị làm lại lần sau dùng 再 (明天再来吧); 还 cho việc sẽ lặp lại thường đi với 要, 想, 会 hoặc "
            "trong câu hỏi (你明天还来吗？)."),
    }),
    "v-270": ("再", {"nearSynonyms": (["又", "然后"], [
        "又 (yòu): lại, cho việc đã lặp lại rồi. 他昨天来了，今天又来了。",
        "还 (hái): còn, vẫn; việc sẽ lặp lại cũng dùng 还 khi có 要, 想 hoặc trong câu hỏi. 你明天还来吗？",
        "然后 (ránhòu): sau đó, chỉ nối thứ tự; 先……再…… nhấn việc sau chờ việc trước xong. 先吃饭，再看电视。"])}),
    "v-949": ("又", {
        "hanViet": ("lại", "hựu"),
        "nearSynonyms": (["再 (zài, lặp lại trong tương lai chưa xảy ra)", "还 (hái, vẫn còn, thêm nữa)"], [
            "再 (zài): lại, cho việc chưa xảy ra. 明天再来吧。",
            "还 (hái): vẫn, còn; thêm nữa. 他还在睡觉。"])}),
    "v-376": ("就", {
        "hanViet": (EMPTY, "tựu"),
        "nearSynonyms": (["才", "便", "马上"], [
            "才 (cái): mới, khi người nói thấy muộn, lâu; 就 là sớm, nhanh. 他八点才来。他七点就来了。",
            "便 (biàn): như 就, dùng trong văn viết. 他一到家便睡了。",
            "马上 (mǎshàng): ngay, sắp làm ngay; không nối điều kiện với kết quả như 就. 我马上去。"])}),
    "v-544": ("才", {"nearSynonyms": (["刚刚", "只"], [
        "就 (jiù): đã, khi người nói thấy sớm, nhanh; 才 là muộn, chậm. 他六点就起床了。",
        "刚刚 (gānggāng): vừa mới, chỉ nói thời gian. 我刚刚到家。",
        "只 (zhǐ): chỉ, nói số lượng; 才 + số còn có ý chê ít. 他才十岁。"])}),
    "v-635": ("该", {
        "hanViet": (EMPTY, "cai"),
        "nearSynonyms": (["应该", "应当", "得"], [
            "应该 (yīnggāi): nên, nghĩa như 该; 该……了 hay dùng để báo đã đến lúc. 我们该走了。",
            "应当 (yīngdāng): như 应该, trang trọng hơn.",
            "得 (děi): phải, vì hoàn cảnh bắt buộc (khẩu ngữ). 太晚了，我得回家了。"])}),
    "v-939": ("应该", {"nearSynonyms": (["应当", "必须", "得"], [
        "必须 (bìxū): bắt buộc phải, mạnh hơn 应该 (nên). 上课必须带书。",
        "得 (děi): phải, vì hoàn cảnh (khẩu ngữ). 九点上课，我得走了。",
        "应当 (yīngdāng): như 应该, trang trọng hơn."])}),
    "v-587": ("得", {"nearSynonyms": (["必须", "应该", "要"], [
        "必须 (bìxū): bắt buộc phải, mạnh và trang trọng hơn 得. 进门必须换鞋。",
        "应该 (yīnggāi): nên (lời khuyên, lẽ phải), không nhấn sự bắt buộc. 你应该多喝水。",
        "要 (yào): cần, phải; phủ định cũng là 不用. 明天要早起。"])}),
    "v-96": ("觉得", {"nearSynonyms": (["感觉", "认为", "以为"], [
        "感觉 (gǎnjué): cảm thấy; còn là danh từ 'cảm giác'. 我感觉有点儿冷。",
        "认为 (rènwéi): cho rằng, nhận định đã cân nhắc, trang trọng hơn 觉得. 我认为这个办法很好。",
        "以为 (yǐwéi): tưởng, mà thực tế không phải vậy. 我以为他走了，原来他还在。"])}),
    "v-641": ("刚", {"nearSynonyms": (["刚刚", "刚才", "才"], [
        "刚刚 (gānggāng): vừa mới, như 刚 nhưng nhấn hơn. 我刚刚到。",
        "刚才 (gāngcái): lúc nãy, danh từ thời gian, đứng được trước chủ ngữ. 刚才他来过。 Nói 他刚来两天, không nói 刚才来两天.",
        "才 (cái): mới, muộn hơn mong đợi. 他十点才起床。"])}),
    "v-642": ("刚才", {"nearSynonyms": (["刚", "刚刚"], [
        "刚 (gāng): vừa mới, phó từ đứng sau chủ ngữ; theo sau được khoảng thời gian. 他刚来两天。",
        "刚刚 (gānggāng): vừa mới, phó từ như 刚. 我刚刚吃完饭。"])}),
    "v-261": ("一点儿", {"nearSynonyms": (["一些 (yìxiē)", "有点儿 (yǒudiǎnr)"], [
        "有点儿 (yǒudiǎnr): hơi, đứng trước tính từ, hay dùng khi chê, than. 今天有点儿冷。 一点儿 đứng sau: 便宜一点儿吧。",
        "一些 (yìxiē): một ít, một vài, dùng được với vật đếm được. 我买了一些水果。"])}),
    "v-265": ("有点儿", {"nearSynonyms": (["有些 (yǒuxiē)", "稍微 (shāowēi)"], [
        "一点儿 (yìdiǎnr): một chút, đứng sau tính từ hoặc trước danh từ. 快一点儿！ 喝一点儿水。",
        "有些 (yǒuxiē): hơi, như 有点儿 nhưng nghe trang nhã hơn. 我有些累了。",
        "稍微 (shāowēi): hơi, một chút, thường đi với 一点儿, 一下. 请稍微等一下。"])}),
    "v-352": ("还是", {"nearSynonyms": (["或者", "仍然"], [
        "或者 (huòzhě): hoặc, trong câu kể; câu hỏi lựa chọn dùng 还是. 我周末看书或者看电影。",
        "仍然 (réngrán): vẫn, như 还是 'vẫn' nhưng trang trọng hơn. 他仍然住在那儿。"])}),
    "v-491": ("正", {"memoryTipVi": (
        "Chữ 正 gồm các nét ngang dọc vuông vắn ngay hàng thẳng lối nên nghĩa gốc là 'ngay, thẳng, chính'. Khi chỉ thời "
        "gian ngay tại khoảnh khắc này, nó mang nghĩa 'đang' hoặc 'đúng lúc'.",
        "Chữ 正 có các nét ngang dọc vuông vắn, ngay hàng thẳng lối: dễ nhớ với nghĩa 'ngay, thẳng, chính'. Nói về thời "
        "gian, 'ngay lúc này' thành nghĩa 'đang' hoặc 'đúng lúc'.")}),
}


def layout(raw: str, d):
    for dump in (lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":")),
                 lambda x: json.dumps(x, ensure_ascii=False, indent=2)):
        if dump(d) == raw:
            return dump
    return None


def step(v, key: str):
    if isinstance(v, list) and key.isdigit():
        return v[int(key)] if int(key) < len(v) else None
    return v.get(key) if isinstance(v, dict) else None


def get(v: dict, path: str):
    for key in path.split("."):
        v = step(v, key)
    return v


def put(v: dict, path: str, value) -> None:
    keys = path.split(".")
    for key in keys[:-1]:
        v = step(v, key)
    v[int(keys[-1]) if isinstance(v, list) else keys[-1]] = value


def is_empty(x) -> bool:
    return x is None or x == "" or x == []


def main() -> int:
    done: set[tuple[str, str]] = set()
    kept: list[str] = []
    for name in ["hsk1.json", "hsk2.json", "hsk3.json", "hsk-all.json"]:
        path = os.path.join(DATA, name)
        with open(path, encoding="utf-8") as f:
            raw = f.read()
        words = json.loads(raw)
        dump = layout(raw, words)
        if dump is None:
            print(f"{name}: unknown JSON layout, not touched")
            return 1
        changed = 0
        for v in words:
            fix = FIXES.get(v.get("id"))
            if not fix:
                continue
            word, fields = fix
            if v.get("simplified") != word:
                print(f"{name}: {v['id']} is {v.get('simplified')}, not {word}; skipped")
                return 1
            for field, (old, new) in fields.items():
                cur = get(v, field)
                if cur == new:
                    done.add((v["id"], field))
                elif (old is EMPTY and is_empty(cur)) or cur == old:
                    put(v, field, new)
                    done.add((v["id"], field))
                    changed += 1
                elif name != "hsk-all.json":
                    kept.append(f"{v['id']} {word} {field}: {cur!r}")
        if changed:
            with open(path, "w", encoding="utf-8", newline="") as f:
                f.write(dump(words))
        print(f"{name}: {changed} fields changed")
    for line in kept:
        print("kept (value differs from the expected old one):", line)
    missing = sorted(f"{i} {f}" for i, (_, fields) in FIXES.items() for f in fields if (i, f) not in done)
    if missing:
        print("not applied:", ", ".join(missing))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
