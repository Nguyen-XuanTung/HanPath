# Báo cáo hiệu năng và tải gói ngoại tuyến HanPath

Ngày đo trực tiếp từ bản dựng `dist/` và thư mục `public/assets/`: 2026-12-04.

## 1. Kích thước JavaScript / CSS và Service Worker Precache

| Hạng mục đo thực tế | Giá trị đo được | Ghi chú kiểm chứng |
| :--- | ---: | :--- |
| Tải khởi đầu trình duyệt (Entry JS + CSS gzipped) | 773.4 KB | Tương đương 2104.2 KB chưa nén |
| Tổng kích thước tất cả gói JS/CSS trong `dist/assets/` | 773.4 KB gzip | 2104.2 KB nguyên bản |
| Tệp đăng ký precache trong `dist/sw.js` | 14 tệp | Chỉ nạp mã giao diện nền tảng |
| Hình ảnh học liệu bị ép tải trước trong `sw.js` | 0 tệp | Xác nhận 0 ảnh học tập bị ép precache khi mới vào web |

### Các chunk lớn nhất trong bản build

| Tệp chunk | Vai trò | Raw (KB) | Gzip (KB) |
| :--- | :--- | ---: | ---: |
| `index-DXKlUizJ.js` | Entry khởi đầu | 2063.9 | 765.4 |
| `index-B2vTKnLd.css` | Entry khởi đầu | 40.4 | 8 |

## 2. Kích thước tài nguyên học liệu trực quan (`public/assets/`)

| Hạng mục | Số lượng | Dung lượng | Trung vị (Median) | Phân vị 95 (P95) |
| :--- | ---: | ---: | ---: | ---: |
| Tổng tệp hình ảnh học liệu | 4,040 | 32.99 MB | N/A | N/A |
| Ảnh thực tế WebP (từ vựng + văn hóa) | 692 | 25.18 MB | 30.0 KB | 94.9 KB |
| Đồ họa vector SVG giáo dục | 3,348 | 7.80 MB | 2.2 KB | 4.9 KB |

## 3. Chiến lược tải lười và bộ nhớ đệm ngoại tuyến theo cấp độ

- Toàn bộ hình ảnh học liệu dùng thuộc tính `loading="lazy"` và `decoding="async"` trong `VisualAssetFigure`, chỉ tải đúng hình đang xem.
- Workbox `RuntimeCaching` lưu tự động hình đã xem (`/assets/.*\.(webp|svg)`) bằng chiến lược `CacheFirst`.
- Trong **Cài đặt -> Bộ nhớ đệm ngoại tuyến theo gói**, người học có thể chủ động tải trước từng gói riêng theo cấp HSK (HSK 1-2, HSK 3-4, HSK 5-6) hoặc từng mô-đun (Chữ Hán & Ngữ pháp, Hội thoại & Nói/Viết, Văn hóa) thay vì tải toàn bộ ~30 MB cùng lúc.
