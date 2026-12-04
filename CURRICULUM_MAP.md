# Bản đồ giáo trình từ HSK 1 đến HSK 6

Giáo trình của HanPath được thiết kế theo đề cương HSK 3.0 công bố tháng 11/2025, tổ chức theo cấu trúc tiên quyết chặt chẽ và mở rộng vòng xoáy theo chủ đề từ dễ đến khó.

## 1. Cấu trúc phân bổ 300 bài học chuẩn HSK 3.0

| Cấp độ | Số bài học | Từ vựng mới | Tổng từ tích lũy | Chữ nhận diện mới | Tổng chữ nhận diện | Chữ viết tay mới | Điểm ngữ pháp |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| HSK 1 | 50 | 300 | 300 | 246 | 246 | 0 | 69 |
| HSK 2 | 50 | 200 | 500 | 125 | 371 | 100 | 78 |
| HSK 3 | 50 | 500 | 1.000 | 284 | 655 | 150 | 99 |
| HSK 4 | 50 | 1.000 | 2.000 | 441 | 1.096 | 150 | 97 |
| HSK 5 | 50 | 1.600 | 3.600 | 431 | 1.527 | 150 | 71 |
| HSK 6 | 50 | 1.800 | 5.400 | 413 | 1.940 | 150 | 51 |

Toàn bộ 5.400 mục từ chính thức và 1.940 chữ Hán nhận diện đều được gắn vào danh sách `newVocabIds` và `newHanziChars` trong `public/data/lessons.json`, đạt tỷ lệ bao phủ 100%.

## 2. Quy trình 10 bước chuẩn sư phạm trong mỗi bài học

1. **Ôn kiến thức cũ liên quan**: Kết nối từ vựng và mẫu câu của bài trước để không học rời rạc.
2. **Giải thích kiến thức mới**: Trình bày bằng tiếng Việt tự nhiên như giáo viên giảng bài, đặt hoàn cảnh sử dụng trước thuật ngữ.
3. **Ví dụ đơn giản**: Hai câu mẫu ngắn đã kiểm định âm tiết Pinyin và nghĩa tiếng Việt tự nhiên.
4. **Phân tích từng phần**: Tách rõ từng thành phần trong câu (Chủ ngữ, Thời gian, Địa điểm, Trạng ngữ, Động từ, Tân ngữ).
5. **Luyện có hướng dẫn**: Bài tập trắc nghiệm và điền khuyết có giải thích chi tiết ngay sau khi chọn.
6. **Tự làm bài**: Bài tập dịch Việt sang Trung và sắp xếp trật tự câu không gợi ý sẵn đáp án.
7. **Chữa lỗi thường gặp**: Nêu rõ các lỗi tiếng Việt dịch từng chữ và nhầm Hán Việt hay mắc.
8. **Bài luyện tương tự (chuyển hóa)**: Đổi từ khóa sang ngữ cảnh khác để tránh nhớ máy móc.
9. **Ứng dụng vào hội thoại thực tế**: Đoạn hội thoại ngắn gắn với một trong 152 chủ đề đời sống.
10. **Lên lịch ôn lại FSRS**: Đẩy thẻ 8 chiều kỹ năng của từ mới và chữ Hán vào `db.fsrsCards`.

## 3. Lộ trình xoắn ốc theo 38 lĩnh vực và 152 chủ đề

Mỗi trong số 152 chủ đề (`public/data/topics.json`) được cấu trúc theo 3 tầng độ sâu:

- **Tầng nền tảng (HSK 1 đến 2)**: Giao tiếp sinh tồn, chào hỏi, mua sắm, thời gian, gia đình, trường học.
- **Tầng mở rộng (HSK 3 đến 4)**: Kể chuyện, giải thích nguyên nhân kết quả, trao đổi công việc, viết thư và tin nhắn mạch lạc.
- **Tầng chuyên sâu (HSK 5 đến 6)**: Văn bản báo chí, khoa học phổ thông, văn hóa xã hội, nghị luận đa chiều và tóm tắt bài đọc dài.

## 4. Ma trận 10 nhóm kỹ năng và tài nguyên bổ trợ

- **Từ vựng và Từ dễ nhầm**: 5.400 từ chuẩn HSK 3.0 + 30.000 mục từ mở rộng + 520 nhóm từ dễ nhầm (`confusables.json`).
- **Chữ Hán và Nét viết**: 1.940 bộ nét ngoại tuyến đầy đủ + nhóm họ chữ hình thanh (`青`, `马`, `包`).
- **Phát âm và Thanh điệu**: 21 thanh mẫu, hệ thống vận mẫu, biến điệu tương tác (`3+3`, `一`, `不`), cặp lỗi người Việt hay mắc và biểu đồ F0.
- **Ngữ pháp và Ghép câu**: 465 điểm ngữ pháp có cây tiên quyết + bài tập kéo thả ghép câu chấp nhận nhiều trật tự hợp lệ.
- **Đọc, Viết, Nói, Nghe**: 614 bài đọc + 611 hội thoại, 504 bài viết + 3.024 câu dịch, 1.008 nhiệm vụ nói, 216 bài nghe, 60 đề thi thử.
