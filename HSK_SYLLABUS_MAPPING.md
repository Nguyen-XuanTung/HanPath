# Đối chiếu chuẩn HSK 3.0, tiêu chuẩn năng lực 2021 và HSK 2.0

Tài liệu này xác minh ranh giới giữa ba bộ tiêu chuẩn tiếng Trung thường bị trộn lẫn, đồng thời cố định cấu hình dữ liệu chính thức cho nền tảng HanPath (`hsk-3.0-2025-11`).

## 1. Ba bộ chuẩn cần phân biệt rõ

| Phiên bản | Tài liệu gốc | Mốc từ vựng cấp 1 đến cấp 6 | Mốc chữ Hán cấp 1 đến cấp 6 | Vai trò trong HanPath |
| :--- | :--- | :--- | :--- | :--- |
| `hsk-3.0-2025-11` | Đề cương kỳ thi HSK (《HSK考试大纲》), công bố 11/2025, hiệu lực ghi trên bìa 07/2026 | 300, 500, 1.000, 2.000, 3.600, 5.400 (cấp 7 đến 9: 11.000) | Nhận diện: 246, 371, 655, 1.096, 1.527, 1.940. Viết tay: 0, 100, 250, 400, 550, 700 | **Chương trình chính** |
| `gf0025-2021` | Tiêu chuẩn năng lực giáo dục tiếng Trung quốc tế (GF 0025-2021) | 500, 1.272, 2.245, 3.245, 4.316, 5.456 | Mỗi cấp thêm 300 chữ, tích lũy 300 đến 1.800 chữ | Chỉ ghi nhận lịch sử, không trộn vào dữ liệu đề cương thi |
| `hsk-2.0-2012` | Đề cương HSK 2.0 cũ (6 cấp) | 150, 300, 600, 1.200, 2.500, 5.000 | Không tách bảng chữ nhận diện và viết tay riêng theo chuẩn 2025 | Trường `legacyHsk2Level` để người học cũ đối chiếu |

## 2. Số liệu trích xuất trực tiếp từ đề cương HSK 3.0 (11/2025)

Nguồn kiểm chứng: tệp `新版HSK考试大纲1219.pdf` (406 trang, SHA-256 `d8b6646599bc9a0c9616a4cb06d4b37461f8792f70a331629df6c3b45504941`), tải từ máy chủ phân phối chính thức `hsk.cn-bj.ufileos.com/3.0/`.

| Cấp độ | Từ vựng mới | Từ vựng tích lũy | Chữ nhận diện mới | Chữ nhận diện tích lũy | Chữ cần viết mới | Chữ cần viết tích lũy | Số dòng mục ngữ pháp trích xuất |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| HSK 1 | 300 | 300 | 246 | 246 | 0 | 0 | 66 |
| HSK 2 | 200 | 500 | 125 | 371 | 100 | 100 | 75 |
| HSK 3 | 500 | 1.000 | 284 | 655 | 150 | 250 | 96 |
| HSK 4 | 1.000 | 2.000 | 441 | 1.096 | 150 | 400 | 95 |
| HSK 5 | 1.600 | 3.600 | 431 | 1.527 | 150 | 550 | 70 |
| HSK 6 | 1.800 | 5.400 | 413 | 1.940 | 150 | 700 | 50 |
| HSK 7 đến 9 (tham chiếu) | 5.600 | 11.000 | 1.148 | 3.088 | 500 | 1.200 | 134 |

Lưu ý sư phạm: Tuy đề cương thi HSK 1 không bắt buộc thi viết tay, Hanzi Lab trong HanPath vẫn hỗ trợ luyện nét và nhận diện cấu tạo cho toàn bộ 246 chữ HSK 1 để người học xây nền vững trước khi vào 100 chữ viết của HSK 2.

## 3. Cấu trúc bài thi viết HSK 3.0 (cấp 1 đến cấp 6)

| Cấp độ | Tổng số câu | Nghe | Đọc | Viết | Thời lượng tổng (ước lượng) | Điểm tối đa | Mốc đạt tham khảo |
| :--- | ---: | :--- | :--- | :--- | :--- | ---: | ---: |
| HSK 1 | 40 | 20 câu (4 phần) | 20 câu (4 phần) | Không có | Khoảng 40 phút | 200 | 120 |
| HSK 2 | 60 | 25 câu (3 phần) | 25 câu (4 phần) | 10 câu (2 phần) | Khoảng 60 phút | 300 | 180 |
| HSK 3 | 70 | 30 câu (3 phần) | 30 câu (3 phần) | 10 câu (2 phần) | Khoảng 83 phút | 300 | 180 |
| HSK 4 | 70 | 32 câu (2 phần) | 32 câu (3 phần) | 6 câu (2 phần) | Khoảng 85 phút | 300 | 180 |
| HSK 5 | 72 | 35 câu (2 phần) | 35 câu (3 phần) | 2 bài (2 phần) | Khoảng 110 phút | 300 | 180 |
| HSK 6 | 82 | 40 câu (3 phần) | 40 câu (3 phần) | 2 bài (2 phần) | Khoảng 125 phút | 300 | 180 |

Ghi chú về cách tính điểm và công bố: Theo thông báo triển khai của CTI (`chinesetest.cn`), một số thông số cắt điểm chi tiết theo từng dải điểm của kỳ thi mới có thể được điều chỉnh theo từng đợt thi thực tế. Vì vậy, schema `ExamSpec` trong HanPath lưu kèm trường `version` và `effectiveDate` để cập nhật độc lập mà không ảnh hưởng dữ liệu bài học.

## 4. Quy định thi nói (HSKK) và khác biệt giữa thi máy và thi giấy

1. **Ghép cấp thi nói HSKK**:
   - Từ HSK 3 trở lên, thí sinh cần đăng ký kèm bài thi nói HSKK tương ứng: HSK 3 đi với HSKK Sơ cấp (27 câu, khoảng 17 đến 20 phút), HSK 4 đi với HSKK Trung cấp (14 câu, khoảng 21 đến 23 phút), HSK 5 và HSK 6 đi với HSKK Cao cấp (6 nhiệm vụ, khoảng 20 đến 25 phút).
   - Điểm HSKK chấm trên thang 100, mức đạt 60 điểm, tách riêng trên phiếu điểm.
2. **Thi trên máy tính và thi trên giấy**:
   - **Thi máy**: Bài viết sử dụng bộ gõ Pinyin chọn chữ (phần viết chính tả/sắp xếp câu và viết đoạn văn gõ trực tiếp trên máy); phần nói thu âm trực tiếp qua tai nghe và micro trên phần mềm thi; trả kết quả nhanh hơn (thường khoảng 15 ngày).
   - **Thi giấy**: Đọc đề giấy, tô phiếu trả lời và viết tay trực tiếp bằng bút lên giấy thi với phần viết (từ HSK 2 theo đề cương mới); phần nói vẫn thực hiện bằng thiết bị thu âm tại điểm thi; thời gian trả kết quả thường khoảng 1 tháng.
   - HanPath mô phỏng cả hai chế độ trong Exam Center: chế độ thi máy cho phép gõ Pinyin và kiểm soát thời gian từng phần; chế độ mô phỏng thi giấy ẩn gợi ý chữ và cho phép xuất đề ra giấy qua Printable Workbook.
