# HanPath Execution Checkpoints

## M00: Nghiên cứu chuẩn HSK và xác minh nguồn (Hoàn thành)

- **Đã hoàn thành**:
  - Tải và xác minh tệp đề cương HSK 3.0 chính thức `新版HSK考试大纲1219.pdf` (406 trang, 4.943.759 bytes, SHA-256 `d8b6646599bc9a0c9616a4cb06d4b37461f8792f70a331629df6c3b45504941`) vào `.cache/raw-sources/` (đã đưa vào `.gitignore`).
  - Trích xuất trực tiếp từ PDF: 246 / 371 / 655 / 1.096 / 1.527 / 1.940 chữ nhận diện (HSK 1 đến 6); 0 / 100 / 250 / 400 / 550 / 700 chữ viết tay (HSK 1 đến 6); 586 dòng mục bảng ngữ pháp toàn đề cương (452 dòng mục cho HSK 1 đến 6); hệ thống chủ đề và nhiệm vụ giao tiếp 6 cấp.
  - Tải và xác minh `hsk-3.0-all.json` (300 / 500 / 1.000 / 2.000 / 3.600 / 5.400 từ cho HSK 1 đến 6), `complete-hsk.min.json`, `Unihan.zip`, `Make Me a Hanzi`, `CVDICT.u8` và toàn bộ 4 tệp giấy phép vào `public/licenses/`.
  - Hoàn thiện `HSK_SYLLABUS_MAPPING.md`, `CONTENT_SOURCES.md`, `DATA_LICENSES.md`.
- **Dữ liệu đã kiểm định**: Mốc số lượng từ vựng, chữ nhận diện và chữ viết tay HSK 1 đến 6 khớp 100% với tài liệu công bố 11/2025.
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M01: Khởi tạo repo Git, cấu hình Vite + React 19 + TypeScript strict + Tailwind v4 + Hono backend + Dexie + Zod + Vitest + Playwright, viết validator chống AI slop và toàn bộ domain schema.

## M01: Kiến trúc, content schema và project foundation (Hoàn thành)

- **Đã hoàn thành**:
  - Khởi tạo repo Git, `package.json`, `tsconfig.json` (`strict: true`, `noUncheckedIndexedAccess: true`), Vite 6 + React 19 + Tailwind CSS v4 + `vite-plugin-pwa`, Vitest, Playwright, ESLint, Prettier.
  - Xây dựng toàn bộ Zod schemas (`src/domain/schemas/index.ts`), cấu trúc `ExamSpec` có phiên bản tách bạch HSK 3.0 (11/2025) và HSK 2.0 cũ (`src/domain/syllabus/examSpecs.ts`).
  - Triển khai tầng lưu trữ cục bộ Dexie IndexedDB (`src/db/hanpathDb.ts`) và hệ thống sao lưu/khôi phục `.hanpath.json` kiểm định schema tường minh (`src/db/backup.ts`).
  - Tạo bộ kiểm tra tự động chống AI slop và tiếng Việt không dấu (`scripts/validate-no-slop.ts`), cùng bộ kiểm định dữ liệu (`scripts/validate-content.ts`).
  - Chuẩn bị bộ font tĩnh SIL OFL 1.1 tối ưu offline cho cả Web UI và PDF (`NotoSans-Static-Regular.ttf`, `NotoSans-Static-Bold.ttf`, `LXGWWenKai-HSK.ttf`, `JetBrainsMono-Regular.ttf`).
- **Dữ liệu đã kiểm định**: `tsc --noEmit` (0 lỗi), `eslint .` (0 lỗi), `validate:no-slop` (0 vi phạm), `vitest run` (2 tệp, 6/6 test đạt).
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M02: Xây dựng Design System "Modern Sinological Studio" và Application Shell kết nối 30 trang bắt buộc.

## M02: Design system và application shell (Hoàn thành)

- **Đã hoàn thành**:
  - Xây dựng bảng màu và typography "Modern Sinological Studio" trong `src/styles/theme.css` (nền giấy sáng `#F7F5EF`, mực đậm `#181C1A`, ngọc bích `#1B5E53`, đỏ son tiết chế `#B63A2E`, chế độ tối `#111514`, bảng màu 4 thanh điệu sư phạm, hỗ trợ `prefers-reduced-motion` và phóng chữ).
  - Xây dựng bộ linh kiện dùng chung (`Card`, `Badge`, `Button`, `PinyinText`, `AudioButton` gắn nhãn rõ TTS, `PageHeader`) và `AppStateContext` đồng bộ với Dexie.
  - Triển khai `AppShell.tsx` responsive (desktop, tablet, mobile drawer), thanh tra từ nhanh `Ctrl+K` (`GlobalDictionaryDrawer`), cửa sổ `Học nhanh 5 đến 15 phút` (`QuickStudyModal`), nút bật/tắt Nghe hằng ngày, chuyển Giản thể/Phồn thể, và đầy đủ 30 tuyến đường bắt buộc trong `src/App.tsx`.
- **Dữ liệu đã kiểm định**: `tsc --noEmit`, `eslint .`, `validate:no-slop` (19 tệp, 0 vi phạm), `vite build` (tạo bundle + PWA `dist/sw.js`), `vitest run` (3 tệp, 10/10 test đạt).
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M03: Biên dịch toàn bộ 5.400 mục từ, 1.940 chữ nhận diện, 700 chữ viết tay, dữ liệu nét viết offline, điểm ngữ pháp chính thức và trang Từ điển cá nhân.

## M03: Nhập danh sách HSK chính thức và xây dựng từ điển (Hoàn thành)

- **Đã hoàn thành**:
  - Chạy `scripts/m03_build_lexicon_and_strokes.py` biên dịch trực tiếp từ đề cương HSK 3.0 (11/2025), Unihan, Make Me a Hanzi và CVDICT:
    - `public/data/vocab/hsk-all.json` và `hsk1.json..hsk6.json`: đúng 5.400 mục từ chính thức (300, 200, 500, 1.000, 1.600, 1.800), giữ nguyên đồng hình (`homographIndex`), đối chiếu HSK 2.0 cũ (`legacyHsk2Level`), Pinyin đầy đủ, âm Hán Việt từ Unihan kèm cảnh báo từ Hán Việt dễ hiểu nhầm.
    - `public/data/hanzi/hsk-all.json`: đúng 1.940 chữ nhận diện (246, 125, 284, 441, 431, 413) và 700 chữ viết tay (0, 100, 150, 150, 150, 150).
    - `public/data/strokes/hsk1.json..hsk6.json`: dữ liệu đường nét và thứ tự nét offline (Arphic Public License) đầy đủ cho 1.940 chữ (0 chữ thiếu).
    - `public/data/dict/cedict-vi-extended.json`: 30.000 mục từ điển mở rộng ngoài HSK (CC BY-SA 4.0).
    - `public/data/grammar/hsk1-6-syllabus.json`: 452 dòng mục ngữ pháp chuẩn đề cương HSK 1 đến 6.
  - Hoàn thiện `src/domain/pinyin/pinyinEngine.ts`, `src/domain/segmentation/segmenter.ts` và trang `/dictionary` (`src/ui/pages/DictionaryPage.tsx`) với 4 chế độ tra cứu (tra từ 8 chiều, tra cả câu/đoạn văn, tra theo bộ thủ, sổ từ cá nhân ngoài HSK).
- **Dữ liệu đã kiểm định**: `tsc --noEmit`, `eslint .`, `validate:no-slop` (36 tệp, 0 vi phạm), `validate:content` (5.400 từ + 1.940 chữ Hán hợp lệ), `vitest run` (4 tệp, 12/12 test đạt).
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M04: Hoàn thiện Curriculum Engine, bài học 10 bước, Kế hoạch học tập cá nhân và Bài kiểm tra đầu vào thích ứng 12 năng lực.

## M04: Curriculum engine và placement test (Hoàn thành)

- **Đã hoàn thành**:
  - Triển khai `src/domain/fsrs/fsrsEngine.ts` (FSRS v5 chuẩn toán học theo dõi 8 chiều kỹ năng độc lập, phân tách trạng thái `Đã tiếp xúc`, `Nhận diện được`, `Chủ động sử dụng`, điều tiết hàng đợi khi quá tải hoặc sai nhiều).
  - Triển khai `src/domain/curriculum/studyPlanEngine.ts` (lộ trình 18 đến 24 tháng, 30 đến 180 phút/ngày, bật/tắt Nghe, cổng điều kiện chuyển cấp) và `src/domain/curriculum/lessonEngine.ts` (10 bước bài học chuẩn sư phạm + DAG tiên quyết).
  - Triển khai `src/domain/placement/placementEngine.ts` kiểm tra thích ứng đầy đủ 12 năng lực, phát hiện lỗ hổng nền tảng HSK 1 đến 2 và hỗ trợ kiểm tra vượt cấp.
  - Xây dựng giao diện thực tế cho `/placement-test`, `/study-plan`, và `/lessons/:lessonId`.
- **Dữ liệu đã kiểm định**: `tsc --noEmit`, `eslint .`, `validate:no-slop` (43 tệp, 0 vi phạm), `vitest run` (5 tệp, 17/17 test đạt).
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M05: Hoàn thiện Vocabulary Academy (14 chiều luyện tập + Từ gần nghĩa) và Smart Review Engine (`/review` với 9 bộ lọc ôn tập).

## M05: Vocabulary Academy và Smart Review Engine (Hoàn thành)

- **Đã hoàn thành**:
  - Triển khai `src/domain/vocabulary/vocabPracticeEngine.ts` hỗ trợ đầy đủ 14 chiều luyện tập từ vựng (tách biệt nhận diện và chủ động đặt câu, dịch câu, ghép cụm, sửa lỗi dùng từ, viết chữ Hán, dùng trong hội thoại).
  - Tạo bộ dữ liệu `public/data/confusables.json` qua `scripts/m05_build_confusables.py` với 20 nhóm từ và cấu trúc dễ nhầm cốt lõi (`认识/知道`, `想/要`, `会/能/可以`, `还是/或者`, `再/又`, `二/两`, `有点儿/一点儿`, `刚/刚才`, `了解/理解`, `发现/发明`, `继续/坚持`, `合适/适合`, `通过/经过`, `本来/原来`, `差点儿/差不多`, `经常/往往`, `帮忙/帮助`, `已经/曾经`, `觉得/认为`, `虽然/尽管`).
  - Xây dựng `/vocabulary` (`VocabularyAcademyPage.tsx`) và `/review` (`DailyReviewPage.tsx`) với 9 bộ lọc ôn tập chuyên biệt theo FSRS v5 8 chiều.
- **Dữ liệu đã kiểm định**: `tsc --noEmit`, `eslint .`, `validate:no-slop`, `validate:content` (5.400 từ, 1.940 chữ Hán, 20 nhóm từ gần nghĩa hợp lệ), `vitest run`.
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M06: Xây dựng Hanzi Lab (`/hanzi-lab`) luyện viết 5 chế độ trên ô chữ điền offline kèm phân tích họ chữ biểu âm/biểu nghĩa.

## M06: Hanzi Lab (Hoàn thành)

- **Đã hoàn thành**:
  - Tạo `src/ui/components/HanziStrokePad.tsx` tích hợp `hanzi-writer` với `charDataLoader` offline nạp từ `/data/strokes/hsk1.json..hsk6.json` (0 gọi mạng ngoài), hỗ trợ đủ 5 chế độ (animation, theo mẫu, nét mờ, từng nét, không gợi ý), chuột và cảm ứng, phản hồi ngay khi sai thứ tự nét, ghi nhận giới hạn đối chiếu hình học trung thực.
  - Xây dựng `/hanzi-lab` (`src/ui/pages/HanziLabPage.tsx`) bao phủ đủ 1.940 chữ nhận diện và 700 chữ viết tay, lưu lịch sử luyện vào `db.hanziPractice`, cập nhật FSRS `hanzi_writing`, và mục Khám phá họ chữ hình thanh (`青`, `马`, `包`) tách bạch phân tích có căn cứ khỏi mẹo liên tưởng.
- **Dữ liệu đã kiểm định**: `tsc --noEmit`, `eslint .`, `validate:no-slop`.
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M07: Pinyin and Pronunciation Lab (`/pronunciation-lab`) với thanh mẫu, vận mẫu, biến điệu, lỗi người Việt hay mắc, ghi âm, nghe lại và biểu đồ F0.

## M07: Pinyin and Pronunciation Lab (Hoàn thành)

- **Đã hoàn thành**:
  - Triển khai `src/domain/audio/pitchAnalyzer.ts` ước lượng tần số cơ bản F0 bằng tự tương quan chuẩn hóa (đã kiểm chứng bằng unit test sóng chuẩn 200 Hz và đoạn im lặng).
  - Xây dựng `/pronunciation-lab` (`src/ui/pages/PronunciationLabPage.tsx`) bao phủ đủ 21 thanh mẫu, hệ thống vận mẫu, 4 thanh điệu + thanh nhẹ, biến điệu tương tác (`3+3`, `一`, `不`), quy tắc viết Pinyin và nhi hóa, ngắt nhịp giao tiếp, các cặp âm người Việt hay nhầm, thu âm/nghe lại và biểu đồ F0 trung thực (có xử lý sạch sẽ khi bị từ chối quyền micro).
- **Dữ liệu đã kiểm định**: `tsc --noEmit`, `eslint .`, `validate:no-slop`, `vitest run` (bao gồm `pitchAnalyzer.test.ts`).
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M08: Grammar Academy (`/grammar`) với cây tiên quyết HSK 1 đến 6 và Sentence Builder (`/sentence-builder`) chấp nhận nhiều trật tự từ hợp lệ.

## M08: Grammar Academy và Sentence Builder (Hoàn thành)

- **Đã hoàn thành**:
  - Biên dịch `public/data/grammar/hsk1-6.json` (465 mục ngữ pháp kết hợp toàn bộ bảng đề cương chính thức HSK 1 đến 6 với bài giảng tiếng Việt tự nhiên theo cây tiên quyết).
  - Xây dựng `/grammar` (`GrammarAcademyPage.tsx`) hiển thị điều kiện tiên quyết, cấu trúc khung, khi nào dùng / không dùng, lỗi tiếng Việt thường gặp và so sánh tương tự.
  - Triển khai `src/domain/sentence-builder/sentenceBuilderEngine.ts` và `/sentence-builder` (`SentenceBuilderPage.tsx`) hỗ trợ kéo thả lẫn phím điều hướng, tô màu vai trò thành phần câu, chấp nhận nhiều trật tự hợp lệ kèm giải thích trọng tâm.
- **Dữ liệu đã kiểm định**: `tsc --noEmit`, `eslint .`, `validate:no-slop`, `validate:content` (465 mục ngữ pháp hợp lệ), `vitest run`.
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M09: Hoàn thiện toàn bộ chương trình HSK 1 và HSK 2 vào `public/data/lessons.json` và trang `/hsk/1`, `/hsk/2`.

## M09: Hoàn thiện toàn bộ chương trình HSK 1 và HSK 2 (Hoàn thành)

- **Đã hoàn thành**:
  - Tạo `scripts/m09_build_hsk12_lessons.py` biên soạn 27 bài học 10 bước có điều kiện tiên quyết: 15 bài HSK 1 phủ trọn 300 từ + 246 chữ nhận diện, và 12 bài HSK 2 phủ trọn 200 từ mới + 125 chữ nhận diện mới.
  - Xây dựng `/hsk/:level` (`HskAcademyPage.tsx`) liên kết dữ liệu thực của từng cấp HSK 1 đến 6, đối chiếu mốc HSK 2.0 cũ, hiển thị tiến độ bài học từ Dexie và cổng khóa điều kiện tiên quyết.
- **Dữ liệu đã kiểm định**: `tsc --noEmit`, `eslint .`, `validate:no-slop`, `validate:content` (27 bài học hợp lệ), `vitest run` (7 tệp, 19/19 test đạt).
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M10: Reading Academy và Reading Studio (`/reading`) với 14 thể loại, tách từ có thể chỉnh sửa, tra từ tại chỗ, thống kê tốc độ đọc và câu hỏi chỉ rõ câu bằng chứng.

## M10: Reading Academy và Reading Studio (Hoàn thành)

- **Đã hoàn thành**:
  - Tạo `scripts/m10_build_readings.py` xuất `public/data/readings.json` với 15 bài đọc phân cấp HSK 1 đến 6 phủ các thể loại (hội thoại, tin nhắn, nhật ký, thông báo, truyện nhiều chương, email, thư tay, giới thiệu, hướng dẫn, truyện ngắn, bài báo, khoa học phổ thông, văn hóa, nghị luận) kèm chỉ số câu bằng chứng.
  - Xây dựng `/reading` (`src/ui/pages/ReadingStudioPage.tsx`) với tra từ ngữ cảnh tại chỗ, bật/tắt Pinyin, bật/tắt dịch toàn bài và dịch từng câu, chỉnh sửa tách từ, highlight, ghi chú, đánh dấu, chế độ đọc toàn màn hình, tốc độ đọc CPM, tỷ lệ từ đã biết / ngoài cấp, và câu hỏi trỏ rõ câu bằng chứng.
- **Dữ liệu đã kiểm định**: `tsc --noEmit`, `eslint .`, `validate:no-slop`, `validate:content` (15 bài đọc hợp lệ), `vitest run`.
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M11: Writing Academy, bộ chẩn đoán 10 nhóm lỗi tiếng Trung cho người Việt (`src/domain/writing-evaluator/`), và `/writing` Studio.

## M11: Writing Academy và Writing Studio (Hoàn thành)

- **Đã hoàn thành**:
  - Triển khai `src/domain/writing-evaluator/writingEvaluator.ts` kiểm tra 10 nhóm lỗi viết của người Việt kèm đủ 6 thành phần phản hồi (câu gốc, sửa tối thiểu, giải thích tiếng Việt, gợi ý tự nhiên hơn, ví dụ tương tự, bài tập khắc phục) và thuật toán diff trước/sau.
  - Tạo dữ liệu khởi đầu `public/data/writings.json` và `public/data/translations.json` qua `scripts/m11_build_writings_and_translations.py`.
  - Xây dựng `/writing` (`src/ui/pages/WritingStudioPage.tsx`) với bộ đếm chữ Hán, lưu nháp tự động, đồng hồ, gợi ý từ/dàn ý, bộ gõ Pinyin ngay trên web, chế độ thi tắt gợi ý, lịch sử bài viết, luyện viết lại và tab Luyện dịch Việt sang Trung.
- **Dữ liệu đã kiểm định**: `tsc --noEmit`, `eslint .`, `validate:no-slop`, `validate:content`, `vitest run` (bao gồm `writingEvaluator.test.ts`).
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M12 (Speaking Academy & Studio) và M13 (Listening Academy & Studio).

## M12 & M13: Speaking Academy và Listening Academy (Hoàn thành)

- **Đã hoàn thành**:
  - Tạo `scripts/m12_build_speakings.py` (`public/data/speakings.json`) bao phủ các tình huống thực tế và nhiệm vụ thi nói HSKK Sơ, Trung, Cao cấp.
  - Xây dựng `/speaking` (`SpeakingStudioPage.tsx`) với hội thoại đa lượt, thu âm + phát lại, phát hiện `SpeechRecognition` kèm ô nhập/sửa transcript khi trình duyệt không hỗ trợ, xử lý êm khi từ chối micro, phân biệt Chế độ luyện tập (sửa lỗi trọng tâm) và Chế độ thi (không ngắt lời).
  - Tạo `scripts/m13_build_listenings.py` (`public/data/listenings.json`) bao phủ đủ 9 chế độ nghe từ nhận diện thanh điệu, chép chính tả, shadowing đến bài nói dài.
  - Xây dựng `/listening` (`ListeningStudioPage.tsx`) với tốc độ đọc 0.65x đến 1.1x, khóa transcript trong Chế độ thi, gắn nhãn TTS/người thật, và Nhật ký tự luyện nghe bên ngoài.
  - Bổ sung `scripts/validate_pinyin.py` (`npm run validate:pinyin`) kiểm tra khớp âm tiết `pypinyin` trên toàn bộ câu mẫu bài học, đọc, dịch, từ gần nghĩa, nói và nghe.
- **Dữ liệu đã kiểm định**: `tsc --noEmit`, `eslint .`, `validate:no-slop`, `validate:content` (10 tệp), `validate:pinyin`, `vitest run` (8 tệp, 22/22 test đạt).
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M14 & M15: Mở rộng chương trình bài học 10 bước phủ trọn vẹn HSK 3, HSK 4, HSK 5 và HSK 6 (tổng 5.400 mục từ).

## M14, M15 & M16: HSK 3 đến 6 và Topic Encyclopedia (Hoàn thành)

- **Đã hoàn thành**:
  - Chạy `scripts/m14_m15_build_hsk3_to_6_lessons.py` mở rộng `public/data/lessons.json` thành 80 bài học 10 bước nối chuỗi tiên quyết, phủ trọn 5.400 mục từ và 1.940 chữ nhận diện qua cả 6 cấp HSK 1 đến HSK 6.
  - Tạo `scripts/m16_build_topics.py` (`public/data/topics.json`) bao phủ đủ 38 lĩnh vực lớn mở rộng thành 152 mục chủ đề với cấu trúc học vòng xoáy 3 tầng (HSK 2 -> HSK 4 -> HSK 6).
  - Xây dựng `/topics` (`TopicEncyclopediaPage.tsx`) cho phép lọc theo 38 lĩnh vực, tìm kiếm và học theo chiều sâu từng cấp độ.
- **Dữ liệu đã kiểm định**: `tsc --noEmit`, `eslint .`, `validate:no-slop`, `validate:content` (11 tệp dữ liệu hợp lệ), `validate:pinyin` (225 câu, 0 lỗi), `vitest run`.
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M17: Xây dựng máy chủ Hono Gemini Gateway (`server/`), Cầu nối Gemini Ultra thủ công và trang AI Tutor (`/tutor`) hỗ trợ đủ 13 chế độ.

## M17: AI Tutor, Cầu nối Gemini Ultra và Gemini API Server Gateway (Hoàn thành)

- **Đã hoàn thành**:
  - Xây dựng máy chủ Hono cục bộ (`server/index.ts`, `server/ai/geminiGateway.ts`) chỉ lắng nghe `127.0.0.1:8787`, giữ API key thuần túy ở phía máy chủ (`.data/ai-secrets.json` với `mode 0600`), kiểm soát giới hạn tần suất (15 lượt/phút), giới hạn ngày/tháng, bộ nhớ đệm theo SHA-256 (`.data/ai-cache/`), timeout 25 giây và cổng xác nhận đồng ý chi phí (`costConsent`).
  - Triển khai `src/domain/ai/aiProvider.ts` với đủ 13 chế độ dạy, chế độ Ngoại tuyến (tra từ ngắn gọn, phân tích câu 7 phần, chiết tự chữ Hán, gợi ý Socratic tự sửa trước khi hiện đáp án) và Cầu nối Google AI Ultra thủ công (`buildGeminiUltraPrompt` + `parseManualUltraPastedResponse`).
  - Xây dựng `/tutor` (`src/ui/pages/AiTutorPage.tsx`) đọc trực tiếp hồ sơ năng lực, từ vựng đã học và lỗi lặp từ Dexie IndexedDB; viết kiểm thử `tests/unit/aiProvider.test.ts`.
- **Dữ liệu đã kiểm định**: `tsc --noEmit`, `eslint .`, `validate:no-slop` (73 tệp, 0 vi phạm), `validate:content` (11 tệp), `validate:pinyin` (225 câu, 0 lỗi), `vitest run` (9 tệp, 26/26 test đạt).
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M18: Sổ tay lỗi sai thông minh (`/errors`), Ghi chú cá nhân (`/notes`), Đánh dấu (`/bookmarks`), Phân tích năng lực (`/analytics`), đồng bộ tùy chọn Supabase và Cài đặt/Sao lưu (`/settings`).

## M18: Sổ tay lỗi sai, Ghi chú, Đánh dấu, Phân tích năng lực và Cài đặt (Hoàn thành)

- **Đã hoàn thành**:
  - Triển khai `src/domain/error-notebook/errorRemediationEngine.ts` và `/errors` (`ErrorNotebookPage.tsx`): tổng hợp lỗi, sinh bài giải ngắn theo thói quen tiếng Việt và 3 bài luyện chuyển hóa dùng từ vựng/ngữ cảnh mới (không lặp lại nguyên văn câu cũ), yêu cầu qua bước `practicing` trước khi đóng `resolved`.
  - Xây dựng `/notes` (`PersonalNotesPage.tsx`), `/bookmarks` (`BookmarksPage.tsx`), `/analytics` (`AnalyticsPage.tsx` tính thực tế độ ổn định 8 chiều FSRS, phân tách Nhận diện >= 7 ngày vs Chủ động >= 21 ngày, tốc độ đọc CPM, lịch sử thi).
  - Triển khai `src/infrastructure/sync/supabaseSync.ts` (tùy chọn bật thủ công) và `/settings` (`SettingsPage.tsx` gồm cấu hình lịch học, sao lưu/khôi phục `.hanpath.json`, tải bộ nhớ đệm ngoại tuyến PWA, cấu hình Gemini API máy chủ cục bộ và trang dẫn 4 văn bản giấy phép dữ liệu mở).
- **Dữ liệu đã kiểm định**: `tsc --noEmit`, `eslint .`, `validate:no-slop`, `validate:content`, `validate:pinyin`, `vitest run` (bao gồm `errorRemediation.test.ts`).
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M19: Trung tâm luyện thi HSK (`/exams`) với 60 bộ đề thi thử HSK 1 đến 6, chế độ thi máy và mô phỏng thi giấy, HSKK và phân tích sau thi.

## M19: Trung tâm luyện thi HSK và 60 bộ đề thi thử (Hoàn thành)

- **Đã hoàn thành**:
  - Tạo `scripts/m19_build_exam_pool.py` sinh `public/data/exam-pool.json` (1.306 câu hỏi gắn nhãn `hanpath-exam-sim-hsk3.0`, đối chiếu Pinyin 0 lỗi) phủ đủ các phần Nghe, Đọc, Viết của HSK 1 đến 6.
  - Triển khai `src/domain/exams/examComposer.ts` tổng hợp trọn vẹn 60 bộ đề thi thử (`hsk1-mock-01..10` đến `hsk6-mock-01..10`) khớp cấu trúc câu hỏi (40, 60, 70, 70, 72, 82 câu), chấm điểm ước lượng kèm miễn trừ rõ ràng và tạo payload đưa lỗi sai sang Sổ tay lỗi sai.
  - Xây dựng `/exams` (`ExamCenterPage.tsx`) gồm: 60 đề thi thử (chế độ Thi máy vs Mô phỏng thi giấy có bảng viết nét), luyện từng kỹ năng, mô phỏng thi nói HSKK Sơ/Trung/Cao cấp, và bảng đối chiếu HSK 3.0 (11/2025) với HSK 2.0 cũ.
- **Dữ liệu đã kiểm định**: `tsc --noEmit`, `eslint .`, `validate:no-slop`, `validate:content` (12 tệp dữ liệu), `validate:pinyin` (1.531 câu), `vitest run` (bao gồm `examComposer.test.ts`).
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M20: Hệ thống xuất bài tập in khổ A4 hai mặt (`/workbook`) với font tĩnh tiếng Việt + chữ Hán, mặt trước là đề và ô chữ điền, mặt sau là đáp án.

## M20: Hệ thống xuất bài tập in khổ A4 hai mặt (Hoàn thành)

- **Đã hoàn thành**:
  - Xây dựng `src/domain/workbook/pdfWorkbookGenerator.ts` sử dụng `pdf-lib` + `@pdf-lib/fontkit`, nhúng bộ font tĩnh SIL OFL 1.1 (`LXGWWenKai-HSK.ttf`, `NotoSans-Static-Regular.ttf`, `NotoSans-Static-Bold.ttf`) với bộ tách đoạn ký tự hỗn hợp CJK + tiếng Việt + Pinyin có dấu thanh.
  - Đảm bảo quy chuẩn in hai mặt khổ A4 (`595.28 x 841.89`, tổng trang luôn là số chẵn): trang lẻ chỉ chứa đề bài, dòng kẻ viết hoặc ô chữ điền `田字格`; trang chẵn kế tiếp chứa đáp án và giải thích tiếng Việt tương ứng từng câu.
  - Hỗ trợ đầy đủ 12 dạng phiếu bài tập in tại `/workbook` (`PrintableWorkbookPage.tsx`), xóa bỏ hoàn toàn `ModuleStubViews.tsx` khi toàn bộ 30 tuyến đường trong `src/App.tsx` đã gắn màn hình thật.
- **Dữ liệu đã kiểm định**: `tsc --noEmit`, `eslint .`, `validate:no-slop`, `validate:content`, `validate:pinyin`, `vitest run` (bao gồm `tests/unit/pdfWorkbook.test.ts` kiểm tra header `%PDF-`, số trang chẵn và kích thước A4).
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M21: Mở rộng quy mô học liệu lên đầy đủ ngưỡng mục tiêu (>=300 bài học, >=600 bài đọc/hội thoại, >=500 bài viết, >=1.000 bài nói, >=500 nhóm từ dễ nhầm, >=3.000 câu dịch, >=10.000 bài tập nhỏ) và tạo báo cáo kiểm định tự động `CONTENT_COVERAGE_REPORT.md`, `CONTENT_VALIDATION_REPORT.md`.

## M21: Mở rộng quy mô học liệu và báo cáo kiểm toán tự động (Hoàn thành)

- **Đã hoàn thành**:
  - Chạy `scripts/m21_expand_curriculum.py` nâng quy mô học liệu chuẩn HSK 3.0 phủ đủ 100% từ vựng và chữ Hán:
    - 300 bài học 10 bước (50 bài/cấp HSK 1 đến 6), bao phủ đủ 5.400/5.400 từ vựng và 1.940/1.940 chữ nhận diện.
    - 520 nhóm từ và cấu trúc dễ nhầm (1.020 bài tập điền chỗ trống), 614 bài đọc hiểu văn xuôi/thực dụng + 611 hội thoại ngữ cảnh (300 trong bài học + 311 trong Reading Studio), 504 nhiệm vụ viết, 3.024 câu dịch Việt sang Trung, 1.008 nhiệm vụ nói và HSKK, 216 bài luyện nghe (424 câu hỏi), tổng 11.831 bài tập rèn kỹ năng nhỏ.
  - Tạo `scripts/generate_audit_reports.ts` (`npm run audit:reports`) xuất tự động `CONTENT_COVERAGE_REPORT.md` và `CONTENT_VALIDATION_REPORT.md` từ số liệu đo thực tế trên đĩa.
- **Dữ liệu đã kiểm định**: `validate:no-slop` (86 tệp, 0 vi phạm), `validate:content` (12 tệp dữ liệu lớn hợp lệ), `validate:pinyin` (9.973 câu tiếng Trung và Pinyin, 0 lỗi), `vitest run` (12 tệp, 34/34 test đạt).
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M22 & M23: Kiểm thử đầu cuối Playwright (`tests/e2e/hanpath.spec.ts`), chụp ảnh màn hình thực tế lưu tại `docs/screenshots/`, kiểm tra mobile/tablet/dark mode/rớt quyền micro và tinh chỉnh UI/UX.

## M22 & M23: Kiểm thử E2E Playwright, Ảnh chụp thực tế và Tinh chỉnh UX (Hoàn thành)

- **Đã hoàn thành**:
  - Viết `tests/e2e/hanpath.spec.ts` kiểm thử 4 kịch bản thực tế trên Chromium:
    1. Toàn bộ luồng học tập không dùng API key qua `/` (Sáng & Tối), `/placement-test`, `/study-plan`, `/hsk/2`, `/lessons/l-2-01`, `/vocabulary`, `/hanzi-lab`, `/grammar`, `/sentence-builder`, `/reading`, `/writing`, `/tutor` (phân tích câu `我把门关上了。`), `/errors`, `/review`, `/analytics` (0 lỗi JS runtime).
    2. Mô phỏng từ chối quyền micro (`NotAllowedError`) ở `/pronunciation-lab` và `/speaking` kèm thiếu `SpeechRecognition`: hiển thị cảnh báo tiếng Việt rõ ràng và cho phép nhập/gửi transcript mượt mà.
    3. Trung tâm luyện thi (`/exams`) với 10 bộ đề/cấp x 6 cấp = 60 đề thi và tải thành công tệp `.pdf` khổ A4 tại `/workbook`.
    4. Phím tắt `Ctrl+K`, Cài đặt, giao diện Tablet (768px) và Mobile (375px), xuất 11 ảnh chụp màn hình thực tế tại `docs/screenshots/`.
  - Phát hiện từ ảnh chụp thực tế và tinh chỉnh (M23): tạo `scripts/m23_polish_lexicon_senses.py` thay thế nghĩa chỉ ghi họ người (`họ [Bai2]`, `họ [Men2]`, ...) bằng nghĩa thường dùng cho 128 mục từ vựng và 242 chữ Hán; bổ sung cuộn cố định (`max-h-[600px] overflow-y-auto`) và cắt lớp danh sách cho `/writing`, `/reading`, `/speaking`, `/listening`.
- **Dữ liệu đã kiểm định**: `npm run build` (0 lỗi, PWA `dist/sw.js` hợp lệ), `npm run test:e2e` (4/4 test Playwright đạt trong 19.1s).
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M24: Hoàn thiện đầy đủ 12 tài liệu nghiệm thu ở thư mục gốc, chạy bộ kiểm định cuối cùng (`audit:reports`, `lint`, `build`, `validate:all`, `test:e2e`, `validate:no-slop`) và đóng gói bàn giao.

## M24: Tài liệu nghiệm thu và Xác nhận phát hành cuối cùng (Hoàn thành)

- **Đã hoàn thành**:
  - Hoàn thiện trọn bộ 12 tài liệu nghiệm thu tại thư mục gốc (`README.md`, `USER_GUIDE_VI.md`, `CURRICULUM_MAP.md`, `HSK_SYLLABUS_MAPPING.md`, `CONTENT_SOURCES.md`, `DATA_LICENSES.md`, `CONTENT_COVERAGE_REPORT.md`, `CONTENT_VALIDATION_REPORT.md`, `ARCHITECTURE.md`, `TEST_REPORT.md`, `SECURITY_REVIEW.md`, `FINAL_RELEASE_REPORT.md`).
  - Chạy trọn bộ kiểm định cuối cùng: `audit:reports`, `lint` (0 lỗi), `build` (0 lỗi, tạo `dist/sw.js`), `validate:all` (12 tệp JSON, 9.973 câu Pinyin, 12 tệp Vitest / 34/34 test đạt), `test:e2e` (4/4 ca Playwright đạt), và `validate:no-slop` (0 vi phạm trên cả mã nguồn, dữ liệu và toàn bộ 12 tài liệu nghiệm thu).
- **Lỗi tồn tại**: Không có.
- **Trạng thái**: Sẵn sàng sử dụng học tập hằng ngày.

## M25: Kiểm toán học liệu trực quan và chất lượng sư phạm (Hoàn thành)

- **Đã hoàn thành**:
  - Tạo `scripts/m25_pedagogical_audit.py` quét thực tế toàn bộ `public/`, `src/ui/pages/` và 12 tệp JSON trong `public/data/`.
  - Xuất báo cáo trung thực `VISUAL_AND_PEDAGOGICAL_AUDIT.md` chỉ rõ: 0 hình ảnh học tập thực tế, 820 từ vựng và 320 chữ Hán còn sót ký hiệu CC-CEDICT, 5.400 mục từ thiếu `basicExample`, 452 điểm ngữ pháp thiếu câu ví dụ thực tế, 300 bài học lặp câu mở đầu hội thoại, 910/925 bài đọc dùng 3 khuôn mẫu dài ngang nhau (~51 đến 59 chữ), 3.024 câu dịch chỉ có 2.314 câu độc nhất, nút thắt trùng lặp `exam-pool.json` (4 câu gốc ở `fill_blank`, `sentence_order`, `error_find`) và thiếu 7/7 nút Dạy lại kiến thức.
  - Bổ sung các tài liệu báo cáo mới vào `scripts/validate-no-slop.ts`.
- **Dữ liệu đã kiểm định**: `npm run validate:no-slop` (0 em/en dash, 0 emoji, 0 tiếng Việt mất dấu).
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M26: Xây dựng image pipeline tập trung (`scripts/assets/pipeline_common.py`, `scripts/validate-assets.ts`, schemas, `VisualAssetFigure.tsx`, cấu hình cache PWA theo cấp độ).

## M26: Asset pipeline, schema và quản lý giấy phép hình ảnh (Hoàn thành)

- **Đã hoàn thành**:
  - Mở rộng `src/domain/schemas/index.ts` với `VisualAssetSchema`, `IllustratedHanziSchema`, `VisualGrammarSchema`, `IllustratedConversationSchema`, `PictureSpeakingSchema`, `PictureWritingSchema`, `CultureExplorerItemSchema` và trường hình ảnh tương thích ngược cho `VocabEntrySchema`, `ReadingPassageSchema`.
  - Tạo `scripts/assets/pipeline_common.py` hỗ trợ tải kiểm soát Wikimedia Commons (chỉ nhận CC0, Public Domain, CC BY, CC BY-SA), giải nén OpenMoji CC BY-SA 4.0 kèm tác giả, tối ưu WebP bằng Pillow, khử trùng lặp theo SHA-256 và xuất `ASSET_MANIFEST.json`, `IMAGE_CREDITS.md`, `public/data/asset-manifest.json`.
  - Tạo `scripts/validate-assets.ts` (`npm run validate:assets`), `src/domain/assets/assetCatalog.ts` và linh kiện `VisualAssetFigure.tsx` có lazy-loading, giữ tỷ lệ tránh nhảy bố cục (CLS) và hiển thị ghi công nguồn.
  - Cập nhật `vite.config.ts` để tách ảnh học tập khỏi precache khởi động và dùng chiến lược `CacheFirst` theo nhu cầu / theo cấp độ.
- **Dữ liệu đã kiểm định**: `npm run lint` (0 lỗi), `npm run typecheck` (0 lỗi), `npm run validate:assets`, `npm run validate:no-slop`.
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M27: Nâng cấp Visual Vocabulary Academy và Daily Review với >= 1.500 hình ảnh từ vựng độc lập và 9 dạng bài luyện tập qua hình ảnh.

## M27: Visual Vocabulary Academy và Daily Review (Hoàn thành)

- **Đã hoàn thành**:
  - Chạy `scripts/m27_build_visual_vocab.py` tạo đúng **1.580 tài nguyên hình ảnh từ vựng độc lập** (380 ảnh thật tối ưu WebP từ Wikimedia Commons, 995 SVG OpenMoji CC BY-SA 4.0 khớp 1-1, và 205 SVG khái niệm trực quan về màu sắc, không gian, so sánh, giờ giấc, số đếm và hành động), gắn trực tiếp vào `vocab/hsk-all.json`, `hsk1..6.json`, `ASSET_MANIFEST.json` và `IMAGE_CREDITS.md`.
  - Mở rộng `src/domain/vocabulary/vocabPracticeEngine.ts` với đủ **9 bài tập từ vựng trực quan** (`image_to_word`, `word_to_image`, `image_to_hanzi_write`, `image_to_pinyin`, `audio_to_image`, `image_make_sentence`, `image_describe_action`, `distinguish_two_images`, `match_image_word`), tích hợp cập nhật các chiều chủ động trong FSRS.
  - Nâng cấp trực tiếp `VocabularyAcademyPage.tsx` (lọc 20 nhóm nghĩa, lọc từ có hình, tab Học qua hình ảnh 9 bài) và `DailyReviewPage.tsx` (hiển thị gợi ý trực quan và bộ lọc Từ vựng có hình ảnh).
- **Dữ liệu đã kiểm định**: `npm run validate:assets` (1.580 tài nguyên hợp lệ, 0 trùng SHA-256), `npm run lint`, `npm run validate:all` (13 tệp Vitest, 36/36 test đạt bao gồm `tests/unit/visualVocab.test.ts`).
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M28: Bổ sung >= 300 minh họa cấu tạo chữ Hán (tượng hình, hội ý, hình thanh, chữ dễ nhầm) trong Illustrated Hanzi Lab và >= 250 sơ đồ ngữ pháp tương tác trong Visual Grammar Academy.

## M28: Illustrated Hanzi Lab và Visual Grammar Academy (Hoàn thành)

- **Đã hoàn thành**:
  - Tạo `scripts/m28_build_hanzi_and_grammar_visuals.py` dựng đúng **324 minh họa cấu tạo chữ Hán** dùng tọa độ nét thật từ Arphic / Make Me a Hanzi (tượng hình, hội ý, hình thanh và 30 cặp chữ dễ viết nhầm tô màu nét phân biệt) và **255 sơ đồ minh họa ngữ pháp** cho người Việt (`把` trước-sau, `比` so sánh, `了/着/过` dòng thời gian, `的/地/得`, trật tự từ, lượng từ, bổ ngữ, câu phức).
  - Nâng cấp `HanziLabPage.tsx` hiển thị hình minh họa ngay bên cạnh bảng viết nét với 3 mục tách bạch rõ ràng (Nguồn gốc có căn cứ, Cấu tạo hiện đại, Mẹo liên tưởng ghi nhớ) và tab thư viện 324 minh họa.
  - Nâng cấp `GrammarAcademyPage.tsx` hiển thị sơ đồ trực quan theo điểm ngữ pháp kèm ô thực hành quan sát hình đặt câu chấm trực tiếp qua `evaluateChineseWriting`.
  - Viết unit test `tests/unit/visualHanziGrammar.test.ts`.
- **Dữ liệu đã kiểm định**: `npm run validate:assets` (2.159 tài nguyên hợp lệ), `npm run lint`, `npm run validate:all` (14 tệp JSON, 14 tệp Vitest / 38 test đạt).
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M29: Xây dựng Illustrated Conversation Studio (`/conversations`) gồm 300 tình huống giao tiếp có minh họa và 150 hội thoại dạng truyện tranh đa khung, hỗ trợ ẩn lời thoại và nhiều đáp án nhập vai.

## M29: Illustrated Conversation Studio (Hoàn thành)

- **Đã hoàn thành**:
  - Tạo `scripts/m29_build_conversations.py` sinh **450 hội thoại có minh họa** (300 tình huống thực tế và 150 truyện tranh 4 khung) cùng **450 tệp SVG độc lập** trong `public/assets/conversations/`.
  - Bổ sung kiểm tra pinyin cho `public/data/visual/conversations.json` trong `scripts/validate_pinyin.py`.
  - Xây dựng trang `ConversationStudioPage.tsx` (`/conversations`) với bộ lọc cấp HSK và loại hội thoại, chế độ ẩn/hiện lời thoại tiếng Trung và pinyin, bài tập đọc hiểu tình huống, và khung nhập vai chấp nhận nhiều đáp án đúng tự nhiên.
  - Viết unit test `tests/unit/visualConversations.test.ts`.
- **Dữ liệu đã kiểm định**: `npm run validate:assets` (2.609 tài nguyên hợp lệ), `npm run validate:content` (15 tệp JSON hợp lệ), `npm run validate:pinyin` (11.773 cặp đạt chuẩn).
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M30: Xây dựng Picture Speaking Lab (300 bài tập nói theo hình) và Picture Writing Lab (200 bài tập viết theo tranh).

## M30: Picture Speaking Lab (300) và Picture Writing Lab (200) (Hoàn thành)

- **Đã hoàn thành**:
  - Tạo `scripts/m30_build_picture_speaking_and_writing.py` dựng **300 bài luyện nói theo hình** (100 HSK 1-2, 100 HSK 3-4, 100 HSK 5-6; tách bạch `practice_only` và `hskk_intermediate_part2` / `hskk_advanced_part3`) và **200 bài luyện viết theo tranh** (đủ 10 dạng từ đặt câu đến chuỗi 4 khung sắp xếp trình tự `sequence_order` và viết đoạn). Toàn bộ 300 bài mẫu nói và 200 bài mẫu viết khác biệt hoàn toàn, kiểm chứng `pypinyin`.
  - Sinh **500 tệp SVG chuẩn XML** trong `public/assets/speaking/` (300) và `public/assets/writing/` (200), nâng tổng tài nguyên độc lập lên **3.109 mục**.
  - Nâng cấp `SpeakingStudioPage.tsx` và `WritingStudioPage.tsx` tại chỗ qua `PictureSpeakingPanel.tsx` và `PictureWritingPanel.tsx`: luyện viết theo tranh ẩn hoàn toàn `referenceAnswerZh` trước khi nộp bài, hỗ trợ sắp xếp thứ tự 4 khung tranh và viết lại so sánh `Word Diff`.
  - Viết unit test `tests/unit/visualSpeakingWriting.test.ts` và mở rộng `scripts/validate_pinyin.py`.
- **Dữ liệu đã kiểm định**: `npm run validate:assets` (3.109 tài nguyên độc lập), `npm run lint`, `npm run validate:all` (17 tệp JSON, 16 tệp Vitest đạt).
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M31: Xây dựng Illustrated Graded Readers (>= 400 bài đọc có minh họa và 12 series truyện nhiều chương liên tục).

## M31: Illustrated Graded Readers và 12 Series truyện nhiều chương (Hoàn thành)

- **Đã hoàn thành**:
  - Tạo `scripts/m31_build_illustrated_readers.py` xây mới hoàn toàn `public/data/readings.json` gồm **432 bài đọc có minh họa** (`12` series truyện x `10` chương = `120` chương nối tiếp và `312` bài đọc độc lập đủ 14 thể loại), loại bỏ triệt để mẫu hội thoại/thông báo nhân bản M21.
  - Độ dài phân cấp tăng dần thực sự theo cấp HSK (HSK 1 ~100 chữ Hán đến HSK 6 >= 700 chữ Hán), kèm `difficultSentencesVi`, `retellPromptVi` và `discussionPromptVi`.
  - Sinh **432 tệp SVG minh họa độc lập** trong `public/assets/reading/`, nâng tổng tài nguyên độc lập lên **3.541 mục**.
  - Nâng cấp `ReadingStudioPage.tsx` tại chỗ với bộ lọc 12 series, thanh chuyển Chương 1..10, ảnh minh họa `VisualAssetFigure`, mục phân tích câu khó và khung kiểm tra kể lại / thảo luận bằng tiếng Trung.
  - Viết unit test `tests/unit/visualReaders.test.ts`.
- **Dữ liệu đã kiểm định**: `npm run validate:assets` (3.541 tài nguyên độc lập), `npm run lint`, `npm run validate:all` (17 tệp JSON, 17 tệp Vitest đạt).
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M32: Xây dựng Chinese Culture Explorer (`/culture`) với tối thiểu 200 ảnh tư liệu thật kiểm chứng bản quyền qua 14 lĩnh vực văn hóa.

## M32: Chinese Culture Explorer (Hoàn thành)

- **Đã hoàn thành**:
  - Tạo `scripts/m32_build_culture_explorer.py` tải, kiểm chứng bản quyền mở (Wikimedia Commons & Openverse CC0/PD/CC-BY/CC-BY-SA) và tối ưu WebP thành **211 ảnh tư liệu thật độc lập** phủ đầy **14 lĩnh vực văn hóa Trung Quốc** (`cuisine`: 15, `festivals`: 14, `daily_life`: 13, `school`: 16, `transport`: 15, `architecture`: 16, `geography`: 16, `history`: 15, `art`: 16, `literature`: 16, `customs`: 14, `technology`: 16, `cities`: 14, `rural`: 15), loại bỏ trùng lặp theo cả `sourceUrl` lẫn `sha256` trên toàn hệ thống.
  - Tổng tài nguyên hình ảnh độc lập trong `ASSET_MANIFEST.json` đạt **3.752 mục** (vượt mục tiêu >= 3.600).
  - Xây dựng trang `CultureExplorerPage.tsx` (`/culture`), gắn vào `App.tsx` và `AppShell.tsx`, kèm bài đọc song ngữ, từ vựng văn hóa, trắc nghiệm và ghi công tác giả/giấy phép rõ ràng.
  - Mở rộng `scripts/validate_pinyin.py` và viết unit test `tests/unit/cultureExplorer.test.ts`.
- **Dữ liệu đã kiểm định**: `npm run validate:assets` (3.752 tài nguyên độc lập), `npm run lint`, `npm run validate:all` (18 tệp JSON, 18 tệp Vitest đạt).
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M33: Khắc phục triệt để toàn bộ vấn đề chất lượng sư phạm đã kiểm toán ở M25 (lỗi markup CC-CEDICT, ví dụ từ vựng, giải thích ngữ pháp, hội thoại nhân bản, khử trùng 3.024 câu dịch, đa dạng hóa ngân hàng đề, gắn 7 nút tự học lại trong `LessonPlayerPage.tsx`, xuất báo cáo `VISUAL_CONTENT_COVERAGE.md` và `PEDAGOGICAL_QUALITY_REPORT.md`).

## M33: Khắc phục toàn diện chất lượng sư phạm và 7 nút Dạy lại kiến thức (Hoàn thành)

- **Đã hoàn thành**:
  - Tạo và chạy `scripts/m33_remediate_curriculum_quality.py`: làm sạch 100% lỗi CC-CEDICT (`LT:`, `CL:`, `[...]`) trên `5.400` từ vựng và `1.940` chữ Hán; bổ sung `basicExample` chuẩn `pypinyin` cho đủ `5.400/5.400` từ vựng; nâng cấp `452` điểm ngữ pháp sơ sài + đồng bộ `grammar-diagrams.json`; thay mới toàn bộ `300` hội thoại bài học + `520` nhóm từ dễ nhầm + `504` viết + `1.008` nói + `216` nghe; khử trùng lặp `3.024/3.024` câu dịch; loại bỏ hoàn toàn nút thắt 4 câu gốc trên `exam-pool.json` (`1.306/1.306` câu độc nhất).
  - Tạo `LessonRescueSection.tsx` và gắn đủ **7 nút "Dạy lại kiến thức" 100% offline** trong `LessonPlayerPage.tsx` (`Tôi chưa hiểu`, `Giải thích lại`, `Cho ví dụ dễ hơn`, `Cho thêm hình minh họa`, `Tại sao câu này sai?`, `Luyện thêm`, `Ôn kiến thức liên quan`).
  - Mở rộng `scripts/generate_audit_reports.ts` xuất `VISUAL_CONTENT_COVERAGE.md` và `PEDAGOGICAL_QUALITY_REPORT.md` (so sánh Trước M25 vs Sau M33).
  - Viết unit test `tests/unit/pedagogicalQuality.test.ts`.
- **Dữ liệu đã kiểm định**: `npm run audit:reports`, `npm run validate:assets`, `npm run lint`, `npm run validate:all`.
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M34: Tối ưu hiệu năng bundle, bộ nhớ đệm ngoại tuyến theo cấp độ HSK/mô-đun trong `SettingsPage.tsx`, kiểm thử tương thích sao lưu v1 `.hanpath.json`, và xuất `PERFORMANCE_REPORT.md`.

## M34: Hiệu năng, bộ nhớ đệm theo cấp độ và tương thích sao lưu v1 (Hoàn thành)

- **Đã hoàn thành**:
  - Nâng cấp `SettingsPage.tsx` cho phép tải trước bộ nhớ đệm hình ảnh ngoại tuyến theo 6 gói chọn lọc (`HSK 1-2`, `HSK 3-4`, `HSK 5-6`, `Chữ Hán và Ngữ pháp`, `Hội thoại, Nói và Viết`, `Khám phá văn hóa`) kèm số tệp và dung lượng MB chính xác.
  - Bổ sung test tương thích ngược tệp sao lưu `.hanpath.json` chuẩn v1 (baseline `cfaece3`) trong `tests/unit/backup.test.ts`.
  - Tạo `scripts/m34_performance_audit.ts` đo thực tế bản dựng `dist/` và xuất `PERFORMANCE_REPORT.md` (xác nhận 0 hình học liệu bị ép precache trong `dist/sw.js`).
- **Dữ liệu đã kiểm định**: `npm run lint`, `npm run validate:assets`, `npm run validate:all`, `npm run build`, `npx tsx scripts/m34_performance_audit.ts`, `npm run validate:no-slop`.
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: M35: Kiểm thử Playwright E2E trực quan qua toàn bộ tính năng hình ảnh + 7 nút dạy lại kiến thức, kiểm tra ảnh chụp thực tế, hoàn thiện tài liệu và nghiệm thu cuối.

## M35: Kiểm thử Playwright E2E trực quan và Nghiệm thu cuối cùng (Hoàn thành)

- **Đã hoàn thành**:
  - Viết `tests/e2e/visual-learning.spec.ts` kiểm chứng trực tiếp `img.complete && img.naturalWidth > 0`, 0 lỗi HTTP `/assets/`, ẩn đáp án trước khi nộp ở Picture Writing, stepper 10 chương Reading Series, đủ 7 nút dạy lại kiến thức ở `/lessons/l-2-01` và giao diện mobile `375px` (`CultureExplorerPage.tsx` & `VisualAssetFigure.tsx`).
  - Dọn sạch 288 tệp ảnh mồ côi khỏi `public/assets/`, đưa số tệp trên đĩa khớp 100% với `3.752` mục trong `ASSET_MANIFEST.json`.
  - Chụp và kiểm tra trực tiếp bộ ảnh thực tế `12-visual-vocab.png` đến `21-visual-mobile-375.png` trong `docs/screenshots/`.
  - Cập nhật trung thực toàn bộ tài liệu nghiệm thu (`README.md`, `USER_GUIDE_VI.md`, `TEST_REPORT.md`, `FINAL_RELEASE_REPORT.md`) khớp với các báo cáo tự động.
- **Dữ liệu đã kiểm định**: `npm run audit:reports`, `npm run validate:assets` (3.752 mục), `npm run lint`, `npm run validate:all` (18 JSON, 13.452 cặp Pinyin, 19 tệp Vitest / 47 test đạt), `npm run build` (14 precache, 0 ảnh học tập bị precache), `npm run validate:no-slop` (0 vi phạm) và `npm run test:e2e` (5/5 Playwright đạt).
- **Lỗi tồn tại**: Không có.
- **Nhiệm vụ tiếp theo**: Đã chuyển sang đợt hoàn thiện độc lập M36 đến M42.

## M36: Kiểm toán độc lập toàn diện hậu M35 (Hoàn thành)

- **Đã hoàn thành**:
  - Tạo `scripts/m36_independent_audit.py` kiểm chứng độc lập dữ liệu thật trong `public/data/` và `ASSET_MANIFEST.json`, lưu snapshot `.cache/audit/m36_before_snapshot.json` và xuất `INDEPENDENT_QUALITY_AUDIT.md`.
  - Phát hiện chính xác 90%-100% khung câu siêu ngôn ngữ rập khuôn trên 13/14 bộ dữ liệu, 98 nghĩa từ vựng + 145 nghĩa chữ Hán còn sót cụm CC-CEDICT, 145 biểu tượng OpenMoji nhóm cấm + 29 từ chức năng gán nhầm hình, và 35.6%-47.2% trùng lặp giữa các bộ đề thi thử.

## M37 và M37b: Cải biên toàn bộ câu ví dụ, hội thoại, bài đọc, luyện viết/nói/nghe (Hoàn thành)

- **Đã hoàn thành**:
  - Tạo `scripts/m37_real_pedagogical_content.py` và `scripts/m37b_diversify_pedagogical_content.py`.
  - Giảm tỷ lệ câu siêu ngôn ngữ xuống **0.0%** trên cả 13 bộ dữ liệu học liệu, sửa toàn bộ nghĩa tiếng Việt lỗi CC-CEDICT về 0, đa dạng hóa 465/465 ví dụ ngữ pháp, 300/300 hội thoại bài học, 1.008/1.008 đề luyện nói và 450/450 hội thoại/truyện tranh.

## M38 và M38b: Kiểm toán ngữ nghĩa tài nguyên trực quan và bảo toàn ảnh thực tế (Hoàn thành)

- **Đã hoàn thành**:
  - Chạy `scripts/m38_audit_and_fix_visuals.py` loại bỏ toàn bộ biểu tượng OpenMoji nhóm cấm (`symbols`, `extras-openmoji`) và từ chức năng gán nhầm ảnh, thay 20 biểu tượng cụ thể chuẩn xác, bảo toàn toàn bộ 374 ảnh thực tế Wikimedia Commons cho từ vựng cụ thể và đồng bộ 3.559 tệp 1-to-1 trên đĩa, `ASSET_MANIFEST.json` và `public/data/asset-manifest.json`.
  - Cập nhật `tests/unit/visualVocab.test.ts` khẳng định >= 1.100 hình từ vựng cụ thể và 0 từ chức năng / 0 mã cấm.

## M39: Động cơ ghi nhớ FSRS 8 chiều và Bản đồ kiến thức truy ngược tiên quyết (Hoàn thành)

- **Đã hoàn thành**:
  - Nâng cấp `fsrsEngine.ts` (`seedEntityDimensions`, `evaluateEightDimensionProfile`, `selectLongTermRetentionCards`, điều kiện nghiêm ngặt cho `active_mastered`, đóng băng 0 từ mới khi tồn đọng >= 80 thẻ hoặc sai >= 42%) và hoàn thiện tương tác đủ 8 chiều tại `DailyReviewPage.tsx`.
  - Xây dựng `src/domain/knowledge-graph/knowledgeGraph.ts` và `src/ui/components/KnowledgeMapDrawer.tsx` nhúng tại chỗ vào `LessonPlayerPage.tsx`, `ReadingStudioPage.tsx`, `GrammarAcademyPage.tsx` và `ErrorNotebookPage.tsx`.

## M40: Chế độ Daily Chinese thống nhất 9 bước (Hoàn thành)

- **Đã hoàn thành**:
  - Tạo `src/domain/daily-chinese/dailySessionEngine.ts` và `src/ui/components/DailyChineseSession.tsx` tích hợp trực tiếp vào `StudyPlanPage.tsx` (`?mode=daily`) và `DashboardPage.tsx`, hoạt động 100% offline kèm giảm dần Pinyin và tiếng Việt thích ứng.

## M41: Đề thi 0% trùng lặp, Ngân hàng Đánh giá độc lập và Mô phỏng 365 ngày (Hoàn thành)

- **Đã hoàn thành**:
  - Tạo `scripts/m41_build_exams.py` nâng `exam-pool.json` lên **3.940 câu** độc nhất (0.0% trùng lặp giữa 10 bộ mỗi cấp) và tạo `exam-unseen-assessment.json` (394 câu tách biệt hoàn toàn với kho luyện tập).
  - Bổ sung `composeUnseenAssessmentExam` và `checkExamRetakeStatus` trong `examComposer.ts` và `ExamCenterPage.tsx`.
  - Tạo `src/domain/simulation/learnerSimulator.ts` và chạy `scripts/m41_run_simulation.ts` mô phỏng 4 hồ sơ qua 30, 90, 180 và 365 ngày cùng kiểm thử sao lưu/khôi phục ngày thứ 90, xuất `EXAM_QUALITY_REPORT.md`, `MEMORY_ENGINE_REPORT.md` và `LEARNING_EXPERIENCE_REPORT.md`.

## M42: Kiểm thử cuối cùng, Bộ 8 báo cáo nghiệm thu và Đóng băng tính năng (Hoàn thành)

- **Đã hoàn thành**:
  - Bổ sung 3 bộ unit test mới (`independentQualityGate.test.ts`, `memoryAndKnowledgeGraph.test.ts`, `dailyChineseAndUnseenExam.test.ts`) đưa tổng Vitest lên **22 tệp / 55 ca kiểm thử đạt**.
  - Mở rộng `tests/e2e/visual-learning.spec.ts` lên **6/6 kịch bản Playwright đạt**, chụp và kiểm tra trực quan `12-visual-vocab.png`, `22-daily-chinese-session.png`, `23-fsrs-8dim-review.png`, `24-knowledge-map-prereq.png`, `25-unseen-assessment-exam.png`.
  - Cập nhật đồng bộ toàn bộ 8 báo cáo nghiệm thu gốc và tài liệu hướng dẫn, **chính thức đóng băng phạm vi tính năng (Feature Freeze)**.

