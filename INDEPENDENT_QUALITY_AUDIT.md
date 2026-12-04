# Báo cáo kiểm toán độc lập HanPath (M35 hậu kiểm đến M42)

Tài liệu này được tạo trực tiếp từ mã nguồn, tệp dữ liệu JSON trong `public/data/`, và tệp `ASSET_MANIFEST.json` bằng script `scripts/m36_independent_audit.py`. Báo cáo không dựa vào kết luận tự báo cáo của các giai đoạn M00 đến M35 mà kiểm chứng trực tiếp từng mẫu câu, khung câu, nghĩa tiếng Việt, tài nguyên hình ảnh, thuật toán ghi nhớ, bản đồ kiến thức và độ chồng chéo đề thi.

## 1. Các lỗi nghiêm trọng phát hiện sau M35 (Baseline kiểm toán độc lập)

### 1.1. Tỷ lệ câu mẫu mang tính siêu ngôn ngữ và lặp khung câu ở các bộ dữ liệu gốc

Dù các bản ghi có `id` duy nhất và không lặp nguyên văn chuỗi ký tự, việc kiểm tra cấu trúc ngữ nghĩa cho thấy 13 trên 14 bộ dữ liệu sau M35 vẫn phụ thuộc nặng nề vào các khung câu rập khuôn (nhiều nơi chỉ thay tên nhân vật, địa điểm hoặc kẹp từ vựng mục tiêu vào ngoặc kép).

| Bộ dữ liệu | Tổng bản ghi | Câu siêu ngôn ngữ | Tỷ lệ (%) | Số khung câu độc lập | Tái sử dụng nhiều nhất cùng 1 khung |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `vocab.basicExample` | 5400 | 4865 | 90.1% | 3152 | 44 |
| `grammar.easyExamples[0]` | 465 | 452 | 97.2% | 73 | 8 |
| `lessons.dialogue[0]` | 300 | 300 | 100.0% | 10 | 30 |
| `confusables.correct[0]` | 520 | 520 | 100.0% | 60 | 9 |
| `translations.zh` | 3024 | 2853 | 94.3% | 120 | 48 |
| `writings.ref` | 504 | 462 | 91.7% | 102 | 9 |
| `speakings.promptZh` | 1008 | 996 | 98.8% | 22 | 100 |
| `listenings.transcriptZh` | 216 | 208 | 96.3% | 28 | 11 |
| `readings.sent[1]` | 432 | 264 | 61.1% | 17 | 144 |
| `exam-pool.stimulusZh` | 1306 | 275 | 21.1% | 993 | 10 |
| `visual/conversations` | 450 | 438 | 97.3% | 129 | 8 |
| `visual/picture-speaking` | 300 | 219 | 73.0% | 234 | 25 |
| `visual/picture-writing` | 200 | 124 | 62.0% | 140 | 4 |
| `visual/culture` | 211 | 2 | 0.9% | 211 | 1 |

### 1.2. Nghĩa tiếng Việt lỗi hoặc dịch máy móc từ CC-CEDICT

- Phát hiện **98** mục từ vựng trong `public/data/vocab/hsk-all.json` và **145** mục chữ Hán còn chứa chuỗi lỗi dạng `dạng biến thể của`, `biến thể er hoá của`, `dùng trong 傢伙`, `phản động; chống cộng sản`, hoặc ngoặc kép CC-CEDICT.
- Phát hiện **60** bản ghi mô tả trực quan trong `ASSET_MANIFEST.json` còn sót chữ phồn thể kèm bính âm số của CC-CEDICT.
- Trong `visual/picture-speaking.json`, có **233** lượt lặp tiêu đề tiếng Việt.

Ví dụ các mục nghĩa tiếng Việt lỗi đã quan sát trực tiếp trước khi sửa:

- `v-75` (好玩儿): `biến thể er hoá của 好玩`
- `v-78` (和): `dạng biến thể của 和`
- `v-86` (家): `dùng trong 傢伙|家伙 và 傢俱|家俱`
- `v-110` (里): `dạng biến thể của 裡|里`
- `v-127` (面条儿): `biến thể er hoá của 麵條|面条`
- `v-134` (哪儿): `ở đâu?; bất cứ đâu; nơi nào đó; (dùng trong câu hỏi tu từ) làm sao có thể ...?; làm sao có thể ... được?`
- `v-261` (一点儿): `biến thể er hoá của 一點|一点`
- `v-282` (这里): `dạng biến thể của 這裡|这里`
- `v-303` (白色): `màu trắng; nghĩa bóng: phản động; chống cộng sản`
- `v-305` (帮): `dạng biến thể của 幫|帮`

### 1.3. Kiểm toán ngữ nghĩa tài nguyên trực quan

- Tổng tài nguyên trong `ASSET_MANIFEST.json` thời điểm hậu M35: **3752** tệp.
- Nhóm từ vựng có 1580 tệp, trong đó Wikimedia Commons: **380**, OpenMoji: **995**, HanPath Studio Diagrams: **205**.
- Trong nhóm OpenMoji cho từ vựng, có **145** biểu tượng thuộc nhóm cấm sư phạm (`symbols`, `extras-openmoji`, nút ký hiệu tiếng Nhật) dễ gây hiểu nhầm nghiêm trọng.
- Phát hiện **29** từ chức năng hoặc từ trừu tượng cốt lõi (`是`, `会`, `可以`, `能`, `对`, `去`, `班`, `服务`, `和`, `里`, `从`) bị gán hình minh họa sai nghĩa như đồ hộp cho chữ `会`, thùng rác cho `可以`, xe đạp cho `班`, nắm đấm cho `是`.

### 1.4. Độ chồng chéo đề thi thử và thiếu ngân hàng đề đánh giá độc lập

- Ngân hàng `exam-pool.json` chỉ có **1306** câu cho 3.940 vị trí câu hỏi của 60 bộ đề thi (10 bộ mỗi cấp HSK 1 đến HSK 6).
- Tỷ lệ trùng lặp trung bình giữa các cặp đề trong cùng một cấp độ đo được ở baseline:
  - HSK 1: **35.6%** trùng câu hỏi trung bình giữa hai bộ đề.
  - HSK 2: **38.2%** trùng câu hỏi trung bình giữa hai bộ đề.
  - HSK 3: **35.6%** trùng câu hỏi trung bình giữa hai bộ đề.
  - HSK 4: **43.2%** trùng câu hỏi trung bình giữa hai bộ đề.
  - HSK 5: **40.9%** trùng câu hỏi trung bình giữa hai bộ đề.
  - HSK 6: **47.2%** trùng câu hỏi trung bình giữa hai bộ đề.
- Số lượng đề đánh giá độc lập chưa từng gặp (`exam-unseen-assessment.json`): **0** câu.

### 1.5. Khoảng trống về trí nhớ 8 chiều, bản đồ kiến thức và Daily Chinese

- Giao diện ôn tập 8 chiều đầy đủ (`DailyReviewPage.tsx`): **Chưa đầy đủ (chỉ render 2 chiều ở giao diện ôn tập cũ)**.
- Dịch vụ Bản đồ kiến thức và truy ngược tiên quyết hợp nhất (`knowledgeGraph.ts`): **Chưa có**.
- Động cơ buổi học thống nhất Daily Chinese kèm giảm dần Pinyin (`dailySessionEngine.ts`): **Chưa có**.
