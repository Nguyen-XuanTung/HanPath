# Hướng dẫn sử dụng HanPath hằng ngày

Tài liệu này hướng dẫn cách sử dụng đồng bộ các phân hệ học tập của HanPath cho lộ trình dài hạn từ HSK 2 lên HSK 6 mà không cần phụ thuộc vào API AI trả phí.

## 1. Ngày đầu tiên: kiểm tra đầu vào và thiết lập lịch học

1. Mở trang **Kiểm tra đầu vào** (`/placement-test`): làm bài chẩn đoán thích ứng 12 năng lực để phát hiện sớm lỗ hổng thanh điệu, lượng từ hay chữ Hán HSK 1 đến 2.
2. Vào **Bảng điều khiển** (`/`) hoặc **Kế hoạch học** (`/study-plan`): chọn thời lượng mỗi ngày (30 đến 180 phút) và mục tiêu số tháng.
3. Nếu bạn tự luyện Nghe bên ngoài, bấm nút **Nghe: Bật / Tắt** trên thanh trên cùng để bỏ phần nghe khỏi lịch bắt buộc hằng ngày nhưng vẫn ghi nhận thời gian tự nghe tại **Luyện nghe** (`/listening`).

## 2. Chế độ học thống nhất Daily Chinese 9 bước mỗi ngày

Mở nút **Vào buổi học Daily Chinese hôm nay** tại Bảng điều khiển (`/study-plan?mode=daily`) để học liền mạch 9 bước gắn cùng một chủ đề và nhóm từ vựng mục tiêu:

1. **Ôn kiến thức cũ**: rà nhanh các thẻ đến hạn và lỗi còn mở (tự động giảm từ mới xuống 0 nếu tồn đọng quá tải).
2. **Từ vựng mới**: học 3 đến 6 từ cùng chủ đề; Pinyin và gợi ý tiếng Việt tự động giảm dần khi trí nhớ đạt ngưỡng ổn định (có thể bật/tắt thủ công bất cứ lúc nào).
3. **Chữ Hán**: tập viết ngay chữ Hán rút ra từ từ vựng vừa học trên bảng nét Arphic offline.
4. **Ngữ pháp**: xem 1 điểm ngữ pháp cùng cấp và câu mẫu thực tế.
5. **Hội thoại**: đọc và nghe hội thoại tình huống chứa từ vựng chủ đề.
6. **Bài đọc**: đọc văn bản cùng chủ đề; nếu gặp câu chưa hiểu, bấm **Truy ngược tiên quyết** để mở Bản đồ kiến thức về từ, bộ thủ và ngữ pháp gốc.
7. **Luyện viết**: tự viết câu dùng từ mục tiêu để bộ chấm cục bộ kiểm tra lỗi tiếng Việt hay mắc.
8. **Luyện nói**: tập nói theo gợi ý hoặc ghi chú lời nói.
9. **Kiểm tra cuối buổi**: trả lời 3 câu hỏi tổng hợp nghĩa, thanh điệu và chuyển hóa ngữ cảnh để lưu lịch ôn FSRS 8 chiều.

## 3. Ôn tập FSRS 8 chiều, Truy ngược kiến thức và Thi thử không trùng đề

- **Ôn tập hằng ngày (`/review`)**: Bấm vào từng thẻ trong bảng **Hồ sơ 8 chiều trí nhớ FSRS** để luyện riêng từng kỹ năng (Nhớ Pinyin, Nhớ thanh điệu, Viết chữ Hán, Dùng đúng ngữ cảnh, Đặt câu mới) hoặc chọn bộ lọc **Kiểm tra trí nhớ dài hạn**. Hệ thống chỉ đánh dấu thành thạo khi bạn vượt qua cả nhận diện lẫn sản sinh qua nhiều lần ôn cách ngày.
- **Bản đồ kiến thức truy ngược tiên quyết**: Nút **Truy ngược tiên quyết** xuất hiện ngay trong Bài học 10 bước, Đọc hiểu, Ngữ pháp và Sổ tay lỗi sai.
- **Học viện từ vựng (`/vocabulary`)**: 1.387 thẻ từ vựng cụ thể có ảnh/biểu tượng xác thực ngữ nghĩa (không ép gán hình sai nghĩa cho từ chức năng), kèm 520 nhóm từ dễ nhầm có cặp câu đối chiếu thật.
- **Trung tâm luyện thi (`/exams`)**: 60 bộ đề thi thử (0% trùng câu hỏi giữa 10 đề cùng cấp) và nút **Đề đánh giá độc lập HSK X (chưa từng gặp)** tách biệt hoàn toàn với kho luyện tập; nếu làm lại đề cũ, hệ thống hiển thị cảnh báo làm lại để tránh ảo giác điểm số.

## 4. Tải gói hình ảnh ngoại tuyến và sao lưu dữ liệu

- Vào **Cài đặt** (`/settings`) -> **Chuẩn bị học không cần mạng (PWA)**: chọn tải riêng từng gói hình ảnh theo nhu cầu (`HSK 1-2`, `HSK 3-4`, `HSK 5-6`, `Chữ Hán & Ngữ pháp`, `Hội thoại, Nói & Viết`, `Khám phá văn hóa`).
- Nhấn **Xuất sao lưu `.hanpath.json`** định kỳ để bảo toàn toàn bộ tiến độ FSRS, sổ lỗi, ghi chú và lịch sử thi; tệp sao lưu tương thích ngược hoàn toàn từ bản v1.
