# Kiểm kê hình học HanPath 3.0

## Phạm vi và cách tái lập

Chạy `node scripts/audit-visual-coverage.mjs` tại worktree. Thêm `--json` để xuất từng ID, đường dẫn, loại, MIME, nguồn, tác giả, giấy phép, URL nguồn, đối tượng liên quan, tồn tại trên đĩa và danh sách chính xác tệp dữ liệu tham chiếu. Lệnh chỉ đọc. Không lấy số hình làm số từ đã có minh họa tốt.

Manifest cũ có **3.815 ID, 3.815 đường dẫn duy nhất, không thiếu tệp**: 3.230 SVG và 585 WebP. Cả 3.815 có ít nhất một tham chiếu trong một JSON ngoài manifest. Điều này không chứng minh màn hình từng hiển thị ảnh, cũng không chứng minh ảnh gắn đúng nghĩa.

| Vai trò ghi trong danh mục | Số |
|---|---:|
| Ứng viên tranh nghĩa từ | 1.387 |
| Hình cấu trúc chữ Hán | 324 |
| Sơ đồ ngữ pháp | 361 |
| Tranh theo ngữ cảnh | 150 |
| Truyện tranh hội thoại / cảnh hội thoại | 150 / 300 |
| Văn hóa / đọc | 211 / 432 |
| Đề nói / đề viết | 300 / 200 |

Trong 1.387 ứng viên nghĩa từ có 825 OpenMoji, 374 Wikimedia Commons và 188 sơ đồ HanPath. 211 ảnh văn hóa khai nguồn Commons/Openverse riêng. Sáu gói thứ tự nét (246/125/284/441/431/413 mục) là dữ liệu dựng nét, **không** phải 1.940 minh họa nghĩa từ. Bốn tệp trong `public/icons` là biểu tượng ứng dụng ngoài manifest. Không có loại “trang trí” hay “không sử dụng” được xác nhận trong manifest; **không suy ra bằng 0 trên giao diện**. Không coi tài nguyên chưa chứng minh xuất hiện trên màn hình là tệp thừa để xóa. Dữ liệu của các wave mới nằm ngoài manifest cũ, được liệt kê riêng. SVG vẽ trực tiếp bằng React/CSS không phải tệp ảnh public độc lập.

## HSK 1–2: mẫu số, quyết định và bằng chứng

Mỗi ID theo đúng thứ tự canonical có một dòng trong `public/data/visual-learning/hsk1/coverage.json` hoặc `hsk2/coverage.json`. `approach` là **cách nên dạy**, không phải loại hình đã hoàn thành; `status` độc lập, `reason` giải thích lựa chọn. `legacyCandidate` là liên kết cũ, không phải sự xác nhận. 500/500 đã có quyết định; không phải 500/500 có hình học tốt.

| Cấp | Tổng | Ứng viên manifest | Đã có từ trước | Mới xem ảnh/render | Chưa có hình đạt yêu cầu | Không cần hình riêng |
|---|---:|---:|---:|---:|---:|---:|
| HSK 1 | 300 | 220 | 16 | 20 | 222 | 42 |
| HSK 2 | 200 | 150 | 16 | 14 | 150 | 20 |

66/500 có hình trong hai registry tính cả 32 từ sẵn có; 372 còn chờ nội dung, 62 nên học qua câu hoặc đối thoại. 34 mục mới gồm 22 sơ đồ gốc, 3 ảnh Wikimedia Commons và 9 OpenMoji có tác giả, giấy phép và nguồn. Các mục mới chỉ đến được người học sau khi tích hợp registry và kiểm thử các màn hình. Không thay đổi 50 mục đã biên tập trên sáu cấp trước wave này.

Đã dựng năm bảng ảnh theo ID 1–500 để rà 370 ảnh ứng viên và phân biệt 130 ID không có ảnh. Ví dụ: 狗 là ảnh chú chó nhìn nghiêng; 咖啡 là tách cà phê đen. Ngược lại 米饭 là ruộng lúa, 面包 là hamburger, 雪 là chân dung, 手 là emoji che miệng, 水 là đòn vật. Không đưa chúng vào phần học hình. Tệp manifest và dữ liệu legacy chưa bị xóa, nên màn hình sử dụng trực tiếp `assetPath` vẫn cần bộ lọc khi tích hợp. Không gán trạng thái đã duyệt cho toàn bộ ảnh chỉ vì chúng có trong contact sheet.

Sơ đồ gốc dùng cùng hệ quy chiếu để đối chiếu 里/外 (里面、外面), 左边/右边, 近/远 và hướng 出/进. Hai kiểu chia đôi thể hiện 半 và 一半. Khung mười ô giữ thứ tự từ trái sang phải theo hai nhóm năm; 0 đến 10 chỉ khác số ô đánh dấu. Không trình bày sơ đồ vị trí tĩnh như chuỗi chuyển động nhiều khung. Bằng chứng render cục bộ: `.cache/han-validation/visual-early/{legacy-1.png,…,legacy-5.png,originals.png,ten-frames.png}`. Đây là tiếp xúc trực quan với ảnh nguồn, không thay thế nghiệm thu mobile/desktop.

`node node_modules/vitest/vitest.mjs run tests/unit/visual-early-coverage.test.ts`: 3/3. Kiểm tra độc lập vẫn cần đo khả năng nhìn, học và làm đúng trên frontend, kiểm ghi công Commons/OpenMoji, keyboard và trạng thái mất ảnh. Không có thử nghiệm trực tiếp với người học.
