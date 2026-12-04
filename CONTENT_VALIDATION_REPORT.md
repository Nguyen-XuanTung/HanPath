# Báo cáo kiểm định chất lượng học liệu

Tệp này ghi nhận kết quả kiểm định tự động đối với toàn bộ dữ liệu JSON trong `public/data/` vào ngày 2026-12-04.

## 1. Quy trình kiểm định tự động đang áp dụng

1. **Kiểm định cấu trúc Zod (`npm run validate:content`)**: Kiểm tra toàn bộ 12 tệp dữ liệu chính và từ chối mọi bản ghi thiếu trường bắt buộc hoặc trùng lặp mã định danh (`id` / `char`).
2. **Kiểm định âm tiết Pinyin (`npm run validate:pinyin`)**: Đối chiếu từng chữ Hán trong câu mẫu với danh sách âm đọc đa âm hợp lệ của `pypinyin`, phát hiện tức thời mọi trường hợp sai thanh mẫu, vận mẫu hoặc nhảy âm tiết.
3. **Kiểm định chống văn phong AI sáo rỗng (`npm run validate:no-slop`)**: Rà soát toàn bộ mã nguồn, dữ liệu JSON và tài liệu, đảm bảo 0 em dash, 0 en dash, 0 emoji trang trí, và 0 cụm tiếng Việt mất dấu.
4. **Kiểm thử bao phủ đề cương (`vitest run`)**: Đối chiếu số lượng chính xác 5.400 từ, 1.940 chữ nhận diện, 700 chữ viết tay và 1.940 bộ dữ liệu nét viết offline.

## 2. Phân bổ trạng thái xác minh nguồn (`verificationStatus`)

HanPath tuân thủ nguyên tắc trung thực tuyệt đối: không gắn nhãn `human_reviewed` khi chưa có chuyên gia bản ngữ rà soát trực tiếp.

| Trạng thái xác minh | Số bản ghi | Ý nghĩa |
| :--- | ---: | :--- |
| `source_verified` | 7,790 | Đối chiếu trực tiếp từ đề cương chính thức HSK 3.0 (11/2025), Unihan, Arphic Strokes |
| `automated_checked` | 10,111 | Nội dung sư phạm do HanPath biên soạn và đã qua kiểm tra schema + pypinyin tự động |

## 3. Các giới hạn minh bạch đã ghi nhận

- Dữ liệu nét chữ từ Make Me a Hanzi cho phép luyện đúng thứ tự nét hoàn toàn offline, nhưng đánh giá hình học nét viết dựa trên mẫu chuẩn chứ không thay thế chấm thư pháp tự do của giáo viên.
- Âm thanh tích hợp mặc định dùng công nghệ đọc tổng hợp trình duyệt (TTS) và được gắn nhãn rõ ràng `(TTS)` ở mọi màn hình.
- Kết quả thi thử tại Trung tâm luyện thi là điểm ước lượng luyện tập nội bộ, không phải bảng điểm chính thức do CTI cấp.
