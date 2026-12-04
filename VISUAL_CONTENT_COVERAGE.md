# Báo cáo độ phủ học liệu trực quan HanPath

Ngày tạo tự động: 2026-12-04 từ `ASSET_MANIFEST.json`.

## 1. Thống kê tài nguyên độc lập (khử trùng lặp theo SHA-256)

Báo cáo phân tách rạch ròi giữa **tài nguyên độc lập** (mỗi tệp có đường dẫn `public/assets/...` và mã băm `sha256` duy nhất) với **lượt tham chiếu tái sử dụng** trong bài học.

- Tổng tài nguyên hình ảnh học tập độc lập: **3,559 tệp** (tổng dung lượng 29.27 MB).
- Lượt tham chiếu liên kết hình ảnh từ vựng vào 300 bài học (không tính trùng vào tổng trên): **1,387 lượt**.

| Nhóm học liệu trực quan | Số tài nguyên độc lập | Ảnh WebP thực tế | Đồ họa SVG giáo dục | Dung lượng (MB) | Mục tiêu thiết kế |
| :--- | ---: | ---: | ---: | ---: | :--- |
| `conversation_comic` | 150 | 0 | 150 | 0.65 | Đạt |
| `conversation_scene` | 300 | 0 | 300 | 0.70 | Đạt |
| `culture` | 211 | 211 | 0 | 11.83 | Đạt |
| `grammar` | 255 | 0 | 255 | 0.57 | Đạt |
| `hanzi` | 324 | 0 | 324 | 1.32 | Đạt |
| `reading` | 432 | 0 | 432 | 0.64 | Đạt |
| `speaking` | 300 | 0 | 300 | 0.41 | Đạt |
| `vocab` | 1,387 | 374 | 1,013 | 12.80 | Đạt |
| `writing` | 200 | 0 | 200 | 0.35 | Đạt |
