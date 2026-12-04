# Báo cáo chất lượng đề thi và mô phỏng năng lực thi cử HanPath

Ngày kiểm định: 2026-12-04. Dữ liệu đo trực tiếp trên `public/data/exam-pool.json` (3940 câu), `public/data/exam-unseen-assessment.json` (394 câu) và `src/domain/exams/examComposer.ts`.

## 1. Cấu trúc đối chiếu chuẩn đề cương HSK 3.0 (11/2025) và HSKK

- Quy mô từ vựng tích lũy HSK 1 đến HSK 6: 300 / 500 / 1.000 / 2.000 / 3.600 / 5.400 mục từ.
- Quy mô chữ Hán nhận diện tích lũy HSK 1 đến HSK 6: 246 / 371 / 655 / 1.096 / 1.527 / 1.940 chữ.
- Quy mô chữ Hán viết tay tích lũy HSK 1 đến HSK 6: 0 / 100 / 250 / 400 / 550 / 700 chữ.
- Quy mô điểm ngữ pháp trong kho dữ liệu HanPath: 465 điểm ngữ pháp (bao gồm 459 điểm trích xuất chuẩn hóa từ đề cương 11/2025 và 6 mục nền tảng nhập môn HSK 1).
- Mô phỏng HSKK tích hợp theo phân cấp: HSKK Sơ cấp (đi kèm HSK 3, khung ~17 phút), HSKK Trung cấp (đi kèm HSK 4, khung ~21 phút), HSKK Cao cấp (đi kèm HSK 5 và HSK 6, khung ~24 phút).

## 2. Kết quả loại bỏ trùng lặp giữa 60 bộ đề thi thử và ngân hàng đề đánh giá độc lập

| Cấp độ | Câu mỗi đề | Tổng câu trong 10 đề luyện | Trùng lặp trung bình giữa 10 đề | Đề đánh giá độc lập | Trùng câu với kho luyện tập |
| :--- | ---: | ---: | ---: | ---: | ---: |
| HSK 1 | 40 | 400 | 0% | 40 câu | 0% |
| HSK 2 | 60 | 600 | 0% | 60 câu | 0% |
| HSK 3 | 70 | 700 | 0% | 70 câu | 0% |
| HSK 4 | 70 | 700 | 0% | 70 câu | 0% |
| HSK 5 | 72 | 720 | 0% | 72 câu | 0% |
| HSK 6 | 82 | 820 | 0% | 82 câu | 0% |

## 3. Chống ảo giác điểm khi thi lại

- Hàm `checkExamRetakeStatus` kiểm tra lịch sử `db.examAttempts`; ví dụ khi làm lại `hsk2-mock-01`: "Cảnh báo làm lại đề đã gặp: Bộ đề này đã được làm 1 lần trước đó (gần nhất: 2026-03-01). Điểm số lần làm lại có thể cao hơn năng lực thực tế do hiệu ứng quen mặt đề.".
- Toàn bộ bảng điểm trên HanPath mang nhãn ước lượng luyện tập nội bộ, không phải điểm chính thức của CTI/Hanban và không hứa hẹn đỗ kỳ thi thật.
