# Báo cáo kiểm toán học liệu trực quan và chất lượng sư phạm (M25)

Ngày kiểm toán: 2026-12-04. Cơ sở đối chiếu: bản phát hành tại commit `cfaece3`.

## 1. Kết luận tổng quan

Kiểm toán thực tế trên toàn bộ mã nguồn, thư mục `public/` và 12 tệp dữ liệu trong `public/data/` cho thấy **phiên bản trước mới đạt về kiến trúc phần mềm, schema kỹ thuật và số lượng khung bài học, nhưng thiếu gần như hoàn toàn học liệu trực quan thực sự và mắc tình trạng sinh nội dung theo khuôn mẫu lặp lại ở quy mô lớn**.

## 2. Kiểm toán hình ảnh học tập thực tế

- Số lượng hình ảnh học tập thực tế đang phục vụ bài học: **0 tệp** (`1` tệp trong `public/` chỉ gồm biểu tượng ứng dụng `public/icons/hanpath-icon.svg`).
- Thư mục `docs/screenshots/` có 11 ảnh chụp giao diện phục vụ nghiệm thu kỹ thuật; không có bất kỳ ảnh nào trong số này là học liệu dạy từ vựng, chữ Hán, ngữ pháp hay văn hóa.
- Kết quả đối chiếu với mục tiêu trực quan:
  - Từ vựng bằng hình ảnh: `0 / 1.500`
  - Minh họa cấu tạo chữ Hán (ngoài SVG nét viết đơn thuần): `0 / 300` (mới có 3 nhóm họ chữ dạng text trong `HanziLabPage.tsx`)
  - Sơ đồ minh họa ngữ pháp: `0 / 250`
  - Tình huống giao tiếp và hội thoại truyện tranh có minh họa: `0 / 450` (`0 / 300` tình huống + `0 / 150` truyện tranh)
  - Bài luyện nói theo tranh: `0 / 300`
  - Bài luyện viết theo tranh: `0 / 200`
  - Minh họa bài đọc và truyện phân cấp: `0 / 400`
  - Hình ảnh khám phá văn hóa Trung Quốc có nguồn thật: `0 / 200`

## 3. Kiểm toán chất lượng sư phạm trên 12 bộ dữ liệu hiện có

| Phân hệ dữ liệu | Tổng số mục | Vấn đề chất lượng phát hiện trực tiếp trong dữ liệu | Tác động tới người học |
| :--- | ---: | :--- | :--- |
| Từ vựng (`vocab/hsk-all.json`) | 5,400 | **820 mục còn sót ký hiệu kỹ thuật CC-CEDICT** (`LT:...`, `[ge4]`, `CL:...`); **5,400/5,400 mục thiếu câu ví dụ `basicExample`**; 2 mục vẫn mở đầu bằng `họ `. | Nghĩa tiếng Việt còn thô, thiếu câu ví dụ tự nhiên ngay trong mục từ. |
| Chữ Hán (`hanzi/hsk-all.json`) | 1,940 | **320 chữ còn sót markup `LT:` / `[...]`** trong nghĩa tiếng Việt; phần giải thích cấu tạo hiện có mới dừng ở chuỗi mô tả ngắn chưa có hình đối chiếu bộ thủ và cặp dễ nhầm. | Khó hình dung cấu tạo hình thanh và phân biệt cặp chữ giống nhau. |
| Ngữ pháp (`grammar/hsk1-6.json`) | 465 | **452/465 mục dùng câu mô tả chung** (`Mục ngữ pháp chính thức HSK...`); **452/465 mục chưa có câu ví dụ thực tế** (chỉ ghi `Tham khảo từ điển và bài học HSK`). | Người học cấp HSK 1 đến 6 không hiểu cách dùng thực sự của phần lớn các điểm ngữ pháp ngoài 13 mục đầu. |
| Bài học (`lessons.json`) | 300 | **300/300 bài (100%) dùng chung một câu mở đầu hội thoại nhân bản** (`A：请问，我们今天先学习“X”吗？`); **300/300 bài có cảnh báo lỗi giống hệt khung**; 300/300 bài chưa có minh họa và thiếu 6/7 nút hỗ trợ tự học lại. | Hội thoại 300 bài giống hệt nhau chỉ thay 1 từ khóa, gây nhàm chán và không rèn ngữ cảnh đời sống. |
| Bài đọc (`readings.json`) | 925 | **406/925 bài sinh từ 3 khuôn mẫu lặp lại**. Độ dài trung bình gần như không tăng theo cấp: HSK 1 (51.6 chữ, 3.0 câu), HSK 5 (59.2 chữ, 3.0 câu), HSK 6 (59.0 chữ, 3.0 câu). | Bài đọc HSK 5 và HSK 6 dài ngang HSK 1, không tạo được trải nghiệm đọc truyện dài hay văn bản nghị luận chuyên sâu. |
| Từ dễ nhầm (`confusables.json`) | 520 | **500/520 nhóm dùng cùng một câu giải thích khuôn mẫu** (`Chỉ trùng một phần ngữ cảnh rất hẹp...`). | Chỉ 20 nhóm đầu có chiều sâu phân tích thật, 500 nhóm mở rộng ở M21 giải thích chung chung. |
| Bài viết (`writings.json`) | 504 | **354/504 đề dùng chung mẫu nhắc từ khóa**, chưa có chế độ viết theo tranh hay sắp xếp chuỗi tranh. | Chưa kích thích khả năng quan sát và diễn đạt tự nhiên theo tình huống. |
| Luyện dịch (`translations.json`) | 3,024 | Tổng 3,024 câu nhưng **chỉ có 2,314 câu tiếng Trung duy nhất (710 câu trùng lặp)** do vòng lặp khuôn mẫu từ `m21_expand_curriculum.py`. | Lặp lại quá nhiều khung câu như `在日常交流中...` và `这篇短文详细...`. |
| Luyện nói (`speakings.json`) | 1,008 | **996/1,008 đề dùng chung mẫu** `请结合“X”谈谈你对...`; không có tranh minh họa để luyện miêu tả hay kể chuyện. | Chưa phân tách rõ bài luyện giao tiếp và nhiệm vụ HSKK chính thức trên giao diện thực hành theo tranh. |
| Luyện nghe (`listenings.json`) | 216 | **208/216 bài dùng chung câu hỏi số 1 giống hệt nhau** (`Ý nào đúng với câu đầu tiên trong đoạn nghe?`). | Câu hỏi đơn điệu, chưa khai thác thông tin ngụ ý hay chi tiết tình huống. |
| Ngân hàng đề (`exam-pool.json`) | 1,306 | Chỉ có **921 nội dung `stimulusZh` độc nhất trong 1,306 câu**. Nút thắt nghiêm trọng nhất nằm ở `fill_blank` (160 câu nhưng chỉ 4 câu gốc), `sentence_order` (45 câu chỉ 4 gốc), `error_find` (30 câu chỉ 4 gốc). | 60 bộ đề thi thử tái sử dụng lặp lại nhiều câu giống hệt nhau ở phần điền khuyết, sắp xếp đoạn và tìm câu sai. |

## 4. Chi tiết số câu độc nhất trong ngân hàng đề thi hiện tại

| Dạng câu hỏi trong `exam-pool.json` | Tổng số câu trong pool | Số `stimulusZh` thực sự khác nhau |
| :--- | ---: | ---: |
| `argument_essay` | 10 | 10 |
| `error_find` | 30 | 4 |
| `essay` | 30 | 30 |
| `fill_blank` | 160 | 4 |
| `hanzi_fill` | 40 | 37 |
| `image_choice` | 100 | 100 |
| `matching` | 110 | 110 |
| `mcq` | 621 | 495 |
| `sentence_order` | 45 | 4 |
| `summary_essay` | 10 | 10 |
| `true_false` | 90 | 90 |
| `word_order` | 60 | 27 |

## 5. Kiểm tra khả năng tự học lại ("Dạy lại kiến thức") trong `LessonPlayerPage.tsx`

Hiện chưa triển khai **7/7 nút tương tác tự học lại** (`Tôi chưa hiểu`, `Giải thích lại`, `Cho ví dụ dễ hơn`, `Cho thêm hình minh họa`, `Tại sao câu này sai?`, `Luyện thêm`) khi người học bấm vào kiến thức khó trong bài học.

## 6. Kế hoạch khắc phục ngay trong các milestone tiếp theo (M26 đến M35)

1. **M26**: Thiết lập image pipeline tập trung (`ASSET_MANIFEST.json`, `IMAGE_CREDITS.md`, kiểm tra định dạng WebP/SVG, không hotlink, cache PWA thông minh theo cấp độ).
2. **M27 đến M32**: Bổ sung tối thiểu **3.600 tài nguyên học liệu trực quan độc lập** cho Từ vựng (1.500+), Chữ Hán (300+), Ngữ pháp (250+), Hội thoại và Truyện tranh (300+150), Luyện nói theo tranh (300+), Luyện viết theo tranh (200+), Truyện/Bài đọc có minh họa và series liên hoàn (400+), Khám phá văn hóa Trung Quốc bằng ảnh tư liệu thật từ Wikimedia Commons (200+).
3. **M33**: Dọn sạch 100% ký hiệu CC-CEDICT, bổ sung ví dụ cho toàn bộ 5.400 từ và 465 điểm ngữ pháp, viết lại hội thoại/bài đọc phân cấp chiều sâu (HSK 5 đến 6 văn bản dài thực sự), khử trùng lặp 3.024 câu dịch và mở rộng đa dạng ngân hàng 60 bộ đề thi, đồng thời gắn đủ 7 nút tự học lại trong `LessonPlayerPage.tsx`.
