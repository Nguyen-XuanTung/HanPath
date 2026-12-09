# 14 hình bổ sung cho HSK 2

14 mục trước đó ở trạng thái pending; đã đối chiếu ID, chữ giản thể và pinyin với danh mục HSK 2. Mỗi mục có một SVG gốc, tự chứa và có mô tả hình bằng tiếng Việt. Không lấy thêm ảnh bên ngoài. Các hình minh họa một nghĩa, không thay thế toàn bộ định nghĩa từ.

- v-303 白色: Chiếc áo được gạch dưới có màu trắng; áo xám bên cạnh giúp nhìn rõ sự khác biệt.
- v-353 黑色: Cùng một kiểu áo: chiếc bên trái màu đen, chiếc bên phải màu xám nhạt.
- v-355 红色: Quả táo bên trái có vỏ đỏ; quả bên phải có vỏ xanh.
- v-396 绿色: Quả táo được gạch dưới có vỏ xanh lá cây, khác với quả màu đỏ bên cạnh.
- v-307 包: Túi xách có quai cầm ở trên và khóa kéo trên ngăn trước.
- v-309 比: Đặt hai bút chì cùng vạch xuất phát: bút trên dài hơn bút dưới.
- v-329 打开: Cửa tủ đóng ở bên trái. Sau khi mở, ta nhìn thấy các giá bên trong.
- v-335 地铁: Đoàn tàu chạy dưới mặt đường; phía trên đường có một chiếc ô tô.
- v-368 教室: Bảng ở đầu lớp, trước bảng là hai dãy bàn học xếp cùng hướng.
- v-384 快: Hai người chạy xuất phát cùng lúc: trong cùng khoảng thời gian, người ở làn trên đi được xa hơn.
- v-397 慢: Cùng thời gian, người ở làn dưới đi được quãng ngắn hơn. Đoạn tô đậm là quãng đường chậm hơn.
- v-433 手: Một bàn tay mở, ngón cái xòe sang trái và bốn ngón còn lại hướng lên.
- v-445 头: Đường viền màu xanh bao quanh đầu; phần vai phía dưới không nằm trong đường viền.
- v-498 最: Ba bút được đặt thẳng hàng ở đầu trái. Bút trên dài nhất trong cả ba, không chỉ dài hơn một chiếc.

Không dùng ảnh ly trà để gán cho 绿茶: màu nước không đủ phân biệt loại trà. Không dùng ảnh một cụ bà để gán cho 奶奶 vì ảnh không cho biết quan hệ bà nội. Không tính những mục này vào 14 hình.

Kiểm tra: Chromium đã render 14/14 SVG trên contact sheet `.cache/han-validation/visual-hsk2-expansion/contact.png`; đã xem từng ô. Một test Vitest riêng kiểm 14 ID, pinyin, trùng lặp với hai gói beginner, tiêu đề SVG và không có tài nguyên ngoài. Tích hợp vào danh mục ứng dụng và nghiệm thu luồng học do wave tích hợp phụ trách.
