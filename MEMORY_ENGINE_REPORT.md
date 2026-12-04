# Báo cáo động cơ ghi nhớ FSRS 8 chiều và Bản đồ kiến thức HanPath

Tài liệu này tổng hợp kết quả kiểm chứng thuật toán FSRS v5 theo 8 chiều kỹ năng độc lập, kiểm tra trí nhớ dài hạn, cơ chế giảm tải khi quên nhiều và chạy mô phỏng chu trình nhiều tháng.

## 1. Theo dõi 8 chiều ghi nhớ tách biệt

- Giao diện `DailyReviewPage.tsx` và động cơ `fsrsEngine.ts` hỗ trợ kiểm tra tương tác đủ 8 chiều: Nhớ nghĩa, Nhận diện mặt chữ, Nhớ cách viết, Nhớ Pinyin, Nhớ thanh điệu, Nhận diện khi nghe, Dùng đúng ngữ cảnh, Chủ động đặt câu.
- Điều kiện nâng mức `active_mastered` (Chủ động sử dụng): Bắt buộc đạt cả chiều nhận diện (`reps >= 2`, `stability >= 7` ngày) VÀ chiều sản sinh/chuyển hóa ngữ cảnh (`reps >= 3`, `lapses === 0`, `stability >= 21` ngày). Trả lời đúng 1 lần chỉ giữ ở mức `exposed` (Đã tiếp xúc).
- Điều chỉnh hàng đợi thông minh: khi có từ 80 thẻ đến hạn trở lên hoặc tỷ lệ lỗi từ 42% trở lên, `recommendedNewItems` tự động giảm về `0` để ưu tiên ôn tập sửa lỗi trước khi nạp kiến thức mới.

## 2. Kết quả đo 8 chiều trên hồ sơ mô phỏng 365 ngày

| Chiều ghi nhớ | Tổng thẻ tạo | Thẻ vững (`stability >= 7` ngày) | Độ ổn định trung bình (ngày) |
| :--- | ---: | ---: | ---: |
| Nhớ nghĩa | 391 | 390 | 361 |
| Nhận diện mặt chữ | 391 | 390 | 359.8 |
| Nhớ cách viết | 200 | 200 | 198.2 |
| Nhớ Pinyin | 391 | 389 | 403.2 |
| Nhớ thanh điệu | 391 | 389 | 358.4 |
| Nhận diện khi nghe | 391 | 389 | 377.7 |
| Dùng đúng ngữ cảnh | 391 | 390 | 351.3 |
| Chủ động đặt câu | 391 | 389 | 369.5 |

## 3. Kiểm chứng phản ứng khi gián đoạn học hoặc tỷ lệ sai cao

- Hồ sơ gián đoạn 14 ngày rồi giảm giờ học (90 ngày): tồn đọng tối đa 95 thẻ đến hạn, số ngày tự giảm một phần từ mới là 17, đóng băng 0 từ mới trong 58 ngày cao điểm.
- Hồ sơ hay quên tỷ lệ lỗi cao và tắt Nghe (180 ngày): `includeListening: false` được tuân thủ tuyệt đối (0 thẻ Listening bị ép học), hệ thống ghi nhận 100 lỗi và đã khắc phục 56 lỗi qua bài tập chuyển hóa.
