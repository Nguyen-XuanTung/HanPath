# Hướng dẫn sử dụng HanPath hằng ngày

Tài liệu này hướng dẫn cách khai thác đầy đủ các phân hệ học liệu trực quan và bài tập chủ động của HanPath cho lộ trình dài hạn từ HSK 2 lên HSK 6.

## 1. Ngày đầu tiên: kiểm tra đầu vào và thiết lập lịch học

1. Mở trang **Kiểm tra đầu vào** (`/placement-test`): làm bài chẩn đoán thích ứng 12 năng lực để phát hiện sớm lỗ hổng thanh điệu, lượng từ hay chữ Hán HSK 1 đến 2.
2. Vào **Kế hoạch học** (`/study-plan`): chọn thời lượng mỗi ngày (30 đến 180 phút) và mục tiêu số tháng.
3. Nếu muốn tự luyện Nghe ở ngoài, bấm nút **Nghe: Bật / Tắt** trên thanh trên cùng để ẩn bài nghe khỏi lịch hằng ngày nhưng vẫn ghi chép thời lượng tự học trong **Luyện nghe** (`/listening`).

## 2. Khai thác hệ thống học trực quan và bài học 10 bước

- **Bước 1 (Ôn tập hằng ngày tại `/review`)**: FSRS v5 ưu tiên từ sắp quên và sửa lỗi lặp từ **Sổ tay lỗi sai** (`/errors`), kèm bộ thẻ học qua hình ảnh (`visual_cards`).
- **Bước 2 (Bài học 10 bước + 7 nút dạy lại offline)**: Tại `/hsk/2` mở bài học, nếu gặp điểm khó bấm ngay một trong 7 nút bên dưới bài giảng (`Tôi chưa hiểu`, `Giải thích lại`, `Cho ví dụ dễ hơn`, `Cho thêm hình minh họa`, `Tại sao câu này sai?`, `Luyện thêm`, `Ôn kiến thức liên quan`) để học lại lập tức kể cả khi mất mạng.
- **Bước 3 (Từ vựng, Chữ Hán và Ngữ pháp có minh họa)**:
  - **Học viện từ vựng** (`/vocabulary`): lọc theo 20 nhóm nghĩa có hình ảnh (1.580 thẻ) và làm 9 dạng bài luyện nhìn hình nhớ chữ, viết Pinyin, phân biệt hai hình gần nghĩa.
  - **Phòng luyện chữ Hán** (`/hanzi-lab`): xem 324 sơ đồ cấu tạo tách bạch 3 phần (nguồn gốc có căn cứ, phân tích cấu tạo hiện đại, mẹo liên tưởng) trước khi viết 700 chữ bắt buộc trên ô điền nét offline.
  - **Học viện ngữ pháp** (`/grammar`): quan sát 255 sơ đồ cấu tạo câu rồi tự gõ câu thực hành để bộ chấm lỗi phản hồi ngay.
- **Bước 4 (Hội thoại, Đọc, Viết và Nói qua tình huống)**:
  - **Hội thoại truyện tranh** (`/conversations`): luyện 300 tình huống thực tế và 150 truyện tranh 4 khung, bật chế độ ẩn lời thoại và nhập vai đa đáp án.
  - **Đọc hiểu** (`/reading`): chọn đọc 12 bộ truyện dài x 10 chương hoặc 312 bài đọc đa thể loại có minh họa, xem phân tích câu khó và tự viết phần kể lại / thảo luận.
  - **Luyện viết** (`/writing`): chuyển sang tab **Luyện viết theo tranh (200)** để sắp xếp trình tự 4 khung, viết theo dàn ý; bài mẫu chỉ mở khóa sau khi em bấm nộp và hỗ trợ viết lại đối chiếu `Word Diff`.
  - **Luyện nói** (`/speaking`): chuyển sang tab **Luyện nói theo hình ảnh (300)** để luyện giao tiếp hoặc đề HSKK Trung/Cao cấp phần miêu tả tranh và đọc biểu đồ số liệu.
  - **Khám phá văn hóa** (`/culture`): xem 211 chủ đề văn hóa, ẩm thực, địa lý, công nghệ kèm ảnh thật và bài đọc song ngữ.

## 3. Tải gói hình ảnh ngoại tuyến theo cấp độ và sao lưu dữ liệu

- Vào **Cài đặt** (`/settings`) -> **Chuẩn bị học không cần mạng (PWA)**: chọn tải riêng từng gói hình ảnh theo nhu cầu (`Gói hình ảnh HSK 1-2`, `HSK 3-4`, `HSK 5-6`, `Chữ Hán và Ngữ pháp`, `Hội thoại, Nói và Viết`, `Khám phá văn hóa`) mà không cần tải toàn bộ gần 30 MB cùng lúc.
- Nhấn **Xuất sao lưu `.hanpath.json`** định kỳ để lưu dự phòng toàn bộ tiến độ FSRS, sổ lỗi, ghi chú và kết quả thi; tệp sao lưu tương thích ngược hoàn toàn từ phiên bản v1.
