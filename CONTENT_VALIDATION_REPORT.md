# Báo cáo kiểm định chất lượng học liệu

Tệp này ghi nhận kết quả kiểm định tự động đối với toàn bộ dữ liệu JSON và tài nguyên trực quan trong `public/data/` và `public/assets/` vào ngày 2026-12-08.

## 1. Quy trình kiểm định tự động đang áp dụng

1. **Kiểm định cấu trúc Zod (`npm run validate:content`)**: Kiểm tra toàn bộ **33 tệp dữ liệu chính** (bao gồm 14 tệp phân mảnh của Học viện Ngữ pháp) và từ chối mọi bản ghi thiếu trường bắt buộc hoặc trùng lặp mã định danh (`id` / `char`).
2. **Kiểm định âm tiết Pinyin (`npm run validate:pinyin`)**: Đối chiếu **25.323** câu tiếng Trung trong toàn hệ thống với danh sách âm đọc đa âm hợp lệ của `pypinyin`, phát hiện tức thời mọi trường hợp sai thanh mẫu, vận mẫu hoặc nhảy âm tiết.
3. **Kiểm định chống văn phong AI sáo rỗng (`npm run validate:no-slop`)**: Rà soát **197** tệp mã nguồn, dữ liệu JSON và báo cáo, đảm bảo 0 em dash, 0 en dash, 0 emoji trang trí, và 0 cụm tiếng Việt mất dấu.
4. **Kiểm định Học viện Ngữ pháp (`npm run validate:grammar`)**: Kiểm định độc lập 571 sổ tay 10 phần, 1.717 bài luyện 16 dạng, 131 nhóm phân biệt (`optionsMeta` khớp 100%), 292 chỉ mục tra từ, và 361 sơ đồ SVG khái niệm (`28` họ sơ đồ, 0 cắt cụt ngoặc đơn).
5. **Kiểm định phủ đề cương & đồng bộ tài nguyên (`vitest run`, `validate:assets`, `validate:quality-gate`)**: **31/31** tệp Vitest (**88/88** test) và **3.815** tài nguyên hình ảnh độc lập đạt chuẩn 100%.

## 2. Phân bổ trạng thái xác minh nguồn (`verificationStatus`)

HanPath tuân thủ nguyên tắc trung thực tuyệt đối: **không** gắn nhãn `human_reviewed` khi chưa có chuyên gia bản ngữ rà soát trực tiếp.

| Trạng thái xác minh | Nguồn dữ liệu | Ý nghĩa |
| :--- | :--- | :--- |
| `source_verified` | Đề cương chính thức HSK 3.0 (11/2025), Unihan, Arphic Strokes, Make Me a Hanzi | Đối chiếu trực tiếp từ nguồn chuẩn gốc |
| `automated_checked` | Nội dung Học viện Ngữ pháp, Playbook, Discovery, đề thi, SVG trực quan | Nội dung sư phạm do HanPath biên soạn và đã qua vòng phản biện độc lập + kiểm định tự động (Zod, `pypinyin`, anti-slop, quality-gate) |

## 3. Các giới hạn minh bạch đã ghi nhận

- Dữ liệu nét chữ từ Make Me a Hanzi cho phép luyện đúng thứ tự nét hoàn toàn offline, nhưng đánh giá hình học nét viết dựa trên mẫu chuẩn chứ không thay thế chấm thư pháp tự do của giáo viên.
- Âm thanh tích hợp mặc định dùng công nghệ đọc tổng hợp trình duyệt (TTS) và được gắn nhãn rõ ràng `(TTS)` ở mọi màn hình.
- Kết quả thi thử tại Trung tâm luyện thi là điểm ước lượng luyện tập nội bộ, không phải bảng điểm chính thức do CTI cấp.
