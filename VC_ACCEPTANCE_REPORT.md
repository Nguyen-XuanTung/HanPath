# HanPath: Báo cáo nghiệm thu tái cấu trúc toàn diện từ vựng, chữ Hán & chương trình HSK 1-6 (VC01-VC20)

## 1. Tổng quan dự án và Tiêu chuẩn giám định

Tài liệu này tổng hợp kết quả tái cấu trúc toàn diện hệ thống từ vựng, chữ Hán, họ chữ, họ từ và giáo trình 6 cấp HSK 1-6 cho dự án **HanPath** theo chuẩn **HSK 3.0 (ban hành 11/2025, hiệu lực 07/2026)** (`syllabusStandard: "hsk-3.0-2025-11"`), không xây dựng hệ thống V2 song song mà nâng cấp trực tiếp Vocabulary Academy, Hanzi Lab, Lesson Player, Dexie v4, Grammar Academy, Search và Cẩm nang A4 PDF hiện có.

### Minh bạch phương pháp kiểm định & giới hạn kỹ thuật
- **Trạng thái kiểm định dữ liệu (`verificationStatus`)**: Toàn bộ dữ liệu sử dụng nhãn trung thực `"source_verified"` (đối chiếu 100% danh mục từ vựng, chữ Hán và thành phần gốc với đề cương HSK 3.0, Unihan/MakeMeAHanzi, CEDICT) hoặc `"automated_checked"` (kiểm định bằng Python/Zod/Quality Gate và kiểm toán độc lập AI); **không** sử dụng nhãn giả `"human_reviewed"`.
- **Âm thanh (Audio / TTS)**: Toàn bộ nút nghe trong từ vựng, chữ Hán và bài nghe bài học dùng công nghệ giọng tổng hợp trình duyệt Web Speech (`audioType: "tts"`), không gắn nhãn phòng thu tự nhiên.
- **Kiểm thử giao diện Responsive**: Được kiểm chứng trên trình duyệt Chromium giả lập kích thước màn hình desktop (`1280px`) và thiết bị di động (`320px`, `375px`, `390px`, `430px`) cả giao diện sáng và tối (`data-theme="dark"`), không phải đo đạc trên phần cứng iPhone/Android vật lý.
- **Thống kê câu ví dụ độc lập**: Báo cáo tách bạch rõ `vocabExampleLinks` và `uniqueVocabExampleSentences` (`16.200` / `16.200`, tỷ lệ trùng lặp `0%`).

---

## 2. Bảng chỉ số toàn diện theo từng cấp HSK 1-6

Nguồn số liệu: `public/data/curriculum/coverage-manifest.json`, `public/data/hanzi/hsk-all.json`, `public/data/hanzi/component-families.json`, `public/data/vocab/word-families.json`.

| Chỉ số | HSK 1 | HSK 2 | HSK 3 | HSK 4 | HSK 5 | HSK 6 | Tổng cộng HSK 1-6 |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Từ vựng mới (CTI 11/2025) | 300 | 200 | 500 | 1.000 | 1.600 | 1.800 | **5.400** |
| Từ vựng tích lũy | 300 | 500 | 1.000 | 2.000 | 3.600 | 5.400 | **5.400** |
| Chữ Hán nhận diện mới | 246 | 125 | 284 | 441 | 431 | 413 | **1.940** |
| Chữ Hán viết tay mới | 0 | 100 | 150 | 150 | 150 | 150 | **700** |
| Điểm ngữ pháp tích hợp | 99 | 104 | 134 | 108 | 75 | 51 | **571** |
| Bài học chủ đề cốt lõi | 25 | 15 | 28 | 48 | 70 | 72 | **258** |
| Số từ/bài cốt lõi (min/avg/max) | 10 / 12,0 / 14 | 12 / 13,33 / 15 | 15 / 17,86 / 20 | 18 / 20,83 / 24 | 20 / 22,86 / 26 | 22 / 25,0 / 27 | **10 - 27** |
| Bài ôn tích lũy & Chuyển tiếp | 5 | 4 | 5 | 7 | 8 | 8 | **37** |
| Tổng đơn vị học (`totalUnits`) | 30 | 19 | 33 | 55 | 78 | 80 | **295** |
| Hội thoại tình huống (`dialogues`) | 60 | 38 | 66 | 110 | 156 | 160 | **590** |
| Mục luyện nghe (`listeningItems`) | 149 | 95 | 165 | 276 | 388 | 400 | **1.473** |
| Câu hỏi Speaking (`speakingQuestions`) | 200 | 129 | 224 | 374 | 530 | 545 | **2.002** |
| Đoạn đọc sau bài (`readingPassages`) | 30 | 19 | 33 | 55 | 78 | 80 | **295** |
| Độ dài bài đọc (min/avg/max CJK) | 80 / 102,0 / 118 | 150 / 168,8 / 230 | 233 / 267,6 / 316 | 331 / 404,1 / 460 | 437 / 557,3 / 665 | 610 / 717,7 / 864 | **80 - 864 CJK** |
| Bài tập viết (`writingTasks`) | 60 | 38 | 66 | 110 | 156 | 160 | **590** |
| `vocabExampleLinks` | 900 | 600 | 1.500 | 3.000 | 4.800 | 5.400 | **16.200** |
| `uniqueVocabExampleSentences` | 900 | 600 | 1.500 | 3.000 | 4.800 | 5.400 | **16.200** |

### Phân bổ Từ vựng & Phân tích Chữ Hán / Mạng lưới
- **Đối chiếu HSK 2.0 (2012) qua `legacyHsk2Level`**: Chỉ mục tách biệt giữa chương trình mới HSK 3.0 (`new_in_hsk30`) và bậc tương ứng của HSK 2.0; phân biệt rõ `hsk_core` (5.400 mục từ) với từ bổ trợ giao tiếp trong bài đọc (`supplementVocabNotes`), dữ liệu Discovery/Story (`3.631` chữ CJK độc lập, `1.697` chữ ngoài phạm vi HSK 1-6), và sổ tay cá nhân (`IndexedDB`).
- **Từ đồng hình (`homograph_audit`)**: **64** hình chữ giản thể trùng nhau (**130** mục từ) đều đã được gắn `homographIndex` tuần tự (`1, 2, ...`) và phân biệt nghĩa, Pinyin, từ loại riêng biệt (`本`, `别`, `会`, `只`, `两`, `喂`, `为`, `中`, `调`, `露`...).
- **Phân tích 1.940 chữ Hán (`public/data/hanzi/hsk-all.json`)**:
  - `etymologyConfidence`: `verified_source`: **1.049** | `modern_structure_only`: **839** | `uncertain`: **52**.
  - `mnemonicKind`: `component_association`: **1.053** | `visual_story`: **626** | `phonetic_bridge`: **258** | `none`: **3** (`一`, v.v. không ép tạo mẹo).
  - `structureType`: `left_right` (1.028), `top_bottom` (536), `top_left_enclosure` (98), `overlay` (84), `bottom_left_enclosure` (66), `single` (58), `top_enclosure` (29), `top_mid_bottom` (19), `full_enclosure` (14), `left_mid_right` (4), `left_enclosure` (4).
  - Tách bạch bộ thủ tra cứu (`radical`), thành phần kết cấu (`structural`), gợi nghĩa (`semantic`), gợi âm (`phonetic`), nguồn gốc có chứng cứ và mẹo liên tưởng phi lịch sử, kèm lưu mẹo ghi nhớ riêng của người học trong IndexedDB.
- **Mạng lưới Họ chữ & Họ từ**:
  - `public/data/hanzi/component-families.json`: **268** họ thành phần (**241** nhóm thanh phụ / phonetic bao gồm nhóm kinh điển `青`, `马`, `包`, `工`...; **27** nhóm bộ thủ / nghĩa semantic).
  - `public/data/vocab/word-families.json`: **239** họ từ vựng liên kết **1.636** mục từ theo hình vị chung & mạng lưới ngữ nghĩa.

---

## 3. Nâng cấp kiến trúc hệ thống & Giao diện (VC15-VC17)

- **Dexie v4 & Di chuyển an toàn (`src/db/hanpathDb.ts`, `src/domain/sync/curriculumMigration.ts`)**:
  - Thêm bảng `personalVocab` (đánh dấu từ khó, ưu tiên học trước, mẹo nhớ cá nhân, ghi chú và câu tự đặt) và giữ nguyên hoàn toàn dữ liệu cũ.
  - `migrateLegacyLessonProgress` chuyển đổi an toàn các bản ghi tiến độ lộ trình cũ `l-*` sang bài học chủ đề `c-*` mà không xóa bản ghi `l-*` gốc trong IndexedDB.
  - Tích hợp `backup.ts` và `backupMerge.ts` bảo toàn toàn bộ `personalVocab` và tiến độ khi xuất/nhập tệp `.hanpath.json` hoặc đồng bộ D1.
- **Tải dữ liệu phân mảnh & Giới hạn Cloudflare Workers (`vocabLoader.ts`, `lessonLoader.ts`, `hanziLoader.ts`)**:
  - Tách dữ liệu nặng ra từng cấp `public/data/vocab/hsk1..6.json` (`1,60 - 10,59 MiB`) và `public/data/lessons/hsk1..6.json` (`1,95 - 9,68 MiB`), giữ Slim Index `vocab/hsk-all.json` (`13,18 MiB`) và `lessons.json` (`10,57 MiB`) dưới ngưỡng giới hạn Workbox `15 MiB`.
  - Cập nhật `DictionaryPage.tsx` và `GlobalDictionaryDrawer.tsx` nạp động hồ sơ chi tiết khi người học chọn từ.
- **Nâng cấp UI hiện có**:
  - **Học viện từ vựng (`VocabularyAcademyPage.tsx`)**: Thiết kế 2 tầng (Hiểu nhanh + Mở rộng 5 tab: *Chữ Hán & Từ ghép*, *Cách dùng*, *Ví dụ*, *Họ từ & Liên quan*, *Sổ tay cá nhân*), phân tích ghép từ không cộng cơ học (`东西`, `小心`, `马虎`), lọc theo `Họ từ (239)` và `Sổ tay cá nhân`.
  - **Phòng luyện chữ Hán (`HanziLabPage.tsx` & `CharacterBreakdownView.tsx`)**: Sơ đồ tách thành phần có màu vai trò (`Gợi nghĩa`, `Gợi âm`, `Bộ thủ tra cứu`, `Thành phần kết cấu`), tách khung `Phân tích cấu tạo` và `Mẹo liên tưởng ghi nhớ` kèm nút tạo/sửa mẹo riêng.
  - **Trình học bài 10 phần (`LessonPlayerPage.tsx`)**: 3 chế độ học (*Học đầy đủ (10 phần)*, *Học nhanh*, *Ôn tập kiến thức yếu*), nhảy tự do giữa 10 phần, ôn nhanh kiến thức cũ, hội thoại, nghe hiểu, nói theo khung biến tấu + bài mẫu đơn giản/mở rộng, đọc đoạn văn có *Just Read*, viết có đánh giá `targetWords`, bài tập phản hồi sửa lỗi và liên kết trượt 571 điểm Grammar Academy.
  - **In Cẩm nang PDF A4 (`PrintableWorkbookPage.tsx`, `pdfWorkbookGenerator.ts`)**: Bổ sung xuất Cẩm nang bài học / cấp HSK bên cạnh 12 loại phiếu bài tập 2 mặt (`WORKSHEET_TYPES.length === 12`).
  - **Cô lập phòng thi (`ExamCenterPage.tsx`)**: Giữ nguyên nguyên tắc không hiển thị mẹo nhớ, Pinyin hoặc gợi ý trong lúc đang làm đề thi thử và đề đánh giá độc lập.

---

## 4. Kiểm toán độc lập & Khắc phục VC18

Hai kiểm toán viên độc lập (`Independent HSK 1-6 Curriculum Auditor` và `HSK 1-6 Lessons Pedagogy Auditor`) đã kiểm tra mẫu phân tầng toàn bộ 6 cấp HSK (`25` chữ Hán, `6` họ chữ + `6` họ từ, `37` từ vựng, `12` bài học/ôn tập). Từ các phát hiện điểm, hệ thống đã quét toàn cục toàn bộ `1.940` chữ Hán, `5.400` từ vựng, `268` họ chữ và `295` đơn vị bài học và khắc phục triệt để:

1. **Chữ Hán (`hanzi_seeds.json` + 72 tệp cache)**: Sửa chữ phồn thể sai cho 21 chữ (`附->附`, `碍->礙`, `参->參`, `实->實`, `历->歷`, `厨->廚`, `尔->爾`, `价->價`, `剧->劇`...), bổ sung 56 âm Hán Việt còn thiếu (`请 -> thỉnh`, `睛 -> tinh`, `跑 -> bào`...), điền `modernSenseNoteVi` thiếu cho `林` và `睛`, chuẩn hóa `mnemonicKind`/`etymologyType`/`viMeaning` cho `清`, `青`, `果`, `困`.
2. **Họ chữ (`component-families.json`)**: Loại bỏ `经`, `轻`, `径` khỏi nhóm `工` (`cf-phon-5de5`) kèm chú thích giản thể `巠 -> 圣`, sửa `basePinyin` của họ `尧` (`cf-phon-5c27`) từ `shāo` thành `yáo` và thay ví dụ đơn âm `浇` thành `浇花`.
3. **Từ vựng (`baseline_vocab_meta.json` + 177 tệp batch)**: Sửa chữ phồn thể cho `v-287 只` (`秖 -> 隻`), cập nhật `homographIndex` cho toàn bộ 64 cặp từ đồng hình (`81` mục được bổ sung), tính lại `pinyinNumbered` đầy đủ dấu thanh từng âm tiết cho **4.301** từ đa âm tiết (`dian4nao3`, `huo3che1`, `tu2shu1guan3`...), chuẩn hóa 565 dấu phẩy ASCII thành `，`, sửa dấu nháy Pinyin và biến điệu `一` + câu diễn đạt Tiếng Việt/Trung (`v-36`, `v-201`, `v-898`, `v-975`, `v-4483`).
4. **295 Đơn vị bài học (`239` tệp được cập nhật)**: Giải mã toàn bộ `70` mã `v-*` thô trong `writingSection.targetWords`, sửa `19` bộ `optionsMeta` đọc hiểu bị hoán đổi/đứt chuỗi (gồm `c-1-bridge`, `c-3-bridge`, `c-3-28`), xóa `28` chuỗi tiếng Việt rò rỉ trong `listening.optionsMeta.pinyin` (`c-5-27`, `c-5-bridge`), chuẩn hóa `19` bài tập chọn câu đúng trật tự từ sang `multiple_choice`, đồng bộ `353` nhãn `wordHskLevel` trong `supplementVocabNotes` theo đề cương CTI, bổ sung chú giải từ vượt cấp (`光临`, `夸奖`, `一路顺风`, `旅途`) và sửa các lỗi chính tả (`夏雨 -> 下雨`, `chuyển折`, `bǐng -> bìng`, `línwēibúluan -> línwēibúluàn`, `点一个鱼和肉`...).

---

## 5. Kết quả kiểm định, kiểm thử và đóng gói sản phẩm (Build Audit)

- **`npm run lint`**: 0 lỗi ESLint (1 cảnh báo nhỏ pre-existing tại `DictionaryPage.tsx:84`).
- **`npm run validate:all`**: Đạt 100% exit code 0:
  - `tsc --noEmit`: 0 lỗi TypeScript.
  - `validate:no-slop`: **213** tệp kiểm tra, **0** em/en dash, **0** emoji, **0** tiếng Việt không dấu.
  - `validate:content` (Zod): **47** tệp dữ liệu hợp lệ 100%.
  - `validate:pinyin`: Đối chiếu **82.833** câu tiếng Trung và Pinyin, **0** lỗi.
  - `validate:annotations`: Toàn bộ **19** bộ dữ liệu đạt 100%.
  - `validate:discovery`, `validate:quality-gate`, `validate:grammar` (571 ngữ pháp, 131 so sánh, 361 SVG), `validate:vc` (`0` lỗi), `validate:assets` (**3.815** tài nguyên SVG hợp lệ): tất cả đạt 100%.
  - **Vitest (`npm test`)**: **33/33** tệp kiểm thử đạt (**94/94** tests pass).
- **Playwright E2E (`npx playwright test --workers=2`)**: **22/22** tests pass trên Chromium (`grammar-academy.spec.ts`, `corrective-feedback.spec.ts`, `hanpath.spec.ts`, `mobile-pwa-cloud.spec.ts`, `playbook-discovery-ux.spec.ts`, `visual-learning.spec.ts` và `vocab-curriculum.spec.ts`), xác minh:
  - Đúng số đơn vị `30 / 19 / 33 / 55 / 78 / 80` (= `295`) trên `/hsk/1` đến `/hsk/6`.
  - Di chuyển an toàn `l-2-01 -> c-2-01` bảo toàn bản ghi gốc `l-2-01` trong IndexedDB.
  - 3 chế độ học, 10 phần Lesson Player, lưu mẹo cá nhân ở Hanzi Lab và Vocabulary Academy qua `reload`, cô lập gợi ý khi làm đề thi thử `/exams`.
  - Không tràn ngang (`scrollWidth - clientWidth <= 2px`) ở `320px`, `375px`, `390px`, `430px`, `1280px` trên cả Light và Dark theme.
- **Production Build (`npm run build`)**:
  - Tổng số tệp trong `dist/`: **3.996** tệp (< giới hạn `20.000` của Cloudflare Workers).
  - Service Worker: `dist/sw.js` tồn tại (`6.725` bytes), Workbox precache `91` mục (`2.688,01 KiB`).
  - Tệp lớn nhất trong `dist/`: `data/discovery/stories-short.json` = **13,49 MiB** (`14.141.846` bytes); tiếp theo là `data/vocab/hsk-all.json` = **13,18 MiB** (`13.821.322` bytes), `data/exam-pool.json` = **11,34 MiB**, `data/vocab/hsk6.json` = **10,59 MiB**, `data/lessons.json` = **10,57 MiB**, `data/lessons/hsk6.json` = **9,68 MiB** (< giới hạn `14,5 MiB`).

## 6. Triển khai Git & Production (Cloudflare Workers)

- **GitHub (`origin/main`)**: Đã commit và push sạch toàn bộ thay đổi VC01-VC20 (`179528d`, `feb530b..179528d`, 97 tệp thay đổi) lên `https://github.com/Nguyen-XuanTung/HanPath.git`.
- **Cloudflare Workers (`npx wrangler deploy`)**: Đã triển khai thành công lên `https://hanpath.hanpath.workers.dev/` (Current Version ID: `3985836e-11d6-44ee-82df-31a2db309c97`; 91 tệp mới/cập nhật tải lên cùng 3.904 tệp giữ nguyên).
- **Kiểm chứng trực tiếp trên Production (`https://hanpath.hanpath.workers.dev/`)**:
  - Trả về HTTP **200** cho `/`, `/hsk/1`, `/hsk/6`, `/vocabulary`, `/hanzi-lab`, `/api/health`.
  - Trả về HTTP **200** và khớp cấu trúc JSON cho `/data/curriculum/coverage-manifest.json` (`vocabItems: 5400`, `totalUnits: 295`, `hanziItems: 1940`), `/data/vocab/hsk1.json` (`300`), `/data/vocab/hsk6.json` (`1800`), `/data/lessons/hsk1.json` (`30`), `/data/lessons/hsk6.json` (`80`), `/data/hanzi/component-families.json` (`268`), `/data/vocab/word-families.json` (`239`).
  - Trả về HTTP **401** đúng chuẩn bảo mật khi truy cập `/api/sync/snapshot` không có token xác thực.
