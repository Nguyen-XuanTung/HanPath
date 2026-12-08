# Nghiệm thu kỹ thuật HanPath 3.0

Wave 10 đã kiểm thử bản build dùng cho preview. Kết quả kỹ thuật đạt; còn các điều kiện nghiệm thu nội dung và thiết bị. Production chưa thay đổi. Chưa được phép merge hoặc deploy.

| Kiểm tra cuối | Kết quả |
| --- | --- |
| Build và dữ liệu | npm run build, npm run validate:all và bộ kiểm tra nghiêm ngặt chương trình 3.0 đều trả mã 0 |
| Đơn vị và tích hợp | 150/150 trong 45 tệp, 15,53 giây |
| E2E trên trình duyệt | 33/33, không bỏ qua, 2,8 phút |
| Tài nguyên và ngoại tuyến | 3.815/3.815 tài nguyên đạt; đối chiếu SHA thành công cho 150/150 URL ngoại tuyến với dist |
| Chương trình | 95 chương, 5.400 từ, 1.940 chữ, 571 mục ngữ pháp học liệu; ánh xạ đủ 595 mã cũ |
| Hình đã duyệt | 50 hình, HSK 1 đến 6 lần lượt 16/16/6/4/4/4; không đại diện cho toàn bộ vốn từ |
| Preview | http://127.0.0.1:43194/ trả HTTP 200, nội dung khớp dist đã thử. Địa chỉ cục bộ, chỉ dùng khi tiến trình còn chạy |

Chưa kiểm chứng trên iPhone vật lý hoặc xác nhận phát video bên thứ ba tại Việt Nam. Không có phụ đề bên ngoài đã được cấp phép để phân phối lại. Chưa có rà soát ngôn ngữ bởi biên tập viên bản ngữ trên toàn bộ học liệu; kiểm tra tệp tự động không thay thế bước này. Kiểm tra ánh xạ tiến độ dùng dữ liệu tổng hợp, không dùng dữ liệu người học thật. Preview chỉ phục vụ frontend.

## Lịch sử trước lần kiểm thử cuối

Bảng dưới ghi nhận tình hình ở Wave 7, không phải số liệu hiện tại.

| Phạm vi | Bằng chứng | Phần còn mở |
| --- | --- | --- |
| Trước loạt sửa lỗi | Build thành công; 123/123 kiểm thử đơn vị và tích hợp; E2E toàn bộ đạt 26/31, 5 lỗi; E2E trọng điểm đạt 9/9 | Chạy lại toàn bộ trên cùng bản build sau sửa |
| Điều hướng và lưu | 9 ca trọng điểm gồm What If, tiếp tục HSK 6, liên kết Stories và luồng Cinema/Reader; 15/15 ca hẹp sau sửa về tiếp tục xem, lưu từ và phụ đề | Không dùng kết quả chọn lọc thay cho E2E toàn bộ |
| Ngoại tuyến | 6/6 ca hẹp kiểm tra gói, mã băm, trạng thái thiếu cache và lỗi | Kiểm tra trình duyệt đóng/mở lại khi ngắt mạng |
| Học liệu | 95 chương, 475 phần, 5.400 từ; đủ tham chiếu 595 mã cũ. Stories có 600 truyện ngắn và 30 bộ với 300 chương; What If có 200 bài | Kiểm tra dữ liệu tự động không chứng nhận chất lượng biên tập của từng chương |
| Hình ảnh | Kiểm tra cấu trúc/tệp đạt 3.815/3.815. Đợt duyệt có 22 hình, phân bổ 8/8/6/0/0/0 theo cấp | Không suy ra độ phủ hình đúng nghĩa, có quyền sử dụng cho toàn bộ từ; cập nhật sau đợt duyệt tiếp |
| Cinema | 3 chương minh họa tự biên, 15 đoạn phụ đề song ngữ; 3 video ứng viên thuộc 2 bộ từ nhà cung cấp | Chưa xác minh phát ngoài thực tế tại Việt Nam, trên iPhone hay quyền tái bản phim/phụ đề. Không tính ứng viên thành tập đã xem được |
| Thiết bị | Đã kiểm tra khung nhìn từ 320 đến 1.440 px, không thấy tràn ngang trong mẫu | Không phải xác nhận trên iPhone vật lý |
| Dữ liệu cũ | Ánh xạ chỉ phục vụ điều hướng; 4/4 ca tổng hợp | Không khẳng định đã kiểm thử dữ liệu cá nhân |

Để chốt: lưu mã commit hoặc nhận dạng chính xác của bản được thử, số đạt/trượt/bỏ qua từng bộ, lỗi còn lại và kết luận audit độc lập. Kiểm tra cài PWA, ngoại tuyến, tiếp tục bài, nhập dữ liệu thử và đường dẫn sâu. Nếu không xác minh được phát phim hoặc quyền sử dụng, giữ trạng thái chưa xác minh, không phân phối bản sao phim hay phụ đề bên thứ ba.
