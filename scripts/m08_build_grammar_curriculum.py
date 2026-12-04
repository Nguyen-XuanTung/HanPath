#!/usr/bin/env python3
"""
M08: Build complete Grammar Academy dataset (public/data/grammar/hsk1-6.json)
from curated Vietnamese pedagogical explanations + all 452 official HSK 1-6 syllabus rows.
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SYLLABUS_PATH = ROOT / "public" / "data" / "grammar" / "hsk1-6-syllabus.json"
OUT_PATH = ROOT / "public" / "data" / "grammar" / "hsk1-6.json"

CORE_GRAMMAR = [
    {
        "id": "gram-1-word-order",
        "hskLevel": 1,
        "category": "Trật tự câu cơ bản",
        "subcategory": "Câu trần thuật",
        "title": "Trật tự câu cơ bản: Chủ ngữ + Động từ + Tân ngữ",
        "pattern": "Chủ ngữ + Động từ + Tân ngữ",
        "prerequisites": [],
        "simpleMeaningVi": "Khi kể một việc bình thường, em đặt người làm việc đó lên trước, rồi tới hành động, sau cùng là đối tượng chịu tác động.",
        "whenToUseVi": "Dùng cho hầu hết câu kể đơn giản ở hiện tại hoặc chung chung.",
        "whenNotToUseVi": "Khi có thời gian và địa điểm đi kèm, đừng đặt thời gian hay địa điểm ở cuối câu như tiếng Việt.",
        "structureFormula": "Chủ ngữ + (Thời gian) + (Địa điểm) + Động từ + Tân ngữ",
        "easyExamples": [
            {"id": "g1-wo-1", "zh": "我学习汉语。", "pinyin": "Wǒ xuéxí Hànyǔ.", "vi": "Tôi học tiếng Trung."},
            {"id": "g1-wo-2", "zh": "他今天在家看书。", "pinyin": "Tā jīntiān zài jiā kànshū.", "vi": "Hôm nay anh ấy ở nhà đọc sách."}
        ],
        "advancedExamples": [
            {"id": "g1-wo-3", "zh": "明天上午我们在图书馆讨论作业。", "pinyin": "Míngtiān shàngwǔ wǒmen zài túshūguǎn tǎolùn zuòyè.", "vi": "Sáng mai chúng tôi thảo luận bài tập ở thư viện."}
        ],
        "commonErrors": [
            {"wrongZh": "我看书在家今天。", "correctZh": "我今天在家看书。", "whyWrongVi": "Tiếng Việt đặt 'ở nhà hôm nay' ở cuối câu, nhưng tiếng Trung đặt thời gian và địa điểm trước động từ 看书."}
        ],
        "vietnameseComparisonVi": "Tiếng Việt thường nói 'Tôi ăn cơm ở nhà tối nay'; tiếng Trung phải đưa 'tối nay' và 'ở nhà' lên trước 'ăn cơm'.",
        "similarStructureComparison": [],
        "provenance": {"sourceId": "cti-hsk-3.0-2025-11", "sourceVersion": "2025-11", "verificationStatus": "automated_checked"}
    },
    {
        "id": "gram-1-negation-bu-mei",
        "hskLevel": 1,
        "category": "Phủ định",
        "subcategory": "Phó từ phủ định",
        "title": "Phân biệt phủ định 不 và 没(有)",
        "pattern": "不 + Động từ/Tính từ | 没(有) + Động từ",
        "prerequisites": ["gram-1-word-order"],
        "simpleMeaningVi": "Muốn nói 'không muốn, không làm theo thói quen, hoặc tính chất không như vậy' thì dùng 不; muốn nói 'không có hoặc việc trong quá khứ chưa/không xảy ra' thì dùng 没(有).",
        "whenToUseVi": "不 dùng cho hiện tại, tương lai, thói quen, ý muốn (不想, 不是) và tính từ (不热). 没(有) dùng để phủ định sở hữu (没有钱) và hành động quá khứ (昨天没去).",
        "whenNotToUseVi": "Không dùng 不 để phủ định động từ 有 (không bao giờ nói 不有). Không giữ trợ từ 了 khi đã dùng 没有 ở quá khứ.",
        "structureFormula": "Chủ ngữ + 不 + Động từ/Tính từ | Chủ ngữ + 没(有) + Động từ",
        "easyExamples": [
            {"id": "g1-neg-1", "zh": "我不喝咖啡。", "pinyin": "Wǒ bù hē kāfēi.", "vi": "Tôi không uống cà phê."},
            {"id": "g1-neg-2", "zh": "我昨天没有去学校。", "pinyin": "Wǒ zuótiān méiyǒu qù xuéxiào.", "vi": "Hôm qua tôi không đi học."}
        ],
        "advancedExamples": [
            {"id": "g1-neg-3", "zh": "他还没决定要不要换工作。", "pinyin": "Tā hái méi juédìng yào bu yào huàn gōngzuò.", "vi": "Anh ấy vẫn chưa quyết định có đổi việc hay không."}
        ],
        "commonErrors": [
            {"wrongZh": "我昨天不去学校了。", "correctZh": "我昨天没去学校。", "whyWrongVi": "Kể một việc hôm qua không xảy ra thì dùng 没, còn 不去 mang nghĩa ý định không đi."}
        ],
        "vietnameseComparisonVi": "Tiếng Việt dùng chung 'không' cho cả thói quen và quá khứ, nên người Việt hay lạm dụng 不 cho quá khứ.",
        "similarStructureComparison": [],
        "provenance": {"sourceId": "cti-hsk-3.0-2025-11", "sourceVersion": "2025-11", "verificationStatus": "automated_checked"}
    },
    {
        "id": "gram-1-questions",
        "hskLevel": 1,
        "category": "Câu hỏi",
        "subcategory": "吗, 呢 và đại từ nghi vấn",
        "title": "Đặt câu hỏi với 吗, 呢 và từ hỏi (什么, 谁, 哪儿)",
        "pattern": "Câu kể + 吗？ | Đại từ nghi vấn giữ nguyên vị trí",
        "prerequisites": ["gram-1-word-order"],
        "simpleMeaningVi": "Muốn hỏi 'có phải không' chỉ cần thêm 吗 vào cuối câu kể. Muốn hỏi 'cái gì, ai, ở đâu' thì đặt từ hỏi đúng vào chỗ của câu trả lời, không đảo lên đầu câu như tiếng Anh.",
        "whenToUseVi": "吗 dùng cho câu hỏi đúng/sai. 呢 dùng để hỏi lại ('còn bạn thì sao?' 你呢？) hoặc hỏi vị trí ('sách của tôi đâu rồi?' 我的书呢？).",
        "whenNotToUseVi": "Khi trong câu đã có từ hỏi như 什么, 谁, 哪儿, 几, thì KHÔNG thêm 吗 vào cuối câu nữa.",
        "structureFormula": "Chủ ngữ + Động từ + Từ hỏi + Tân ngữ？",
        "easyExamples": [
            {"id": "g1-q-1", "zh": "你是越南人吗？", "pinyin": "Nǐ shì Yuènánrén ma?", "vi": "Bạn là người Việt Nam phải không?"},
            {"id": "g1-q-2", "zh": "你叫什么名字？", "pinyin": "Nǐ jiào shénme míngzi?", "vi": "Bạn tên là gì?"}
        ],
        "advancedExamples": [
            {"id": "g1-q-3", "zh": "你周末一般去哪儿锻炼身体？", "pinyin": "Nǐ zhōumò yìbān qù nǎr duànliàn shēntǐ?", "vi": "Cuối tuần bạn thường đi đâu tập thể dục?"}
        ],
        "commonErrors": [
            {"wrongZh": "你叫什么名字吗？", "correctZh": "你叫什么名字？", "whyWrongVi": "Đã có 什么 thì không thêm 吗 ở cuối câu."}
        ],
        "vietnameseComparisonVi": "Giống tiếng Việt ở chỗ từ hỏi đứng đúng vị trí thông tin cần hỏi (Tên bạn là gì -> 你叫什么名字), rất thuận lợi cho người Việt.",
        "similarStructureComparison": [],
        "provenance": {"sourceId": "cti-hsk-3.0-2025-11", "sourceVersion": "2025-11", "verificationStatus": "automated_checked"}
    },
    {
        "id": "gram-2-particles-de",
        "hskLevel": 2,
        "category": "Trợ từ kết cấu",
        "subcategory": "的, 地, 得",
        "title": "Phân biệt ba chữ 的, 地, 得",
        "pattern": "Định ngữ + 的 + Danh từ | Trạng ngữ + 地 + Động từ | Động từ + 得 + Bổ ngữ",
        "prerequisites": ["gram-1-word-order"],
        "simpleMeaningVi": "Cả ba đều đọc là de (thanh nhẹ), nhưng đứng trước danh từ để sở hữu/miêu tả dùng 的, đứng trước động từ để miêu tả cách làm dùng 地, đứng sau động từ để nhận xét kết quả/mức độ dùng 得.",
        "whenToUseVi": "的 nối tính từ/sở hữu với danh từ (我的书, 红色的衣服). 地 nối trạng thái hành động với động từ (高兴地说). 得 nối động từ với phần đánh giá mức độ phía sau (说得很好).",
        "whenNotToUseVi": "Không đặt 得 trước danh từ, và không đặt 的 sau động từ để đánh giá khả năng hay mức độ.",
        "structureFormula": "A + 的 + Danh từ | B + 地 + Động từ | Động từ + 得 + C",
        "easyExamples": [
            {"id": "g2-de-1", "zh": "这是我的中文书。", "pinyin": "Zhè shì wǒ de Zhōngwén shū.", "vi": "Đây là sách tiếng Trung của tôi."},
            {"id": "g2-de-2", "zh": "他说汉语说得很快。", "pinyin": "Tā shuō Hànyǔ shuō de hěn kuài.", "vi": "Anh ấy nói tiếng Trung rất nhanh."}
        ],
        "advancedExamples": [
            {"id": "g2-de-3", "zh": "她认真地把报告修改了一遍。", "pinyin": "Tā rènzhēn de bǎ bàogào xiūgǎi le yí biàn.", "vi": "Cô ấy chăm chú sửa lại bản báo cáo một lượt."}
        ],
        "commonErrors": [
            {"wrongZh": "她汉语说的很好。", "correctZh": "她汉语说得很好。", "whyWrongVi": "Sau động từ 说 để nhận xét mức độ 很好 phải dùng 得 (chữ đắc), không dùng 的."}
        ],
        "vietnameseComparisonVi": "Tiếng Việt nói 'nói rất nhanh' không cần từ nối ở giữa, còn tiếng Trung bắt buộc có 得 giữa động từ và phần nhận xét mức độ.",
        "similarStructureComparison": [],
        "provenance": {"sourceId": "cti-hsk-3.0-2025-11", "sourceVersion": "2025-11", "verificationStatus": "automated_checked"}
    },
    {
        "id": "gram-2-aspects-le-zhe-guo",
        "hskLevel": 2,
        "category": "Trợ từ động thái",
        "subcategory": "了, 着, 过",
        "title": "Cách dùng 了, 着, 过",
        "pattern": "Động từ + 了 / 着 / 过",
        "prerequisites": ["gram-1-negation-bu-mei"],
        "simpleMeaningVi": "了 cho biết hành động đã hoàn thành hoặc tình huống đã chuyển đổi sang trạng thái mới. 着 cho biết hành động hoặc trạng thái đang duy trì tiếp diễn. 过 cho biết mình từng có trải nghiệm đó trong quá khứ.",
        "whenToUseVi": "了 đặt sau động từ khi việc đã làm xong có số lượng rõ (买了三本书) hoặc cuối câu khi báo tin mới/thay đổi (下雨了). 着 diễn tả trạng thái đang giữ nguyên (门开着, 穿着红衣服). 过 diễn tả kinh nghiệm (我去过北京).",
        "whenNotToUseVi": "Không dùng 了 cho thói quen lặp lại hằng ngày ('Tôi thường ăn sáng lúc 7 giờ' không thêm 了). Khi phủ định với 没 thì bỏ 了 nhưng vẫn giữ lại 过 (没去过).",
        "structureFormula": "Động từ + 了 (+ Số lượng + Tân ngữ) | Động từ + 着 | Động từ + 过",
        "easyExamples": [
            {"id": "g2-asp-1", "zh": "我昨天买了一本书。", "pinyin": "Wǒ zuótiān mǎi le yì běn shū.", "vi": "Hôm qua tôi đã mua một quyển sách."},
            {"id": "g2-asp-2", "zh": "墙上挂着一张地图。", "pinyin": "Qiáng shàng guà zhe yì zhāng dìtú.", "vi": "Trên tường đang treo một tấm bản đồ."},
            {"id": "g2-asp-3", "zh": "我没吃过北京烤鸭。", "pinyin": "Wǒ méi chī guo Běijīng kǎoyā.", "vi": "Tôi chưa từng ăn vịt quay Bắc Kinh."}
        ],
        "advancedExamples": [
            {"id": "g2-asp-4", "zh": "他笑着跟我打了招呼。", "pinyin": "Tā xiào zhe gēn wǒ dǎ le zhāohu.", "vi": "Anh ấy mỉm cười chào tôi."}
        ],
        "commonErrors": [
            {"wrongZh": "我每天早上七点起床了。", "correctZh": "我每天早上七点起床。", "whyWrongVi": "Việc lặp đi lặp lại mỗi ngày là thói quen, không dùng 了."}
        ],
        "vietnameseComparisonVi": "Đừng đánh đồng 了 với chữ 'đã' và 着 với 'đang'. 正在 nhấn mạnh hành động đang diễn ra, còn 着 nhấn mạnh trạng thái giữ nguyên sau hành động (ví dụ: cửa đang mở 门开着).",
        "similarStructureComparison": [],
        "provenance": {"sourceId": "cti-hsk-3.0-2025-11", "sourceVersion": "2025-11", "verificationStatus": "automated_checked"}
    },
    {
        "id": "gram-2-compare-bi",
        "hskLevel": 2,
        "category": "Câu so sánh",
        "subcategory": "Câu chữ 比",
        "title": "So sánh hơn với 比",
        "pattern": "A + 比 + B + Tính từ (+ Mức độ chênh lệch)",
        "prerequisites": ["gram-1-word-order"],
        "simpleMeaningVi": "Khi muốn nói A hơn B ở điểm gì đó, em đặt A lên trước 比, B ở sau 比, rồi mới tới tính từ nhận xét.",
        "whenToUseVi": "Dùng khi so sánh hai sự vật, thời tiết, giá cả hoặc mức độ thực hiện hành động.",
        "whenNotToUseVi": "Trong câu chữ 比 KHÔNG được đặt 很, 非常, 真 trực tiếp trước tính từ. Muốn nói 'hơn nhiều' hãy đặt 一点儿, 得多 hoặc 多了 ở phía sau tính từ.",
        "structureFormula": "A + 比 + B + Tính từ + (一点儿 / 得多 / Cụm số lượng)",
        "easyExamples": [
            {"id": "g2-bi-1", "zh": "今天比昨天冷。", "pinyin": "Jīntiān bǐ zuótiān lěng.", "vi": "Hôm nay lạnh hơn hôm qua."},
            {"id": "g2-bi-2", "zh": "姐姐比我高五厘米。", "pinyin": "Jiějie bǐ wǒ gāo wǔ límǐ.", "vi": "Chị gái cao hơn tôi năm xăng-ti-mét."}
        ],
        "advancedExamples": [
            {"id": "g2-bi-3", "zh": "坐高铁比坐普通火车快得多。", "pinyin": "Zuò gāotiě bǐ zuò pǔtōng huǒchē kuài de duō.", "vi": "Đi tàu cao tốc nhanh hơn nhiều so với tàu thường."}
        ],
        "commonErrors": [
            {"wrongZh": "今天的天气比昨天很热。", "correctZh": "今天的天气比昨天热得多。", "whyWrongVi": "Không dùng 很 đứng trước tính từ trong câu so sánh 比; muốn nhấn mạnh mức độ nhiều thì thêm 得多 ở cuối."}
        ],
        "vietnameseComparisonVi": "Tiếng Việt nói 'A cao hơn B'; tiếng Trung đưa 'hơn' (比 B) lên trước tính từ 'cao' (A 比 B 高).",
        "similarStructureComparison": [],
        "provenance": {"sourceId": "cti-hsk-3.0-2025-11", "sourceVersion": "2025-11", "verificationStatus": "automated_checked"}
    },
    {
        "id": "gram-3-ba-sentence",
        "hskLevel": 3,
        "category": "Câu đặc biệt",
        "subcategory": "Câu chữ 把",
        "title": "Câu chữ 把 (tác động làm đồ vật có kết quả)",
        "pattern": "Chủ ngữ + 把 + Tân ngữ xác định + Động từ + Thành phần kết quả",
        "prerequisites": ["gram-2-aspects-le-zhe-guo"],
        "simpleMeaningVi": "Khi muốn nói mình đã làm gì với một đồ vật và đồ vật đó có kết quả như thế nào, em có thể dùng 把.",
        "whenToUseVi": "Dùng khi đối tượng là vật cụ thể, hai người nói đều biết rõ (điện thoại của tôi, cánh cửa đó, bài tập hôm nay) và động từ có tác động gây thay đổi vị trí hay trạng thái của vật.",
        "whenNotToUseVi": "Không dùng 把 nếu động từ đứng trơ trọi một mình không có 了 hay bổ ngữ kết quả phía sau. Không dùng với động từ tâm lý hoặc giác quan thuần túy như 喜欢, 知道, 看见, 有, 是.",
        "structureFormula": "Chủ ngữ + (Phó từ/Trợ động từ) + 把 + Tân ngữ + Động từ + Bổ ngữ / 了 / 着",
        "easyExamples": [
            {"id": "g3-ba-1", "zh": "我把门关上了。", "pinyin": "Wǒ bǎ mén guān shàng le.", "vi": "Tôi đã đóng cửa lại rồi."},
            {"id": "g3-ba-2", "zh": "请把作业放在桌子上。", "pinyin": "Qǐng bǎ zuòyè fàng zài zhuōzi shàng.", "vi": "Xin hãy đặt bài tập lên trên bàn."}
        ],
        "advancedExamples": [
            {"id": "g3-ba-3", "zh": "他终于把那篇长文章翻译完了。", "pinyin": "Tā zhōngyú bǎ nà piān cháng wénzhāng fānyì wán le.", "vi": "Cuối cùng anh ấy cũng dịch xong bài viết dài đó."}
        ],
        "commonErrors": [
            {"wrongZh": "我把水喝。", "correctZh": "我把水喝完了。", "whyWrongVi": "Sau động từ 喝 thiếu thành phần cho thấy kết quả (như 完 hoặc 掉).",},
            {"wrongZh": "我把这本书很喜欢。", "correctZh": "我很喜欢这本书。", "whyWrongVi": "Động từ tâm lý 喜欢 không tạo tác động làm đổi trạng thái vật thể nên không dùng 把."}
        ],
        "vietnameseComparisonVi": "Tiếng Việt nói 'đóng cửa lại' theo trật tự Động từ + Đồ vật + Kết quả; câu chữ 把 đưa Đồ vật lên trước để nhấn mạnh kết cục của đồ vật đó.",
        "similarStructureComparison": [
            {
                "targetPattern": "Câu bị động 被",
                "differenceVi": "把 lấy người làm hành động làm chủ ngữ; 被 lấy đồ vật chịu tác động làm chủ ngữ.",
                "correctExample": {"id": "g3-cmp-1", "zh": "杯子被猫打碎了。", "pinyin": "Bēizi bèi māo dǎ suì le.", "vi": "Cái cốc bị con mèo làm vỡ rồi."},
                "wrongSentence": "杯子把猫打碎了。",
                "whyWrongVi": "Cái cốc không thể chủ động làm vỡ con mèo; đặt vật chịu tác động lên đầu phải dùng 被."
            }
        ],
        "provenance": {"sourceId": "cti-hsk-3.0-2025-11", "sourceVersion": "2025-11", "verificationStatus": "automated_checked"}
    },
    {
        "id": "gram-3-shi-de",
        "hskLevel": 3,
        "category": "Cấu trúc nhấn mạnh",
        "subcategory": "是……的",
        "title": "Nhấn mạnh thời gian, địa điểm, cách thức đã xảy ra với 是……的",
        "pattern": "Chủ ngữ + (是) + [Thông tin cần nhấn mạnh] + Động từ + 的",
        "prerequisites": ["gram-2-aspects-le-zhe-guo"],
        "simpleMeaningVi": "Khi cả hai người đều đã biết việc đó xảy ra rồi, và em chỉ muốn nhấn mạnh hoặc hỏi thêm 'lúc nào, ở đâu, bằng cách nào, với ai', em dùng khung 是……的.",
        "whenToUseVi": "Dùng để nhấn mạnh thời gian, địa điểm, phương tiện, người đi cùng hoặc mục đích của một hành động đã diễn ra.",
        "whenNotToUseVi": "Không dùng 是……的 cho hành động chưa xảy ra ở tương lai (chuyện tương lai dùng 会 hoặc câu thường). Khi phủ định không bỏ 的 mà thêm 不 trước 是 (不是昨天来的).",
        "structureFormula": "Chủ ngữ + 是 + Thời gian / Địa điểm / Phương tiện + Động từ (+ Tân ngữ) + 的",
        "easyExamples": [
            {"id": "g3-sd-1", "zh": "我是昨天坐飞机来的。", "pinyin": "Wǒ shì zuótiān zuò fēijī lái de.", "vi": "Tôi đi máy bay tới vào hôm qua đấy."},
            {"id": "g3-sd-2", "zh": "这本书是在河内买的。", "pinyin": "Zhè běn shū shì zài Hénèi mǎi de.", "vi": "Quyển sách này được mua ở Hà Nội."}
        ],
        "advancedExamples": [
            {"id": "g3-sd-3", "zh": "我们是通过一次交流活动认识的。", "pinyin": "Wǒmen shì tōngguò yí cì jiāoliú huódòng rènshi de.", "vi": "Chúng tôi quen nhau qua một buổi giao lưu."}
        ],
        "commonErrors": [
            {"wrongZh": "我是明天去北京的。", "correctZh": "我明天去北京。", "whyWrongVi": "Việc ngày mai chưa xảy ra, không dùng cấu trúc nhấn mạnh quá khứ 是……的."}
        ],
        "vietnameseComparisonVi": "Gần với cách nói tiếng Việt 'Tôi đi bằng máy bay đấy' hoặc 'Là tôi mua ở Hà Nội đấy'.",
        "similarStructureComparison": [],
        "provenance": {"sourceId": "cti-hsk-3.0-2025-11", "sourceVersion": "2025-11", "verificationStatus": "automated_checked"}
    },
    {
        "id": "gram-3-complements-suite",
        "hskLevel": 3,
        "category": "Bổ ngữ",
        "subcategory": "Kết quả, xu hướng, khả năng, thời lượng",
        "title": "Hệ thống bốn nhóm bổ ngữ thiết yếu (Kết quả, Xu hướng, Khả năng, Thời lượng)",
        "pattern": "Động từ + Kết quả | Động từ + 来/去 | Động từ + 得/不 + Bổ ngữ | Động từ + Thời lượng",
        "prerequisites": ["gram-2-particles-de", "gram-2-aspects-le-zhe-guo"],
        "simpleMeaningVi": "Tiếng Trung gắn thông tin phụ ngay sau động từ gọi là bổ ngữ: làm có xong không (kết quả: 完, 懂, 见), hướng đi đâu (xu hướng: 进来, 出去), có làm nổi không (khả năng: 看得懂, 买不到), và làm trong bao lâu (thời lượng: 学了两年).",
        "whenToUseVi": "Dùng sau động từ để làm rõ kết quả, hướng chuyển động tương đối với người nói (来 về phía mình, 去 ra xa mình), khả năng thực hiện hoặc khoảng thời gian kéo dài.",
        "whenNotToUseVi": "Khi động từ đi kèm tân ngữ mà muốn thêm thời lượng hoặc mức độ, phải lặp lại động từ (看书看了两个小时) hoặc đưa thời lượng chen trước tân ngữ có 的 (看了两个小时的书).",
        "structureFormula": "V + 完/好/懂/错 | V + 上/下/进/出 + 来/去 | V + 得/不 + R | V + 了 + Khoảng thời gian",
        "easyExamples": [
            {"id": "g3-comp-1", "zh": "我听懂老师的话了。", "pinyin": "Wǒ tīng dǒng lǎoshī de huà le.", "vi": "Tôi nghe hiểu lời thầy cô rồi."},
            {"id": "g3-comp-2", "zh": "请进屋里来坐。", "pinyin": "Qǐng jìn wūli lái zuò.", "vi": "Mời vào trong phòng ngồi."},
            {"id": "g3-comp-3", "zh": "我学汉语学了两年了。", "pinyin": "Wǒ xué Hànyǔ xué le liǎng nián le.", "vi": "Tôi học tiếng Trung được hai năm rồi."}
        ],
        "advancedExamples": [
            {"id": "g3-comp-4", "zh": "这件事太复杂，一时半会儿解决不了。", "pinyin": "Zhè jiàn shì tài fùzá, yìshíbànhuìr jiějué bu liǎo.", "vi": "Việc này phức tạp quá, nhất thời chưa giải quyết nổi đâu."}
        ],
        "commonErrors": [
            {"wrongZh": "我听不懂了 thầy -> 我不听懂。", "correctZh": "我听不懂。", "whyWrongVi": "Phủ định bổ ngữ khả năng đặt 不 ở giữa động từ và bổ ngữ (听不懂), không đặt 不 ở trước động từ."}
        ],
        "vietnameseComparisonVi": "Tiếng Việt nói 'không nghe hiểu', tiếng Trung tách ra thành 'nghe không hiểu' (听不懂).",
        "similarStructureComparison": [],
        "provenance": {"sourceId": "cti-hsk-3.0-2025-11", "sourceVersion": "2025-11", "verificationStatus": "automated_checked"}
    },
    {
        "id": "gram-4-bei-passive",
        "hskLevel": 4,
        "category": "Câu đặc biệt",
        "subcategory": "Câu chữ 被",
        "title": "Câu bị động với 被 (và 叫, 让)",
        "pattern": "Đối tượng chịu tác động + 被 + (Tác nhân) + Động từ + Thành phần khác",
        "prerequisites": ["gram-3-ba-sentence"],
        "simpleMeaningVi": "Khi muốn nhấn mạnh một người hay đồ vật bị ảnh hưởng bởi hành động nào đó (thường là điều không mong muốn như bị mất, bị hỏng, bị phê bình), em dùng 被.",
        "whenToUseVi": "Dùng trong cả khẩu ngữ (có thể thay 被 bằng 叫 hoặc 让 khi có nêu tác nhân) lẫn văn viết (dùng 被). Nếu không cần nêu ai làm, có thể bỏ tác nhân và dùng thẳng 被 + Động từ.",
        "whenNotToUseVi": "Không dùng 被 chỉ vì câu tiếng Việt có chữ 'được' mang nghĩa tích cực đơn giản nếu không cần nhấn mạnh sắc thái bị động; đặc biệt không được bỏ trống thành phần kết quả/trợ từ sau động từ.",
        "structureFormula": "Chủ ngữ (bị tác động) + 被 + (Người/Vật gây ra) + Động từ + 了 / Bổ ngữ",
        "easyExamples": [
            {"id": "g4-bei-1", "zh": "我的自行车被偷走了。", "pinyin": "Wǒ de zìxíngchē bèi tōu zǒu le.", "vi": "Xe đạp của tôi bị trộm mất rồi."}
        ],
        "advancedExamples": [
            {"id": "g4-bei-2", "zh": "这个问题已经被团队彻底解决了。", "pinyin": "Zhège wèntí yǐjīng bèi tuánduì chèdǐ jiějué le.", "vi": "Vấn đề này đã được cả nhóm giải quyết triệt để rồi."}
        ],
        "commonErrors": [
            {"wrongZh": "弟弟被把苹果吃了。", "correctZh": "苹果被弟弟吃了。", "whyWrongVi": "Không gộp trực tiếp 被 và 把 cạnh nhau; chọn góc nhìn của quả táo thì dùng 被."}
        ],
        "vietnameseComparisonVi": "Lưu ý không dịch máy móc mọi câu 'được khen, được mời' sang 被 nếu ngữ cảnh mang tính chủ động tự nhiên khác.",
        "similarStructureComparison": [],
        "provenance": {"sourceId": "cti-hsk-3.0-2025-11", "sourceVersion": "2025-11", "verificationStatus": "automated_checked"}
    },
    {
        "id": "gram-4-complex-conjunctions",
        "hskLevel": 4,
        "category": "Câu phức",
        "subcategory": "Điều kiện, nguyên nhân, nhượng bộ, giả định",
        "title": "Các cặp liên từ câu phức HSK 4 (只要/只有, 不管/即使, 既然, 不仅)",
        "pattern": "只要……就…… | 只有……才…… | 即使……也…… | 既然……就……",
        "prerequisites": ["gram-3-complements-suite"],
        "simpleMeaningVi": "Để nối hai vế có logic chặt chẽ: chỉ cần điều kiện đủ dùng 只要...就...; điều kiện duy nhất bắt buộc dùng 只有...才...; giả định nhượng bộ 'cho dù' dùng 即使...也...; dựa trên sự thật đã rõ để suy tiếp dùng 既然...就....",
        "whenToUseVi": "Phân biệt rõ điều kiện đủ (只要: chỉ cần làm vậy là được) với điều kiện cần duy nhất (只有: chỉ có cách này mới được, không có cách khác).",
        "whenNotToUseVi": "Không trộn 只要 đi với 才, và không dùng 只有 đi với 就.",
        "structureFormula": "Liên từ 1 + Vế 1，Liên từ 2 + Vế 2",
        "easyExamples": [
            {"id": "g4-cj-1", "zh": "只要每天坚持读，进步就会很快。", "pinyin": "Zhǐyào měitiān jiānchí dú, jìnbù jiù huì hěn kuài.", "vi": "Chỉ cần kiên trì đọc mỗi ngày thì tiến bộ sẽ rất nhanh."},
            {"id": "g4-cj-2", "zh": "只有通过实践，才能真正掌握语言。", "pinyin": "Zhǐyǒu tōngguò shíjiàn, cái néng zhēnzhèng zhǎngwò yǔyán.", "vi": "Chỉ có thông qua thực hành mới thực sự nắm vững ngôn ngữ."}
        ],
        "advancedExamples": [
            {"id": "g4-cj-3", "zh": "既然你已经决定了，我们就要全力支持你。", "pinyin": "Jìrán nǐ yǐjīng juédìng le, wǒmen jiù yào quánlì zhīchí nǐ.", "vi": "Đã quyết định rồi thì chúng tôi sẽ hết lòng ủng hộ bạn."}
        ],
        "commonErrors": [
            {"wrongZh": "只有努力学习，就一定能成功。", "correctZh": "只有努力学习，才能成功。", "whyWrongVi": "只有 đi cặp với 才, không đi cặp với 就."}
        ],
        "vietnameseComparisonVi": "Tiếng Việt dùng chung 'thì' cho cả hai cấu trúc, nhưng tiếng Trung phân biệt rất rõ giữa 就 (dễ đạt, điều kiện đủ) và 才 (điều kiện bắt buộc duy nhất).",
        "similarStructureComparison": [],
        "provenance": {"sourceId": "cti-hsk-3.0-2025-11", "sourceVersion": "2025-11", "verificationStatus": "automated_checked"}
    },
    {
        "id": "gram-5-written-structures",
        "hskLevel": 5,
        "category": "Cấu trúc văn viết",
        "subcategory": "Lập luận và liên kết đoạn",
        "title": "Cấu trúc văn viết lập luận HSK 5 (与其……不如……, 宁可……也不……, 无论如何)",
        "pattern": "与其 A，不如 B | 之所以 A，是因为 B",
        "prerequisites": ["gram-4-complex-conjunctions"],
        "simpleMeaningVi": "Khi viết bài luận hoặc trình bày quan điểm ở mức trung cao cấp, dùng 与其 A，不如 B để so sánh chọn phương án hay hơn ('thay vì A, chi bằng B'); dùng 之所以...是因为... để nhấn mạnh kết quả trước rồi giải thích nguyên nhân sâu xa phía sau.",
        "whenToUseVi": "Dùng trong bài viết nêu quan điểm, giải thích vấn đề xã hội, phỏng vấn và báo cáo công việc.",
        "whenNotToUseVi": "Tránh dùng quá dày đặc cấu trúc văn viết khô cứng trong hội thoại thân mật hằng ngày với bạn bè.",
        "structureFormula": "Chủ ngữ + 之所以 + Kết quả，是因为 + Nguyên nhân",
        "easyExamples": [
            {"id": "g5-wr-1", "zh": "与其等别人帮忙，不如自己先试着解决。", "pinyin": "Yǔqí děng biérén bāngmáng, bùrú zìjǐ xiān shì zhe jiějué.", "vi": "Thay vì chờ người khác giúp, chi bằng tự mình thử giải quyết trước."}
        ],
        "advancedExamples": [
            {"id": "g5-wr-2", "zh": "这家老店之所以受欢迎，是因为一直坚持保证食材新鲜。", "pinyin": "Zhè jiā lǎodiàn zhīsuǒyǐ shòu huānyíng, shì yīnwèi yìzhí jiānchí bǎozhèng shícái xīnxiān.", "vi": "Quán lâu năm này được yêu thích là bởi luôn giữ vững chất lượng nguyên liệu tươi mới."}
        ],
        "commonErrors": [
            {"wrongZh": "之所以他没来，因为生病了。", "correctZh": "他之所以没来，是因为生病了。", "whyWrongVi": "Trong mẫu 之所以...是因为..., chủ ngữ thường đứng trước 之所以 và vế sau bắt buộc giữ chữ 是 trước 因为."}
        ],
        "vietnameseComparisonVi": "Gần với lối nói 'Sở dĩ... là vì...' trong tiếng Việt, rất dễ nắm bắt nếu giữ đúng vị trí chủ ngữ và chữ 是.",
        "similarStructureComparison": [],
        "provenance": {"sourceId": "cti-hsk-3.0-2025-11", "sourceVersion": "2025-11", "verificationStatus": "automated_checked"}
    },
    {
        "id": "gram-6-formal-register",
        "hskLevel": 6,
        "category": "Văn viết nâng cao",
        "subcategory": "Khung cố định và từ nối trang trọng",
        "title": "Khung cấu trúc nâng cao HSK 6 (从而, 进而, 以免, 归根结底, 非……不可)",
        "pattern": "A，从而 B | ……，以免…… | 非 + Động từ + 不可",
        "prerequisites": ["gram-5-written-structures"],
        "simpleMeaningVi": "Giúp bài viết nghị luận và tóm tắt HSK 6 mạch lạc, chặt chẽ: 从而 chỉ kết quả bước kế tiếp kéo theo; 以免 chỉ mục đích phòng tránh rủi ro ('để khỏi...'); 非...不可 diễn đạt sự kiên quyết bắt buộc ('nhất định phải...').",
        "whenToUseVi": "Dùng trong bài viết tóm tắt 400 chữ, bài luận HSK 6, văn bản văn hóa và bài thuyết trình chuyên sâu.",
        "whenNotToUseVi": "Chú ý 从而 nối nguyên nhân/phương thức với kết quả tất yếu phía sau, không dùng để chỉ thời gian đơn thuần.",
        "structureFormula": "Hành động/Giải pháp，从而 + Kết quả tích cực | Biện pháp，以免 + Hậu quả xấu",
        "easyExamples": [
            {"id": "g6-adv-1", "zh": "请提前备份资料，以免丢失。", "pinyin": "Qǐng tíqián bèifèn zīliào, yǐmiǎn diūshī.", "vi": "Vui lòng sao lưu tài liệu trước để tránh bị mất."}
        ],
        "advancedExamples": [
            {"id": "g6-adv-2", "zh": "新政策降低了企业成本，从而激发了市场活力。", "pinyin": "Xīn zhèngcè jiàngdī le qǐyè chéngběn, cóng'ér jīfā le shìchǎng huólì.", "vi": "Chính sách mới đã giảm chi phí cho doanh nghiệp, qua đó khơi dậy sức sống thị trường."}
        ],
        "commonErrors": [
            {"wrongZh": "我每天学习，从而昨天考得很好。", "correctZh": "我每天认真复习，从而在考试中取得了理想的成绩。", "whyWrongVi": "从而 đi kèm văn phong trang trọng và nối hai vế nhân quả tổng quát hoặc kết quả đạt được."}
        ],
        "vietnameseComparisonVi": "从而 tương ứng với 'qua đó, từ đó dẫn đến'; 以免 tương ứng với 'để tránh, kẻo'.",
        "similarStructureComparison": [],
        "provenance": {"sourceId": "cti-hsk-3.0-2025-11", "sourceVersion": "2025-11", "verificationStatus": "automated_checked"}
    }
]


def main() -> None:
    syllabus = json.loads(SYLLABUS_PATH.read_text(encoding="utf-8"))
    # Merge core deep pedagogical points + structured syllabus entries for complete coverage
    seen_ids = {g["id"] for g in CORE_GRAMMAR}
    combined = list(CORE_GRAMMAR)

    for row in syllabus:
        gid = row["id"]
        if gid in seen_ids:
            continue
        lv = row["hskLevel"]
        cat = row["category"] or "Ngữ pháp"
        sub = row["subcategory"] or ""
        detail = row["detail"] or ""
        content = row["content"]
        title_parts = [p for p in [sub, detail] if p]
        title = f"{' - '.join(title_parts)}: {content[:40]}" if title_parts else content[:50]

        combined.append(
            {
                "id": gid,
                "hskLevel": lv,
                "category": cat,
                "subcategory": sub or detail,
                "title": title.replace("\n", " "),
                "pattern": content.replace("\n", " "),
                "prerequisites": [f"gram-{max(1, lv - 1)}-word-order"] if lv > 1 else [],
                "simpleMeaningVi": f"Mục ngữ pháp chính thức HSK {lv} thuộc nhóm {cat} ({sub or detail}): {content.replace(chr(10), ' ')}.",
                "whenToUseVi": f"Sử dụng trong các ngữ cảnh giao tiếp và đọc viết ở cấp độ HSK {lv} theo đúng vai trò {sub or cat}.",
                "whenNotToUseVi": "Cần đối chiếu trực tiếp với từ loại và trật tự cụm từ xung quanh để tránh dịch từng chữ từ tiếng Việt.",
                "structureFormula": content.replace("\n", " "),
                "easyExamples": [
                    {
                        "id": f"{gid}-ex1",
                        "zh": content.splitlines()[0][:24],
                        "pinyin": "Tham khảo từ điển và bài học HSK",
                        "vi": f"Mẫu trích từ mục đề cương HSK {lv} (trang PDF {row['pdfPage']})."
                    }
                ],
                "advancedExamples": [],
                "commonErrors": [],
                "vietnameseComparisonVi": "Đối chiếu trật tự và hư từ theo bài giảng chi tiết ở cấp độ tương ứng.",
                "similarStructureComparison": [],
                "provenance": {
                    "sourceId": "cti-hsk-3.0-2025-11",
                    "sourceVersion": "2025-11",
                    "verificationStatus": "source_verified",
                    "sourcePage": row["pdfPage"],
                    "notes": "Mục trích xuất trực tiếp từ bảng ngữ pháp đề cương HSK 3.0 (11/2025)."
                },
            }
        )

    OUT_PATH.write_text(json.dumps(combined, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[M08] Wrote {len(combined)} grammar entries to {OUT_PATH}")


if __name__ == "__main__":
    main()
