# Nghiệm thu HanPath 3.0: bản Wave 24

Bản frontend đã qua kiểm thử kỹ thuật. Chưa phát hành staging hay production. Các giới hạn về phim, thiết bị và học liệu dưới đây không được coi là đã đạt.

| Kiểm tra trên Windows | Kết quả |
| --- | --- |
| Build, validate:all, typecheck, kiểm tra nghiêm ngặt chương trình | Mã thoát 0; tệp chính index-CuhpC621.js |
| Đơn vị và tích hợp | 213/213 trong 58 tệp, 20,63 giây |
| E2E trình duyệt | 37/37 trong 3,2 phút |
| Tài nguyên | Đối chiếu SHA cho 3.815 tài nguyên và 150 URL ngoại tuyến |
| Preview | http://127.0.0.1:43194/ phục vụ đúng dist; 6/6 kiểm tra HTTP đạt, gồm xác nhận hình v410 và v412 là bản mới |
| Bố cục | Wave 23: 112/112 ca ở 7 độ rộng; Wave 24: 16/16 ở 390 px. Đợt trước có 224 tổ hợp trang, độ rộng và giao diện sáng/tối, ảnh chụp và video demo 21,88 giây |

**Học liệu.** Đã đọc thân bài của 95 chương trong sáu báo cáo HSK và kiểm tra độc lập bằng mẫu phân tầng. Chương trình tham chiếu 5.400 từ, 1.940 chữ, 571 mục ngữ pháp và 595 mã bài cũ. Không phải cả 5.400 từ đã được biên tập viên bản ngữ duyệt. Mười bài What If đầu đã có minh họa; chưa thẩm định khoa học trọn bộ 200 bài.

**Hình học từ.** [Kiểm kê theo ID](HANPATH_3_VISUAL_COVERAGE_FINAL.md) ghi 496 hình, HSK 1 đến 6 lần lượt 258/183/16/12/13/14. Trong 500 từ đầu: 441 có hình, 59 không cần hình riêng, 0 còn trống theo phân loại này. Cả 100 thẻ ngữ cảnh bổ sung đã được xem trên bản render và cần lời dẫn, không dùng cho bài đoán từ chỉ qua hình. Không suy ra cả 496 hình đã được con người thẩm định ngữ nghĩa riêng lẻ.

**Cinema.** Có 2 mùa tự biên, 6 chương và 30 đoạn song ngữ: đây là hội thoại minh họa, không phải phim hoạt hình. Ba kiểm thử E2E dùng tệp WebM cục bộ hợp pháp, gồm luồng học và lưu ôn FSRS. Số tập của bên thứ ba đã chứng minh phát được là **0**. CCTV dẫn ra trang nguồn. Khi thử Peppa, bấm phát không làm thời gian video tăng. Các nguồn tham khảo như [Peppa](https://www.youtube.com/watch?v=RT1yYLfqNhU) và [Little Fox](https://www.youtube.com/watch?v=vhsG3GQSPCs) không phải chứng cứ về quyền phân phối. Chưa có transcript bên ngoài được xác minh có quyền tái bản.

**Giới hạn thiết bị.** Chưa nghiệm thu trên iPhone vật lý, giọng studio, hành vi trên thiết bị thực sự không có giọng TTS, hoặc backend live. Preview là frontend cục bộ.

## Lịch sử kiểm tra

Wave 7 trước sửa: 123/123 đơn vị và tích hợp, 26/31 E2E toàn bộ và 9/9 E2E trọng điểm. Wave 10: 150/150 đơn vị và tích hợp, 33/33 E2E. Không cộng các lần chạy với nhau. Kiểm tra khôi phục lặp lại dùng dữ liệu tổng hợp; [bảo toàn tiến độ](HANPATH_3_MIGRATION.md) không cần xóa hoặc thay hồ sơ đang học.
