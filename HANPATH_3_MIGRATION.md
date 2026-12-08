# Giữ tiến độ khi chuyển sang chương trình 3.0

95 chương mới phân bố theo HSK 1 đến 6: 15, 15, 15, 15, 15, 20. Chúng tham chiếu 5.400 từ (300, 200, 500, 1.000, 1.600, 1.800), 1.940 chữ và 595 mã bài cũ (300 mã l- và 295 mã c-). 571 mục ngữ pháp trong học liệu không đồng nghĩa với 571 mục riêng biệt của đề cương.

Bộ ánh xạ ở src/domain/sync/curriculumV3Migration.ts chỉ đề xuất chương để tiếp tục học từ lịch sử trước đây. Nó không ghi đè lịch sử, ghi chú hay thẻ FSRS, không nâng phiên bản cơ sở dữ liệu cho việc ánh xạ, không đánh dấu hoàn thành một chương mới vì đã học bài cũ. Chạy lại không làm tăng tiến độ.

Bằng chứng hiện có: 4/4 kiểm thử với bản sao lưu tổng hợp, gồm khôi phục và chạy ánh xạ lặp lại. Chưa thử trên dữ liệu cá nhân. Bản sao Git không chứa IndexedDB trong trình duyệt.

Trước phát hành: người dùng xuất bản sao lưu từ ứng dụng, giữ nguyên bản gốc. Chỉ thử nhập trên hồ sơ trình duyệt mới với dữ liệu thử nghiệm. Chức năng nhập thay các bảng trong một giao dịch, không gộp dữ liệu. Không nhập đè lên hồ sơ đang học để thử rollback.
