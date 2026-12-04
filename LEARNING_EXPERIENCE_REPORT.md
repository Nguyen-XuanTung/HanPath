# Báo cáo trải nghiệm học tập dài hạn và mô phỏng 30 đến 365 ngày HanPath

Báo cáo này đánh giá tính liên kết của chế độ Daily Chinese 9 bước, Bản đồ kiến thức truy ngược tiên quyết, và kết quả chạy mô phỏng phần mềm 4 hồ sơ người học qua 30, 90, 180 và 365 ngày.

## 1. Kết quả mô phỏng phần mềm dài hạn

| Hồ sơ mô phỏng | Số ngày | Cấp đầu -> cuối | Tổng lượt ôn FSRS | Đã nhận diện | Chủ động sử dụng | Thẻ dài hạn (>=14d) |
| :--- | ---: | :--- | ---: | ---: | ---: | ---: |
| Người học HSK 2 đều đặn 30 phút mỗi ngày (30 ngày) | 30 | HSK 2 -> HSK 2 | 957 | 49 | 16 | 286 |
| Người học gián đoạn 14 ngày rồi đổi lịch 45 phút xuống 30 phút (90 ngày) | 90 | HSK 2 -> HSK 2 | 1460 | 38 | 23 | 261 |
| Người học hay quên, tắt nghe để tự luyện ngoài (180 ngày) | 180 | HSK 2 -> HSK 2 | 1728 | 18 | 6 | 111 |
| Người học chuyên sâu từ HSK 1 lên HSK 6, 75 phút mỗi ngày (365 ngày) | 365 | HSK 1 -> HSK 3 | 15984 | 391 | 343 | 2908 |

- Kiểm chứng sao lưu và khôi phục dữ liệu Dexie tại ngày thứ 90 (`exportBackup` / `importBackup`): **Thành công 100%, giữ nguyên toàn bộ cài đặt, tiến độ và lịch sử học**.

## 2. Giới hạn minh bạch giữa mô phỏng phần mềm và hiệu quả học thật của con người

- **Cảnh báo phương pháp luận**: Các con số trong bảng mô phỏng được tạo từ tập luật xác suất mô phỏng người học nhằm kiểm chứng rằng bộ lập lịch FSRS, cơ chế giảm tải backlog, tắt Nghe (`includeListening: false`), Daily Chinese và tính toàn vẹn dữ liệu hoạt động ổn định trong thời gian dài (30 đến 365 ngày) mà không bị sập, tràn bộ nhớ hay làm mất dữ liệu.
- Mô phỏng phần mềm **không** phải là bằng chứng khoa học về tốc độ tiếp thu thực tế của người học thật. Hiệu quả thực tế phụ thuộc vào thời lượng phát âm thành tiếng, đọc hiểu thực tế và thực hành giao tiếp ngoài đời thực của người học.

## 3. Hạng mục nên có giáo viên tiếng Trung bản ngữ thẩm định bổ sung

1. Sắc thái tự nhiên và ngữ dụng cao cấp ở các câu ví dụ HSK 5 đến HSK 6.
2. Bộ đề đọc hiểu và viết luận mô phỏng HSK 5 đến HSK 6 để tiệm cận sát hơn văn phong ra đề thực tế của CTI.
3. Thu âm giọng người thật cho các bài hội thoại và nghe hiểu hiện đang sử dụng TTS trình duyệt.
