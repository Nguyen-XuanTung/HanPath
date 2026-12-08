# Báo cáo kiểm toán kho ngữ pháp HanPath (GA01 Baseline)

- **Ngày kiểm toán**: 2026-12-08
- **Commit kiểm tra**: `fa058b20a8e97837007f6778c05e68a1b0fbbfe9`
- **Phiên bản đề cương chính thức đang dùng**: `hsk-3.0-2025-11` (`新版HSK考试大纲1219.pdf`, công bố 11/2025, hiệu lực trên bìa 07/2026), tách bạch với `gf0025-2021` và `hsk-2.0-2012`.

## 1. Số liệu thực tế tại baseline

| Tệp / Kho học liệu | Số lượng thực tế | Phân bố cấp HSK | Ghi chú cấu trúc |
| :--- | :---: | :--- | :--- |
| `public/data/grammar/hsk1-6.json` | 465 điểm | HSK 1: 69, HSK 2: 78, HSK 3: 99, HSK 4: 97, HSK 5: 71, HSK 6: 51 | Gồm 13 mục tổng hợp `gram-*` và 452 dòng `syl-g-*` |
| `public/data/grammar/hsk1-6-syllabus.json` | 452 dòng | HSK 1: 66, HSK 2: 75, HSK 3: 96, HSK 4: 95, HSK 5: 70, HSK 6: 50 | Dữ liệu trích trực tiếp từ đề cương HSK 3.0 (11/2025) |
| `public/data/playbook/grammar-playbook.json` | 60 mục | HSK 1: 5, HSK 2: 13, HSK 3: 13, HSK 4: 15, HSK 5: 9, HSK 6: 5 | 28 nhóm thực dụng, nhiều mục lặp khung mở rộng |
| `public/data/visual/grammar-diagrams.json` | 255 sơ đồ | HSK 1: 52, HSK 2: 41, HSK 3: 51, HSK 4: 49, HSK 5: 36, HSK 6: 26 | Khớp 255 file `.svg` trong `public/assets/grammar/` |
| `public/data/confusables.json` | 520 nhóm | HSK 1: 88, HSK 2: 88, HSK 3: 88, HSK 4: 90, HSK 5: 83, HSK 6: 83 | 519 nhóm từ vựng (`vocabulary`), chỉ 1 nhóm cấu trúc (`structure`) |
| `public/data/lessons.json` | 300 bài | 50 bài mỗi cấp HSK 1 đến 6 | Tất cả 465 ID ngữ pháp được gắn vào `newGrammarIds` |
| `public/data/discovery/think-in-chinese.json` | 200 tình huống | HSK 1 đến 6 | Chưa liên kết trực tiếp theo `id` về kho ngữ pháp |

## 2. Các lỗ hổng và lỗi chất lượng phát hiện trực tiếp

1. **Giải thích sơ sài và còn nguyên văn bản rập khuôn**:
   - Toàn bộ 452/465 mục `syl-g-*` có `simpleMeaningVi` bắt đầu bằng mẫu rập khuôn `"Điểm ngữ pháp HSK ...: dùng '...' trong cụm ..."`.
   - 452/465 mục dùng cùng mẫu `whenToUseVi` (`"Dùng khi muốn nêu rõ ý liên quan tới ... trong câu khẳng định, phủ định hoặc hỏi..."`) và `whenNotToUseVi` (`"Không đặt '...' tách rời sai vị trí trước/sau chủ ngữ..."`).
   - 452/465 mục giữ nguyên nhãn phân loại tiếng Trung khô cứng (`词类`, `句子的类型`, `固定格式`, `短语`, `句子成分`, `动作的态`, `语素`, `特殊表达法`) thay vì nhóm chức năng học tập dễ hiểu.
   - Nhiều dòng syllabus dính số chú thích trang PDF trong đề cương gốc, ví dụ: `syl-g-1-26` (`12123 吧、了、吗、呢、呢、呢`), `syl-g-3-163` (`234 当然、其实、终于、才、才、就`), `syl-g-4-250` (`4514 才、就、并...`), `syl-g-1-16` (`1 都`).
2. **Thiếu cấu trúc đa chức năng và công thức thực thụ**:
   - Mỗi điểm ngữ pháp chỉ là một mảng phẳng gồm 1 `easyExamples` + 1 `advancedExamples`, chưa tách được nhiều cách dùng khác nhau của cùng một từ đa nghĩa như `就`, `才`, `都`, `还`, `了`, `过`, `着`, `差不多`, `一直`, `总是`, `已经`, `会`, `能`, `可以`, `要`, `想`, `再`, `又`.
   - Nhiều từ cốt lõi (như `刚才`, `有时候`, `后来`, `有点儿`, `不再`, `不一定`, `不得不`, hay từng từ trong các nhóm gộp `才/马上/先/刚/一直` ở `syl-g-3-159`) bị nhồi chung vào 1 dòng, khiến người học HSK 1-3 không thể tra cứu và luyện riêng từng cấu trúc.
   - `structureFormula` ở phần lớn mục `syl-g-*` chỉ chép lại nguyên chuỗi tên từ vựng (ví dụ `structureFormula: "可能"` hoặc `"帮忙、游泳、跳舞、跑步"`), không thể hiện thành phần cố định, bắt buộc và tùy chọn.
3. **Ví dụ thiếu, trùng lặp và lệch cấu trúc**:
   - Tổng số ví dụ trong `hsk1-6.json` chỉ có 930 lượt (876 câu duy nhất, 54 bản sao trùng lặp nguyên văn giữa các điểm ngữ pháp).
   - Qua đối chiếu token cấu trúc, 71/465 `easyExamples` và 383/465 `advancedExamples` không chứa cấu trúc cần minh họa do bản vá câu tự nhiên trước đây (M37b) thay câu văn rời rạc không giữ từ khóa ngữ pháp (ví dụ: `gram-1-negation-bu-mei` lấy ví dụ trời tạnh mưa không có `不` hay `没`; `syl-g-2-70` (`可能`) dùng câu vô nghĩa `"如今越来越多的年轻人开始关注可能"`; `syl-g-2-71` (`帮忙`) đặt `帮忙` như danh từ chủ ngữ `"其中帮忙带来了明显变化"`).
4. **Thiếu lỗi sai thường gặp, đối chiếu và bài luyện ngữ pháp riêng**:
   - 452/465 mục có `commonErrors: []`.
   - 464/465 mục có `similarStructureComparison: []`.
   - `confusables.json` mới có 1 nhóm `kind: "structure"` (`conf-suiran-jinguan`), thiếu hàng loạt cặp cấu trúc dễ nhầm trọng tâm (như `一直 vs 总是`, `总是/经常/常常`, `就 vs 才`, `还 vs 又`, `只要……就 vs 只有……才`, `虽然……但是 vs 即使……也`).
   - Hệ thống chưa có ngân hàng bài luyện ngữ pháp đa dạng (16 dạng) và chưa có trạng thái theo dõi tiến độ từng điểm ngữ pháp trong IndexedDB.
5. **Trùng lặp và lệch liên kết giữa Grammar Academy, Grammar Playbook và bài học**:
   - 55/60 mục trong `public/data/playbook/grammar-playbook.json` trỏ `relatedGrammarIds` lệch sang ID không liên quan do phân bổ vòng tròn (ví dụ `gpb-004` `是……的` trỏ tới `syl-g-2-67` `面` và `syl-g-2-68` `左、右`; `gpb-007` `比字句` không trỏ tới `gram-2-compare-bi`).
   - `lessons.json` gắn `newGrammarIds` theo thứ tự ghép cứng chứ chưa đối chiếu hết ngữ cảnh bài học.
6. **Sơ đồ SVG ngữ pháp nhân bản khung**:
   - Tất cả 255 tệp SVG trong `public/assets/grammar/` chỉ sử dụng 5 bộ khung hình học lặp lại (`123` tệp khung điều kiện-kết quả, `101` tệp khung công thức 3 tầng, `16` tệp trục thời gian, `8` tệp thang đo, `7` tệp luồng tác động), không phản ánh riêng biệt từng hiện tượng như hướng chuyển động `来/去`, đối chiếu `正在/已经/还没`, hay cổng điều kiện `只要 vs 只有`.
7. **Khoảng trống về giao diện, tìm kiếm và xuất cẩm nang**:
   - Chưa có chế độ đọc Học nhanh / Đầy đủ cho từng bài ngữ pháp, chưa bật/tắt Pinyin & nghĩa Việt độc lập ngay trong bài ngữ pháp, chưa tích hợp mục "Cách dùng và ngữ pháp" vào từ điển tra cứu nhanh (`GlobalDictionaryDrawer`), chưa có tra ngữ pháp trong câu chuyện (`StoryLibraryPage`) và xuất cẩm nang PDF ngữ pháp tùy chỉnh theo cấp HSK.

## 3. Chiến lược nâng cấp thống nhất (GA02-GA15)

- **Một nguồn chân lý duy nhất**: Nâng cấp trực tiếp `public/data/grammar/hsk1-6.json` kết hợp các mảnh tải lười theo cấp (`handbook-hsk1..6.json`, `exercises-hsk1..6.json`, `comparisons.json`, `word-usage-index.json`), không tạo Grammar Academy V2 song song.
- **Bảo toàn 100% ID cũ**: Giữ nguyên toàn bộ 465 ID hiện có (`gram-*` và `syl-g-*`), tạo thêm `id-mapping.json` và các mục độc lập mới `gh-{level}-*` cho các từ/cấu trúc tách từ dòng gộp để mọi dữ liệu FSRS, ghi chú, bookmark và bài học cũ hoạt động bình thường.
- **Tài nguyên minh họa độc lập**: Thiết kế lại toàn bộ SVG ngữ pháp với nhiều dạng hình học chuyên biệt (trục thời gian, sơ đồ hướng chuyển động, cặp trạng thái trước/sau, thang mức độ, sơ đồ luồng `把/被`, cổng logic liên từ) và kiểm định độ đa dạng cấu trúc trước khi cập nhật `ASSET_MANIFEST.json`.
