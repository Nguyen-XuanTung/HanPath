# Báo cáo nghiệm thu phát hành HanPath (汉语之路)

Ngày hoàn tất: 2026-12-04.

## 1. Tóm tắt bàn giao sản phẩm

HanPath đã hoàn thành đầy đủ 24 mốc phát triển (M00 đến M24), thay thế toàn bộ khung tạm để vận hành trọn vẹn 30 màn hình học tập, luyện thi và phân tích dữ liệu thực tế trên IndexedDB (Dexie) mà không phụ thuộc API trả phí.

## 2. Kiểm tra đối chiếu theo yêu cầu cốt lõi

- **Dữ liệu chuẩn HSK 3.0 công bố tháng 11/2025**:
  - 5.400 mục từ vựng HSK 1 đến 6 (300 / 200 / 500 / 1.000 / 1.600 / 1.800), tách mục đồng hình (`61` mục có `homographIndex`), đối chiếu độc lập với HSK 2.0 cũ (`legacyHsk2Level`).
  - 1.940 chữ Hán nhận diện và 700 chữ viết tay bắt buộc kèm trọn vẹn 1.940 dữ liệu nét viết offline từ Arphic / Make Me a Hanzi.
  - 465 điểm ngữ pháp chuẩn hóa từ đề cương và 30.000 mục từ điển mở rộng ngoài HSK (CC BY-SA 4.0).
- **Quy mô học liệu đã kiểm toán tại `CONTENT_COVERAGE_REPORT.md`**:
  - 300 bài học 10 bước (50 bài mỗi cấp từ HSK 1 đến 6), phủ 100% 5.400 từ và 1.940 chữ Hán.
  - 520 nhóm từ và cấu trúc dễ nhầm kèm 1.020 bài tập điền chỗ trống.
  - 614 bài đọc văn xuôi/thực dụng thuộc 14 thể loại và 611 hội thoại ngữ cảnh (300 trong bài học + 311 trong Reading Studio).
  - 504 nhiệm vụ viết, 3.024 câu luyện dịch Việt sang Trung, 1.008 nhiệm vụ luyện nói/HSKK trên 152 chủ đề (38 lĩnh vực), 216 bài luyện nghe đủ 9 chế độ.
  - Ngân hàng 1.306 câu hỏi tổng hợp thành 60 bộ đề thi thử HSK 1 đến 6.
  - Tổng cộng 11.831 bài tập rèn kỹ năng nhỏ.
- **Tài liệu xuất bản và AI**:
  - Xuất tệp PDF in hai mặt khổ A4 (`pdf-lib` + `fontkit`) hỗ trợ đủ 12 dạng bài, trang lẻ chỉ in đề và ô `田字格`, trang chẵn in đáp án.
  - AI Tutor hỗ trợ đủ 13 chế độ qua 3 cơ chế: Phân tích ngoại tuyến (0 API), Cầu nối Google AI Ultra thủ công (không thu thập cookie/token trái phép) và Gemini API qua máy chủ Hono cục bộ có cổng xác nhận chi phí.

## 3. Các giới hạn và ghi chú trung thực

- **Chấm nét chữ Hán**: Bảng luyện viết (`hanzi-writer` + Arphic strokes) kiểm tra chính xác thứ tự nét và hướng nét gần đúng theo tọa độ hình học, không thay thế việc nhận xét thẩm mỹ thư pháp từ giáo viên.
- **Âm thanh luyện tập**: Phát âm tích hợp mặc định sử dụng giọng tổng hợp của trình duyệt (`TTS`) và được gắn nhãn `(TTS)` rõ ràng trên giao diện; người dùng có thể tự ghi chép thêm nguồn nghe bên ngoài tại `/listening`.
- **Điểm thi thử**: Kết quả thi tại `/exams` là điểm ước lượng luyện tập nội bộ HanPath theo cấu trúc đề cương HSK 3.0 (11/2025), không thay thế chứng chỉ hay bảng điểm chính thức của CTI.
- **Trạng thái kiểm định ngữ nghĩa**: Các mục học liệu tự biên soạn gắn `automated_checked` đã vượt qua kiểm tra Zod schema, chống AI slop và đối chiếu `pypinyin`, chưa gắn nhãn `human_reviewed` khi chưa có chuyên gia bản ngữ rà soát từng câu.

## 4. Xác nhận 12 tài liệu nghiệm thu ở thư mục gốc

1. `README.md`
2. `USER_GUIDE_VI.md`
3. `CURRICULUM_MAP.md`
4. `HSK_SYLLABUS_MAPPING.md`
5. `CONTENT_SOURCES.md`
6. `DATA_LICENSES.md`
7. `CONTENT_COVERAGE_REPORT.md`
8. `CONTENT_VALIDATION_REPORT.md`
9. `ARCHITECTURE.md`
10. `TEST_REPORT.md`
11. `SECURITY_REVIEW.md`
12. `FINAL_RELEASE_REPORT.md`
