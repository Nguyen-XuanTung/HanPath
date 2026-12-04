# Báo cáo hiệu năng và tải gói ngoại tuyến HanPath

Ngày đo trực tiếp từ bản dựng `dist/` và thư mục `public/assets/`: 2026-12-04.

## 1. Kích thước JavaScript / CSS và Service Worker Precache

| Hạng mục đo thực tế | Giá trị đo được | Ghi chú kiểm chứng |
| :--- | ---: | :--- |
| Tải khởi đầu trình duyệt (Entry JS + CSS gzipped) | 786.2 KB | Tương đương 2161.0 KB chưa nén |
| Tổng kích thước tất cả gói JS/CSS trong `dist/assets/` | 786.2 KB gzip | 2161.0 KB nguyên bản |
| Tệp đăng ký precache trong `dist/sw.js` | 14 tệp | Chỉ nạp mã giao diện nền tảng |
| Hình ảnh học liệu bị ép tải trước trong `sw.js` | 0 tệp | Xác nhận 0 ảnh học tập bị ép precache khi mới vào web |

### Các chunk lớn nhất trong bản build

| Tệp chunk | Vai trò | Raw (KB) | Gzip (KB) |
| :--- | :--- | ---: | ---: |
| `index-C_1lsXuM.js` | Entry khởi đầu | 2117.7 | 777.8 |
| `index-cDdwJ0IQ.css` | Entry khởi đầu | 43.3 | 8.4 |

## 2. Kích thước tài nguyên học liệu trực quan (`public/assets/`)

| Hạng mục | Số lượng | Dung lượng | Trung vị (Median) | Phân vị 95 (P95) |
| :--- | ---: | ---: | ---: | ---: |
| Tổng tệp hình ảnh học liệu | 3,559 | 29.27 MB | N/A | N/A |
| Ảnh thực tế WebP (từ vựng + văn hóa) | 585 | 22.12 MB | 30.9 KB | 97.4 KB |
| Đồ họa vector SVG giáo dục | 2,974 | 7.15 MB | 2.4 KB | 4.9 KB |

## 3. Chiến lược tải lười và bộ nhớ đệm ngoại tuyến theo cấp độ

- Toàn bộ hình ảnh học liệu dùng thuộc tính `loading="lazy"` và `decoding="async"` trong `VisualAssetFigure`, chỉ tải đúng hình đang xem.
- Workbox `RuntimeCaching` lưu tự động hình đã xem (`/assets/.*\.(webp|svg)`) bằng chiến lược `CacheFirst`.
- Trong **Cài đặt -> Bộ nhớ đệm ngoại tuyến theo gói**, người học có thể chủ động tải trước từng gói riêng theo cấp HSK (HSK 1-2, HSK 3-4, HSK 5-6) hoặc từng mô-đun (Chữ Hán & Ngữ pháp, Hội thoại & Nói/Viết, Văn hóa) thay vì tải toàn bộ ~30 MB cùng lúc.
