# Báo cáo Kiểm toán Nền tảng HanPath (VC01 & VC02)

Ngày kiểm toán: 2026-12-08 (commit gốc `feb530b`).

## 1. Số liệu thực tế đo trực tiếp từ dữ liệu hiện tại

| Thành phần | Số lượng đo trực tiếp | Đối chiếu đề cương HSK 3.0 (11/2025) | Ghi chú kiểm chứng |
| :--- | :---: | :---: | :--- |
| Từ vựng (`vocab/hsk-all.json`) | **5.400** mục | Khớp 5.400/5.400 mục (`300 + 200 + 500 + 1.000 + 1.600 + 1.800`) | Có 64 chữ đồng hình (130 mục từ theo từ loại/âm đọc) |
| Chữ Hán (`hanzi/hsk-all.json`) | **1.940** chữ | Khớp 1.940 chữ nhận diện (`246, 125, 284, 441, 431, 413`) và 700 chữ viết tay (`0, 100, 150, 150, 150, 150`) | Phủ 100% chữ Hán duy nhất trong 5.400 từ vựng; 1.940/1.940 có dữ liệu nét offline và có mặt trong `mmah_dictionary.txt` |
| Bài học (`lessons.json`) | **300** bài | Chia máy móc 50 bài mỗi cấp | Bị chia theo thứ tự chữ cái (4 từ/bài ở HSK 2, 36 từ/bài ở HSK 6) |
| Ngữ pháp (`grammar/hsk1-6.json`) | **571** mục | 452 dòng đề cương + 119 chuyên đề tổng hợp | Đã hoàn thiện trong GA01-GA15, cần giữ nguyên và liên kết vào từng bài |
| Học liệu mở rộng | 432 bài đọc, 1.008 nói, 216 nghe, 504 viết, 520 nhóm dễ nhầm, 3.024 câu dịch | Tồn tại song song, chưa gắn kết thành bài học 10 phần thống nhất theo chủ đề | Playbook, Discovery, Story Library, Think in Chinese, 60 đề thi, FSRS 8 chiều đang hoạt động ổn định |

## 2. Các vấn đề chất lượng phát hiện trong VC01

1. **Ví dụ từ vựng thiếu số lượng và rập khuôn**:
   - Phân bố số câu ví dụ khác nhau trên mỗi từ: **1.562** từ chỉ có 1 ví dụ, **3.838** từ có 2 ví dụ, **0** từ có đủ 3 ví dụ theo chuẩn mới.
   - Có **78** câu ví dụ không chứa từ mục tiêu.
   - Tồn tại câu khuôn mẫu lặp qua nhiều cấp độ như `"这家街角老店里的{word}一直很受附近居民欢迎。"` dùng cho `边` (HSK 1), `把握` (HSK 5), `百货` (HSK 6).
2. **Mục từ thiếu chiều sâu sử dụng và sai nghĩa theo từ loại**:
   - **5.400/5.400** mục từ có `collocations: []`, `commonMistake` trống và `nearSynonyms: []`.
   - `usageContext` rập khuôn chung chung (`"Dùng trong giao tiếp và đọc hiểu HSK X."`).
   - Nhiều cặp đồng hình bị trộn nghĩa sai từ loại: `本 v-10 (HSK 1, lượng từ)` ghi nghĩa gốc rễ thay vì `cuốn/quyển`; `别 v-311 (HSK 2, phó từ)` ghi `rời khỏi; chia tay` thay vì `đừng`; `会 v-683 (HSK 3, danh từ)` trùng nghĩa động từ; `只 v-287` và `v-975` lẫn lộn `con/chiếc` và `chỉ`; `喂 v-218` và `v-3195` lẫn lộn `alo` và `cho ăn`.
   - Chưa có phân tích từ ghép (word/morpheme breakdown) và mạng lưới họ từ.
3. **Chữ Hán thiếu mẹo nhớ và phân tích thành phần**:
   - **870/1.940** chữ (gồm cả chữ cốt lõi như `休, 林, 困, 电, 学, 器, 好`) có `pedagogicalMnemonic` trống.
   - **1.070** mẹo nhớ còn lại viết theo mẫu công thức máy móc (`"Nhóm âm 马: ghép với bộ 女..."`).
   - **1.856/1.940** chữ chưa có danh sách chữ dễ nhầm (`confusableChars`).
   - `HanziLabPage.tsx` chỉ mã hóa cứng 3 họ chữ hình thanh (`青, 马, 包`).
   - Một số bộ thủ bị thiếu nghĩa tiếng Việt (như `囗()`, `曰()`).
4. **Cấu trúc 300 bài học cũ rời rạc và quá vụn/quá tải**:
   - Chia đều 50 bài mỗi cấp theo bảng chữ cái (`l-1-01` ghép `爱` với `饭店`; `l-2-01` ghép `啊, 过` vào chủ đề `"Thời tiết: Biến đổi khí hậu"`).
   - HSK 2 bị chia nhỏ chỉ 4 từ mới mỗi bài; HSK 5 (32 từ/bài) và HSK 6 (36 từ/bài) bị quá tải.
   - Hội thoại trong `lessons.json` có câu vô nghĩa hoặc lệch bản dịch tiếng Việt (ví dụ `l-2-01` có câu `"把门口放到了最外层"` và bản dịch ghép lỗi dấu ngoặc).
   - Thiếu phần Speaking thực hành, Reading riêng có kiểm soát từ vựng, Listening và Writing gắn ngay trong mỗi bài, chưa có bài ôn tập tích lũy theo cụm chủ đề và bài chuyển tiếp cấp độ.

## 3. Phân ranh giới học liệu trong Coverage Manifest (VC02)

Tệp `public/data/curriculum/coverage-manifest.json` tách bạch 5 tầng dữ liệu:
1. **Từ vựng và chữ Hán cốt lõi HSK 3.0 (`hskCore`)**: 5.400 mục từ và 1.940 chữ nhận diện / 700 chữ viết tay đối chiếu 100% khớp đề cương `hsk-3.0-2025-11`.
2. **Từ bổ trợ giao tiếp (`communicativeSupplement`)**: từ cần thiết để câu ví dụ và bài đọc tự nhiên, có chú thích riêng và không tính vào chỉ số hoàn thành HSK.
3. **Từ vựng truyện, video và Discovery (`storyVideoDiscovery`)**: tách riêng; dữ liệu Discovery hiện sử dụng thêm **1.697** chữ Hán ngoài danh sách 1.940 chữ HSK 1-6.
4. **Từ vựng cá nhân (`personalExpansion`)**: ghi nhận trong IndexedDB (`customDictionary`, `userTemplates`, `personalVocab`).
5. **Ánh xạ HSK 2.0 cũ (`legacyHsk2Mapping`)**: thống kê theo từng cấp qua trường `legacyHsk2Level`.
