# Hướng dẫn sử dụng HanPath hằng ngày

Tài liệu này hướng dẫn cách khai thác đầy đủ các phân hệ của HanPath cho lộ trình học dài hạn từ HSK 2 lên HSK 6.

## 1. Ngày đầu tiên: kiểm tra đầu vào và thiết lập lịch học

1. Mở trang **Kiểm tra đầu vào** (`/placement-test`): làm bài chẩn đoán thích ứng 12 năng lực. Nếu em đang học HSK 2 nhưng còn hổng thanh điệu, lượng từ hay chữ Hán HSK 1, hệ thống sẽ liệt kê rõ từng lỗ hổng thay vì chỉ gán nhãn cấp độ chung.
2. Vào **Kế hoạch học** (`/study-plan`): chọn thời gian học mỗi ngày (30 đến 180 phút) và mục tiêu số tháng (mặc định 18 đến 24 tháng).
3. Nếu em muốn tự luyện Nghe ở ngoài, bấm nút **Nghe: Bật / Tắt** trên thanh trên cùng để bỏ bài nghe khỏi lịch hằng ngày. Em vẫn có thể ghi chép số phút tự nghe bên ngoài trong **Luyện nghe** (`/listening`).

## 2. Nhịp học hằng ngày khuyến nghị (30 đến 90 phút)

- **Bước 1 (Ôn tập trước)**: Mở **Ôn tập hằng ngày** (`/review`). Hệ thống dùng thuật toán FSRS v5 để ưu tiên từ sắp quên hoặc lỗi lặp từ **Sổ tay lỗi sai** (`/errors`). Nếu tồn đọng quá nhiều thẻ đến hạn, hàng đợi sẽ tự giảm lượng bài mới để tránh quá tải.
- **Bước 2 (Bài học 10 bước)**: Mở cấp độ hiện tại tại `/hsk/2` (hoặc `/hsk/3`..`6`) và học từng bài theo quy trình 10 bước: ôn kiến thức cũ, đọc giảng giải tự nhiên bằng tiếng Việt, phân tích câu, luyện có hướng dẫn, tự làm, chữa lỗi và ứng dụng hội thoại.
- **Bước 3 (Rèn kỹ năng ưu tiên Đọc, Viết, Nói)**:
  - **Đọc hiểu** (`/reading`): đọc bài ngắn theo 14 thể loại thực tế, bấm trực tiếp vào từng từ để tra nghĩa mà không rời trang, làm câu hỏi trắc nghiệm và xem câu bằng chứng được tô sáng.
  - **Luyện viết và dịch** (`/writing`): dùng bộ hỗ trợ nhập chữ Pinyin nếu máy chưa cài bộ gõ, viết câu hoặc đoạn văn để bộ chấm 10 nhóm lỗi chỉ ra lỗi lượng từ, trợ từ `的/地/得`, trật tự từ và thói quen dịch từng chữ tiếng Việt.
  - **Luyện chữ Hán** (`/hanzi-lab`): tập viết đủ 700 chữ viết tay bắt buộc trên ô chữ điền offline với 5 chế độ (từ xem mẫu đến viết không gợi ý).
  - **Luyện nói** (`/speaking`) và **Phát âm** (`/pronunciation-lab`): nghe mẫu TTS, ghi âm đối chiếu đường cao độ F0, hoặc nhập/sửa transcript khi dùng trình duyệt không hỗ trợ SpeechRecognition.

## 3. Dùng phím tắt và công cụ hỗ trợ nhanh

- Nhấn `Ctrl + K` ở bất kỳ trang nào để mở **Ngăn kéo tra từ nhanh**.
- Bấm nút **Học nhanh 5 đến 15 phút** trên thanh trên cùng khi bận rộn để ôn 1 lượt ngắn từ vựng/ngữ pháp đến hạn.
- Chuyển **Giản thể / Phồn thể** hoặc **Chế độ tối** ngay ở góc phải thanh công cụ.

## 4. Kết hợp Google AI Ultra và xuất bài tập in giấy

- **Gia sư tiếng Trung** (`/tutor`):
  - Dùng **Tab 1 (Ngoại tuyến)** để tách câu, tra nghĩa hoặc gợi ý tự sửa câu sai hoàn toàn không cần mạng.
  - Dùng **Tab 2 (Cầu nối Google AI Ultra thủ công)** để bấm sao chép prompt đã gắn sẵn hồ sơ HSK, từ đã học và lỗi lặp, dán sang Google AI Ultra của em rồi dán câu trả lời quay lại HanPath kiểm định.
- **In bài tập khổ A4 hai mặt** (`/workbook`): chọn dạng bài (viết chữ Hán `田字格`, điền từ, dịch câu, hoặc chính Sổ tay lỗi sai của em), tải tệp PDF in 2 mặt lật cạnh dài (mặt trước làm bài, mặt sau xem đáp án).

## 5. Bảo vệ dữ liệu học tập lâu dài

- Vào **Cài đặt** (`/settings`) hàng tuần bấm **Xuất sao lưu `.hanpath.json`** để lưu trữ cục bộ đề phòng xóa dữ liệu trình duyệt.
- Bấm **Tải toàn bộ từ điển, nét chữ và bài học ngoại tuyến** một lần để đảm bảo PWA lưu trọn bộ dữ liệu học ngay cả khi ngắt kết nối internet.
