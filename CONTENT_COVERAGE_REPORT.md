# Báo cáo độ phủ học liệu HanPath (HSK 3.0)

Báo cáo này được sinh tự động bằng mã kiểm toán `scripts/generate_audit_reports.ts` từ dữ liệu thực tế trong `public/data/` vào ngày 2026-12-04.

## 1. Tổng hợp quy mô toàn nền tảng

| Hạng mục | Số lượng thực tế đo được | Ghi chú kiểm chứng |
| :--- | ---: | :--- |
| Từ vựng HSK 3.0 (HSK 1 đến 6) | 5,400 | Phủ 100% trong bài học (5400/5400) |
| Chữ Hán nhận diện | 1,940 | Phủ 100% trong bài học (1940/1940) |
| Chữ Hán viết tay bắt buộc | 700 | Phân bổ 0 / 100 / 150 / 150 / 150 / 150 |
| Dữ liệu nét vẽ chữ Hán offline | 1,940 | Khớp đủ 1940 chữ nhận diện |
| Mục đồng hình tách nghĩa riêng | 61 | Giữ đúng chỉ số `homographIndex` |
| Từ điển mở rộng ngoài HSK | 30,000 | Nguồn CC BY-SA 4.0 |
| Điểm ngữ pháp HSK 1 đến 6 (Học viện ngữ pháp) | 571 | 465 từ đề cương 11/2025 + 106 chuyên đề thực dụng `gh-*`, 1.167 cách dùng, 4.770 ví dụ, 1.717 bài luyện 16 dạng |
| Bảng phân biệt cấu trúc dễ nhầm | 131 | Kèm 524 bài tập phân biệt chi tiết sắc thái và ngoại lệ |
| Sơ đồ SVG ngữ pháp trực quan | 361 | 28 họ sơ đồ ngữ nghĩa duy nhất, tích hợp từ khóa & ví dụ thực tế |
| Nhóm từ dễ nhầm (Vocabulary) | 520 | Kèm 1.020 bài tập phân biệt |
| Bài học 10 bước có cấu trúc | 300 | 50 bài mỗi cấp từ HSK 1 đến 6 |
| Bài đọc hiểu văn xuôi và thực dụng | 408 | Đủ thể loại: tin nhắn, thư, nhật ký, truyện, báo chí |
| Hội thoại theo ngữ cảnh | 324 | 300 trong bài học + 24 trong Reading Studio |
| Nhiệm vụ luyện viết | 504 | Đủ dạng từ đặt câu đến bài luận |
| Câu luyện dịch Việt sang Trung | 3,024 | Kèm phương án đúng mở rộng |
| Nhiệm vụ luyện nói và HSKK | 1,008 | Phủ 152 chủ đề |
| Bài luyện nghe | 216 | Đủ 9 chế độ nghe (424 câu hỏi) |
| Bách khoa chủ đề giao tiếp | 152 | Thuộc 38 lĩnh vực đời sống |
| Ngân hàng câu hỏi thi thử HSK | 3,940 | Tổng hợp thành 60 bộ đề thi HSK 1 đến 6 (0% trùng câu giữa 10 đề cùng cấp) |
| Ngân hàng đề đánh giá độc lập | 394 | Tách biệt 100% với kho luyện tập cho cả 6 cấp HSK 1 đến 6 |
| Tổng bài tập rèn kỹ năng nhỏ | 12,584 | Cộng dồn từ bài học, đọc, dịch, viết, nói, nghe, từ dễ nhầm, đề thi |

## 2. Phân bổ chi tiết theo từng cấp độ HSK 1 đến 6

| Cấp | Từ mới | Nhận diện | Viết tay | Ngữ pháp | Bài học | Đọc + Thoại | Viết | Dịch | Nói | Nghe |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| HSK 1 | 300 | 246 | 0 | 69 | 50 | 72 | 84 | 504 | 168 | 36 |
| HSK 2 | 200 | 125 | 100 | 78 | 50 | 72 | 84 | 504 | 168 | 36 |
| HSK 3 | 500 | 284 | 150 | 99 | 50 | 72 | 84 | 504 | 168 | 36 |
| HSK 4 | 1000 | 441 | 150 | 97 | 50 | 72 | 84 | 504 | 168 | 36 |
| HSK 5 | 1600 | 431 | 150 | 71 | 50 | 72 | 84 | 504 | 168 | 36 |
| HSK 6 | 1800 | 413 | 150 | 51 | 50 | 72 | 84 | 504 | 168 | 36 |
