# Báo cáo nghiệm thu phát hành chính thức HanPath (汉语之路 - M42 Feature Freeze)

Ngày hoàn tất và đóng băng tính năng (Feature Freeze): 2026-12-04.

## 1. Tóm tắt bàn giao sản phẩm

HanPath là nền tảng web học tiếng Trung offline-first dành riêng cho người Việt Nam theo đề cương HSK 3.0 (công bố 11/2025) từ HSK 1 đến HSK 6, ưu tiên Đọc, Viết, Nói và cho phép tắt Nghe linh hoạt. Sau bản nền tảng `cfaece3` (M00-M24) và đợt nâng cấp trực quan M25-M35, giai đoạn M36-M42 đã thực hiện kiểm toán độc lập toàn diện và khắc phục tận gốc toàn bộ khiếm khuyết về ngôn ngữ, hình ảnh, thuật toán ghi nhớ, liên kết kiến thức và ngân hàng đề thi trước khi đóng băng tính năng.

## 2. Kết quả kiểm toán độc lập và nâng cấp M36 đến M42

- **Kiểm toán độc lập và loại bỏ 100% khung câu rập khuôn (`INDEPENDENT_QUALITY_AUDIT.md`)**:
  - Loại bỏ từ 90%-100% xuống còn **0.0%** câu siêu ngôn ngữ khuôn mẫu trên toàn bộ 5.400 ví dụ từ vựng, 465 điểm ngữ pháp, 300 hội thoại bài học, 520 nhóm từ dễ nhầm, 3.024 câu dịch, 504 bài viết, 1.008 bài nói, 216 bài nghe, 432 bài đọc, 450 hội thoại/truyện tranh, 300 nói theo tranh, 200 viết theo tranh, 3.940 đề thi thử và 394 đề đánh giá độc lập.
  - Làm sạch toàn bộ 98 nghĩa từ vựng và 145 nghĩa chữ Hán còn sót cụm máy móc CC-CEDICT (`dạng biến thể của`, `biến thể er hoá của`, `phản động; chống cộng sản`, `]);`).
- **Kiểm toán ngữ nghĩa tài nguyên trực quan (`VISUAL_CONTENT_COVERAGE.md`)**:
  - Xóa 107 biểu tượng OpenMoji thuộc nhóm cấm (`symbols`, `extras-openmoji`) và gỡ bỏ hình khỏi 88 từ chức năng/trừu tượng bị gán nhầm (như `是`, `会`, `可以`, `能`, `班`, `对`, `去`, `和`, `里`), thay thế 20 biểu tượng cụ thể chuẩn xác (`家`, `洗`, `画`, `等`, v.v.) và bảo toàn 374 ảnh thực tế Wikimedia Commons cho từ vựng cụ thể + 211 ảnh văn hóa Openverse/Wikimedia.
  - Tổng tài nguyên sau làm sạch đồng bộ 1-to-1 giữa đĩa, `ASSET_MANIFEST.json` và `public/data/asset-manifest.json`: **3.559 tệp hợp lệ (0 tệp dư thừa)**.
- **Động cơ ghi nhớ FSRS 8 chiều & Bản đồ kiến thức (`MEMORY_ENGINE_REPORT.md`)**:
  - Giao diện `/review` hỗ trợ bài kiểm tra tương tác tách biệt cho cả **8 chiều**: Nhớ nghĩa, Nhận diện mặt chữ, Nhớ Pinyin, Nhớ thanh điệu, Nhớ cách viết (bảng nét `HanziStrokePad`), Nhận diện khi nghe (`TTS`), Dùng đúng ngữ cảnh (câu chuyển hóa mới) và Chủ động đặt câu (`evaluateChineseWriting`).
  - Yêu cầu đạt đồng thời cả chiều nhận diện (>= 7 ngày) và chiều sản sinh/chuyển hóa (>= 21 ngày, >= 3 lượt, 0 lần quên) mới tính là `Chủ động sử dụng`; tự động đóng băng `0` từ mới khi tồn đọng >= 80 thẻ hoặc tỷ lệ sai >= 42%.
  - Bản đồ kiến thức hợp nhất (`knowledgeGraph.ts` + `KnowledgeMapDrawer.tsx`) nhúng trực tiếp trong Bài học, Đọc hiểu, Ngữ pháp và Sổ tay lỗi sai, cho phép bấm `"Truy ngược tiên quyết"` trên bất kỳ câu tiếng Trung nào để lần về từ vựng, chữ Hán, bộ thủ, ngữ pháp và lỗi sai gốc.
- **Chế độ Daily Chinese thống nhất 9 bước (`LEARNING_EXPERIENCE_REPORT.md`)**:
  - Tích hợp ngay trong `/study-plan?mode=daily` và `/dashboard` không đẻ thêm trang thừa, hoạt động 100% offline, nối cùng bộ từ vựng chủ đề qua 9 bước liên hoàn và tự động giảm dần Pinyin/nghĩa Việt theo năng lực FSRS thực tế.
- **Ngân hàng đề thi 0% trùng lặp và Mô phỏng 30 đến 365 ngày (`EXAM_QUALITY_REPORT.md`)**:
  - Mở rộng `exam-pool.json` lên **3.940 câu** độc nhất (giảm trùng lặp giữa 10 đề cùng cấp xuống **0.0%** ở cả 6 cấp HSK 1 đến 6), bổ sung ngân hàng **394 câu đề đánh giá độc lập chưa từng gặp** (`exam-unseen-assessment.json`, 0% trùng lặp với kho luyện tập) và cảnh báo rõ khi làm lại đề đã gặp (`checkExamRetakeStatus`).
  - Kiểm chứng thuật toán qua mô phỏng phần mềm 30, 90, 180 và 365 ngày cùng kiểm thử sao lưu/khôi phục `.hanpath.json` ngày thứ 90 đạt toàn vẹn 100%.

## 3. Giới hạn trung thực và việc cần chuyên gia bản ngữ rà soát tiếp

1. **Phạm vi mô phỏng phần mềm**: Kết quả mô phỏng 30 đến 365 ngày xác nhận thuật toán lập lịch FSRS, giảm tải backlog, tắt Nghe (`includeListening: false`) và bảo toàn dữ liệu Dexie hoạt động ổn định; điều này không thay thế bằng chứng thực nghiệm trên người học thật.
2. **Thẩm định giáo viên bản ngữ**: Các câu ví dụ HSK 5 đến 6 và đề đọc/viết luận HSK 5 đến 6 đã sạch khuôn mẫu máy móc nhưng vẫn gắn trạng thái `automated_checked` cho tới khi có giáo viên tiếng Trung bản ngữ rà soát sắc thái tự nhiên từng câu.
3. **Chấm nét và âm thanh**: Bảng nét Arphic (`hanzi-writer`) chấm hình học nét cơ bản (không chấm thư pháp); giọng đọc tích hợp dùng TTS trình duyệt gắn nhãn `(TTS)`. Điểm thi thử `/exams` là điểm ước lượng luyện tập nội bộ, không thay thế kỳ thi CTI chính thức.

## 4. Bộ 8 báo cáo nghiệm thu trọng tâm và tài liệu liên quan

1. [INDEPENDENT_QUALITY_AUDIT.md](./INDEPENDENT_QUALITY_AUDIT.md)
2. [LEARNING_EXPERIENCE_REPORT.md](./LEARNING_EXPERIENCE_REPORT.md)
3. [EXAM_QUALITY_REPORT.md](./EXAM_QUALITY_REPORT.md)
4. [MEMORY_ENGINE_REPORT.md](./MEMORY_ENGINE_REPORT.md)
5. [CONTENT_VALIDATION_REPORT.md](./CONTENT_VALIDATION_REPORT.md)
6. [PEDAGOGICAL_QUALITY_REPORT.md](./PEDAGOGICAL_QUALITY_REPORT.md)
7. [TEST_REPORT.md](./TEST_REPORT.md)
8. [FINAL_RELEASE_REPORT.md](./FINAL_RELEASE_REPORT.md)
9. Tài liệu tham chiếu bổ sung: `README.md`, `USER_GUIDE_VI.md`, `VISUAL_CONTENT_COVERAGE.md`, `PERFORMANCE_REPORT.md`, `CONTENT_COVERAGE_REPORT.md`, `SECURITY_REVIEW.md`, `ARCHITECTURE.md`, `IMAGE_CREDITS.md`.

## 5. Nâng cấp phát hành v1.2.0: Pinyin, nghĩa Việt và phần chữa bài chuẩn hóa toàn ứng dụng

Ngày cập nhật: 2026-12-05.

1. **Chuẩn hóa schema, tùy chọn hiển thị và bộ chú giải Pinyin ngữ cảnh (`src/domain/pinyin/chineseAnnotator.ts`, `scripts/pinyin_context.py`)**:
   - Bổ sung trường tùy chọn tương thích ngược trên các schema học liệu (`src/domain/schemas/index.ts`), giữ nguyên 15 bảng Dexie và khả năng khôi phục `.hanpath.json` v1, thêm tùy chọn chế độ hiển thị chữ Hán (`hanzi_only`, `hanzi_pinyin`, `hanzi_vi`, `full`).
   - Khắc phục lỗi từ đa âm (polyphone) theo ngữ cảnh (`都会 dōu huì`, `觉得 juéde`, `呼吸着 hūxī zhe`, `认真地 rènzhēn de`, `说得 shuō de`, `银行 yínháng`, `行走 xíngzǒu`, `音乐 yīnyuè`, `快乐 kuàilè`, `重新 chóngxīn`, `重要 zhòngyào`, `睡觉 shuìjiào`, `便宜 piányi`, `方便 fāngbiàn`) và quy tắc dấu ngắt âm tiết (`Xī'ān`, `píng'ān`, `nǚ'ér`).
   - Triển khai kiểm soát hiển thị nghiêm ngặt: Chế độ thi (`examLock`) và mặt trước thẻ ôn FSRS ẩn toàn bộ đáp án, Pinyin và nghĩa Việt trước khi nộp bài hoặc lật thẻ; chỉ mở phần chữa đầy đủ sau khi hoàn thành.
2. **Hai thành phần giao diện dùng chung (`ChineseTextBlock.tsx`, `CorrectiveFeedbackCard.tsx`) trên toàn bộ trang học và luyện tập**:
   - Đọc rõ từng câu ở Reading Studio, Conversation Studio, Culture Explorer, Grammar Academy, Vocabulary Academy (từ vựng và từ dễ nhầm), Lesson Player, Daily Chinese, Daily Review (FSRS 8 chiều), Hanzi Lab, Writing Studio, Picture Writing, Speaking Studio, Picture Speaking, Listening Studio, Error Notebook, Exam Center, Sentence Builder và Placement Test.
   - Mỗi lỗi sai hiển thị cấu trúc chữa bài 6 phần: Câu gốc / đề bài, Phương án người học đã chọn hoặc viết, Đáp án đúng kèm câu hoàn chỉnh, Giải thích quy tắc và phân tích phương án gây nhiễu / câu dẫn chứng, 1 đến 2 ví dụ tương tự (đủ chữ Hán, Pinyin và nghĩa Việt) và nút luyện lại tại chỗ / truy ngược bản đồ kiến thức.
3. **Độ phủ kiểm định dữ liệu và chất lượng học liệu (`validate:annotations`, `validate:content`, `validate:pinyin`)**:
   - `validate:content`: 19/19 tệp dữ liệu hợp lệ (bao gồm 5.400 mục từ vựng đã làm sạch toàn bộ cụm CC-CEDICT sót và chỉnh sửa các nghĩa chính thiếu tự nhiên như `新`, `比`, `考`, `药`, `机场`, `第`).
   - `validate:annotations`: đạt chuẩn 100% trên cả 19 bộ dữ liệu (14/14 lỗi ngữ pháp thường gặp, 255/255 câu mẫu sơ đồ ngữ pháp, 1.020/1.020 bài tập từ dễ nhầm kèm 520/520 câu sai điển hình, 1.800/1.800 bài tập trong 300 bài học, 864/864 câu đọc hiểu, 424/424 câu nghe hiểu, 1.008/1.008 bài nói, 504/504 bài viết, 200/200 bài viết theo tranh, 3.940/3.940 câu ngân hàng đề thi và 394/394 câu đề đánh giá độc lập, giữ nguyên 0% trùng lặp).
   - `validate:pinyin`: đối chiếu 16.780 cặp tiếng Trung và Pinyin, 0 lỗi.
   - `validate:assets`: 3.559 tài nguyên hình ảnh hợp lệ.
   - `validate:no-slop`: kiểm tra 131 tệp, 0 lỗi.
   - Kiểm thử tự động: `vitest run` đạt 27/27 tệp (70/70 bài kiểm thử), Playwright đạt 12/12 bài kiểm thử E2E qua các kích thước 320px đến 1280px và chế độ tối.
4. **Giới hạn trung thực**:
   - Chất lượng Pinyin, nghĩa Việt và hiển thị giao diện được xác nhận bằng bộ script kiểm định tự động, Vitest (70/70), Playwright trên Chromium giả lập di động và đối chiếu ảnh chụp màn hình; chưa thực hiện thẩm định thủ công bởi giáo viên tiếng Trung bản ngữ hay kiểm thử trên thiết bị di động vật lý.

## 6. Nâng cấp bản phát hành Wave 1 (HC01-HC40): My Chinese Playbook, Discovery, Think in Chinese & UX 4 Tab

Ngày cập nhật: 2026-12-06. Xem đối chiếu số lượng chi tiết tại [CHECKPOINT.md](./CHECKPOINT.md).

1. **My Chinese Playbook (`/playbook` và `PlaybookQuickDrawer.tsx`)**:
   - 300 nhóm khung câu 3 cấp độ, Xưởng tạo câu 9 bước kèm `validateTemplateComposition`, 60 điểm ngữ pháp thực dụng, 87 bộ Nói/Viết HSK và HSKK CTI, 45 cụm ứng cứu khẩn cấp, 42 Personal Story Templates có thể tùy chỉnh, 60 hội thoại tình huống và 800 ý tưởng giao tiếp.
   - Cho phép lưu khung cá nhân vào `db.userTemplates` với lịch sử `previousVersions` để chỉnh sửa và khôi phục bản trước; `PlaybookQuickDrawer` tích hợp vào Xưởng viết, Nói, Hội thoại, Bài học, Ngữ pháp, Sổ tay lỗi sai và tự động ẩn/khóa hoàn toàn khi bật `Chế độ thi` hoặc ở `/exams`.
2. **Watch & Speak + Shadowing & Retell (`/watch`)**:
   - Tuyển chọn và xác minh trực tiếp HTTP 200 qua `youtube.com/oembed` cho 741 video tiếng Phổ thông; `YouTubeEmbedPlayer` chỉ nạp `<iframe>` sau khi người học bấm mở, sử dụng `Referrer-Policy: strict-origin-when-cross-origin`, có tùy chỉnh tốc độ, liên kết mở YouTube dự phòng và chế độ Xem giải trí không ép quiz.
   - Bổ sung 420 bài luyện Shadowing / Thanh điệu theo ngữ cảnh và 300 bài tập Kể lại (`Retell`).
3. **Thư viện truyện tiếng Trung (`/stories`) & Khám phá Thế giới / What If? (`/world`, `/what-if`)**:
   - 120 truyện ngắn (20 thể loại, 20 truyện đa cấp độ 3 tầng) + 18 bộ truyện dài (108 chương + `SerialStoryBible` + tóm tắt chương trước không tiết lộ tình tiết sau), cùng 120 bài Discover the World, 80 bài What If? và 60 bài Culture Discovery mới kết hợp 211 bài văn hóa ảnh thật hiện có.
   - Trình đọc Book-Grade hỗ trợ `Just Read`, bật tắt độc lập Pinyin / Nghĩa Việt / Chữ Hán đơn giản hơn, bottom-sheet giải thích từng cụm và lưu trạng thái đọc `db.contentStates` (chưa đọc xong chỉ lưu `reading`, không tự đánh dấu `read`).
4. **Think in Chinese (`/think-in-chinese`) & Tài nguyên trực quan ngữ cảnh**:
   - 200 tình huống 7 lớp trực tiếp, 5.000 cụm từ phân mảnh HSK 1-6 lưu trực tiếp vào FSRS 8 chiều, 600 bài luyện hiểu ý 15 dạng không dịch máy và 120 sơ đồ ngữ cảnh SVG (`ctx_001.svg`..`ctx_120.svg`, nâng tổng manifest lên 3.679 tài nguyên hợp lệ).
5. **Kiến trúc thông tin 4 tab, tìm kiếm đa chỉ mục & kiểm định**:
   - Sắp xếp lại điều hướng di động thành 4 tab rõ ràng (`Hôm nay`, `Luyện HSK`, `Khám phá`, `Của tôi`), thêm hồ sơ học tiếng Trung cá nhân và quản lý gói ngoại tuyến tại `/me`, nâng cấp `globalSearchEngine.ts` hỗ trợ tìm tiếng Việt không dấu (`đ -> d`), Pinyin thanh số (`ba3` -> `把`), chữ Hán và ý định tự nhiên.
   - Lưu ý trung thực: các chỉ tiêu mở rộng dài hạn quy mô lớn ở Wave 2-3 (như lên tới 600 truyện ngắn, 30 bộ truyện dài / 300 chương, 500 bài World, 200 bài What If? và 1.200 bài Shadowing) được ghi rõ phần còn lại trong [CHECKPOINT.md](./CHECKPOINT.md).

## 7. Đợt làm sạch Anti-Slop, Kiểm toán độc lập & Hoàn thiện Wave 2-3 (2026-12-07)

Chi tiết đầy đủ và bảng đối chiếu từng tệp xem tại [CHECKPOINT.md](./CHECKPOINT.md) và [docs/audit-before-after.json](./docs/audit-before-after.json):

1. **Xử lý tận gốc lỗi chất lượng Wave 1 (`6.447` vi phạm -> `0` vi phạm)**:
   - Viết mới bộ kiểm định `scripts/validate_content_quality_gate.py` bắt buộc `0` trùng lặp nguyên văn/gần trùng (`EXACT_DUP`/`NEAR_DUP`), `0` khung rập khuôn đổi từ khóa (`META_SLOP_VI`/`TEMPLATE_PREFIX`), `0` từ HSK 1-2 không biến đổi hay đệm cơ học trong `chunks-hsk1..6.json`, cân bằng vị trí đáp án MCQ (`<= 45%` cho mỗi vị trí), và nghiêm cấm video chưa kiểm định nội dung mang tốc độ/quiz suy diễn.
2. **Hoàn thiện quy mô Wave 2-3 với nội dung biên soạn độc lập & phản biện tách biệt**:
   - **Playbook**: `300` nhóm khung câu (`80` lõi ưu tiên HSK 2-3 có `slots`), `60` ngữ pháp thực dụng, `87 + 45` Nói/Viết HSK/HSKK & cụm khẩn cấp, `42` Story Bank, `60` hội thoại biến tấu, `800` ý tưởng, `600` hội thoại tình huống (`1.200` câu hỏi), `900` bài mẫu Nói/Viết/HSKK (`300+300+300`) và `1.200` bài luyện biến thể Playbook.
   - **Discovery & Think in Chinese**: `600` truyện ngắn (gồm `60` truyện đa cấp độ 3 dải HSK), `30` bộ truyện dài kỳ (`300` chương), `500` bài Thế giới quanh ta, `200` bài Nếu như...?, `60` Khám phá văn hóa, `200` tình huống 7 lớp trực tiếp, `5.000` cụm từ ngữ cảnh, `1.643` bài luyện hiểu ý, `2.400` bài Shadowing/Retell (`1.200` phát âm + `1.200` retell bám tác phẩm), `741` video YouTube sống (`170 content_verified` có thời lượng thực và quiz + `571 oembed_only` giữ nhãn trung thực), tổng cộng **7.658** câu hỏi luyện tập mới bám nội dung.
3. **Công bố giới hạn trung thực & Kết quả kiểm thử phát hành**:
   - Biên soạn và phản biện thực hiện bằng hệ thống đa tác tử AI kết hợp kiểm định tự động (chưa qua rà soát thủ công của giáo viên bản ngữ); tổng tài nguyên trực quan đạt **3.709** mục trên đĩa gồm **150** SVG ngữ cảnh độc lập (chưa đạt ngưỡng tham vọng dài hạn `2.000` SVG ngữ cảnh).
   - Toàn bộ cổng kiểm định (`validate:no-slop`, `validate:content`, `validate:annotations`, `validate:pinyin`, `validate:discovery`, `validate:quality-gate`, `validate:assets`, `typecheck`, `lint`, Vitest `30/30` tệp / `80/80` test, `npm run build` với `3.856` tệp trong `dist/`, tối đa `13.57 MB`, và Playwright `13/13` E2E) đều đạt 100%.


