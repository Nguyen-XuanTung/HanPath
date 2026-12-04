# Báo cáo chất lượng sư phạm HanPath (Trước M25 và Sau M33)

Báo cáo đối chiếu tự động ngày 2026-12-04 giữa kết quả kiểm toán gốc tại commit `cfaece3` (M25) và dữ liệu thực tế hiện tại trong `public/data/`.

| Chỉ số kiểm định chất lượng | Trước nâng cấp (M25) | Sau nâng cấp (Hiện tại) | Kết quả |
| :--- | ---: | ---: | :--- |
| Lỗi ký hiệu CC-CEDICT trong từ vựng (`LT:` / `[...]`) | 820 | 0 | Đã làm sạch 100% |
| Từ vựng có câu ví dụ cơ bản `basicExample` | 0 / 5.400 | 5,400 / 5,400 | Phủ 100% |
| Lỗi ký hiệu CC-CEDICT trong chữ Hán | 320 | 0 | Đã làm sạch 100% |
| Ngữ pháp dùng câu giải thích khuôn mẫu | 452 / 465 | 0 / 465 | Đã viết rõ ràng |
| Ngữ pháp thiếu câu ví dụ hoàn chỉnh | 452 / 465 | 0 / 465 | Đủ ví dụ kiểm định |
| Bài học dùng chung hội thoại mở đầu nhân bản | 300 / 300 | 0 / 300 | Đổi mới 100% |
| Bài học dùng cảnh báo lỗi khuôn mẫu giống hệt | 300 / 300 | 0 / 300 | Cụ thể hóa theo bài |
| Bài đọc sinh từ 3 khuôn mẫu lặp lại | 910 / 925 | 0 / 432 | Loại bỏ hoàn toàn |
| Độ dài trung bình bài đọc HSK 1 so với HSK 6 | 56 so với 59 chữ | 100.6 so với 786.5 chữ | Phân cấp tăng dần rõ rệt |
| Nhóm từ dễ nhầm dùng lời giải chung chung | 500 / 520 | 0 / 520 | Phân biệt cụ thể |
| Đề luyện viết dùng khuôn mẫu nhắc từ khóa | 495 / 504 | 0 / 504 | Đa dạng ngữ cảnh |
| Số câu tiếng Trung duy nhất trong `translations.json` | 13 / 3.024 | 3,024 / 3,024 | 100% duy nhất |
| Bài nói dùng mẫu mở đầu rập khuôn | 1.000 / 1.008 | 0 / 1,008 | Đa dạng tình huống |
| Bài nghe dùng câu hỏi số 1 giống hệt nhau | 210 / 216 | 0 / 216 | Câu hỏi theo nội dung |
| Câu độc nhất trong `exam-pool.json` | 296 / 1.306 | 1,306 / 1,306 | Khử nút thắt trùng lặp |
| Câu độc nhất cho `fill_blank` / `sentence_order` / `error_find` | 4 / 4 / 4 | 160 / 45 / 30 | Khử trùng lặp hoàn toàn |
| Số nút chức năng "Dạy lại kiến thức" hoạt động offline | 0 / 7 | 7 / 7 | Đủ 7/7 chức năng |
