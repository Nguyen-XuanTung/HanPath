# Bảng công việc HanPath 3.0

Mốc bắt đầu: 2bd19bb. Nhánh feature/hanpath-3.0; nhánh khôi phục backup/pre-hanpath-3.0-20261208 giữ code đã commit, không giữ dữ liệu học trong trình duyệt.

| Phạm vi | Bằng chứng / việc còn lại | Trạng thái |
| --- | --- | --- |
| Kiểm toán đầu vào | Hai yêu cầu 709 và 1.070 dòng đã hợp nhất. Đã xác nhận Git sạch trước khi tạo worktree và chủ sở hữu đã dừng Antigravity. | Đã kiểm tra |
| Chương trình | Đối chiếu 295 đơn vị và 300 liên kết cũ; 5.400 từ, 1.940 chữ, 571 điểm ngữ pháp có ID trong kho. HANPATH_3_CURRICULUM.md ghi chủ đề và hợp đồng. | Thiết kế, chưa có 95 bài nghiệm thu |
| Mapping, migration, FSRS | Fixture l-*, c-*, lịch sử thiếu chi tiết, chạy hai lần, nhập backup cũ, bảo toàn nghĩa/mẹo nhớ; không thao tác trên dữ liệu thật. | Chưa thực hiện |
| Lesson Player, PDF | Một nguồn bài; phiên ngắn, luyện năm kỹ năng/thành phần, resume; workbook in A4 cho bài, cấp, sổ tay, từ khó, chữ, dịch và bài đọc. | Chưa thực hiện |
| Hôm nay và điều hướng | Hiện mobile chỉ có bốn khu; thêm Ôn tập riêng, giữ các công cụ sâu, sửa focus, Escape và mục tiêu chạm. Dùng tiến độ thực. | Đã rà nguồn |
| Visual Learning | Manifest có 3.815 đường dẫn tồn tại, 1.387 ID từ liên kết hình; chưa kết luận giấy phép hay độ đúng sư phạm. Cần duyệt, phân loại hình chữ/ngữ pháp, Picture Dictionary, bài tập ảnh. | Chưa kiểm định nội dung |
| Reader, sổ tay và nhập riêng | Thống nhất tra từ/cụm, nhập text/subtitle local, nguồn/nghĩa, FSRS và quay lại đúng vị trí, test offline. | Chưa thực hiện |
| Stories | Kiểm kê 600 truyện ngắn, 30 series/300 chương; hai tệp tải cùng lúc gần 20,85 MB thô. Giữ ID, tách chỉ mục và chương, kiểm tra hình đúng ngữ cảnh. | Đã rà nguồn |
| What If | Chrome sạch đọc được bài đầu. Tái hiện chọn bài khác mà URL vẫn trỏ bài đầu. Không suy ra đây là nguyên nhân duy nhất của báo cáo màn trắng. | Agent xử lý; chờ test độc lập |
| Cinema | Nguồn phim ứng viên chưa đạt kiểm tra phát tại preview. Không phân phối transcript thiếu quyền; xây luồng local và player có giới hạn rõ. | Chưa nghiệm thu playback |
| Kiểm thử và release | Chạy lại cả validator, build, E2E và benchmark; kiểm tra screenshot, dữ liệu qua update và rollback. Hai đánh giá nội dung/kỹ thuật độc lập trước release. | Chưa chạy cho bản tích hợp |

Không chuyển trạng thái sang hoàn tất chỉ vì tạo file. Kèm commit, lệnh hoặc test, dữ liệu đầu vào và những gì chưa kiểm chứng. Chưa push, merge hoặc deploy tại thời điểm tạo board.


Cập nhật Wave 2: bản sửa URL What If đã ghi vào worktree, chưa chạy kiểm thử. Worktree chưa có node_modules. Trước E2E phải kiểm tra và sửa đích ảnh chụp legacy nằm ngoài phạm vi dự án.

## Bàn giao Wave 7

Đã lập phiếu nghiệm thu, hướng dẫn preview và rollback. Kiểm thử toàn bộ sau sửa, audit độc lập và quyết định phát hành còn mở. Theo dõi bằng chứng theo lần chạy trong HANPATH_3_ACCEPTANCE.md.

## Wave 11: bàn giao nghiệm thu

Wave 10 đã chạy lại build, validate, 150/150 kiểm thử đơn vị và tích hợp, 33/33 E2E. Phiếu HANPATH_3_ACCEPTANCE.md có số liệu cuối và giới hạn thực tế. Preview cục bộ đã xác minh. Chờ chủ dự án quyết định; không merge hoặc deploy.

## Bàn giao Wave 24

213/213 kiểm thử đơn vị và tích hợp, 37/37 E2E; preview đúng dist. Xem HANPATH_3_ACCEPTANCE.md và HANPATH_3_RELEASE.md để kiểm tra giới hạn trước khi duyệt. Chưa merge hoặc deploy.
