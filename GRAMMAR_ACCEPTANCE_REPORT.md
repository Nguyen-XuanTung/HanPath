# Báo cáo nghiệm thu Học viện Ngữ pháp HanPath (HSK 1 đến HSK 6)

Ngày cập nhật: 2026-12-08.
Trạng thái: Đã nâng cấp tại chỗ `/grammar` trên một nguồn dữ liệu thống nhất (không tạo V2 song song), bảo toàn 100% 465 mã định danh cũ (`13 gram-*` + `452 syl-g-*`), mở rộng tổng **571** điểm ngữ pháp (`fallback=0`), **131** nhóm phân biệt cấu trúc dễ nhầm, **1.717** bài luyện 16 dạng tương tác, và **361** sơ đồ SVG khái niệm ngữ nghĩa (`28` họ sơ đồ).

## 1. Thống kê quy mô học liệu ngữ pháp đã kiểm định

| Cấp độ HSK | Điểm ngữ pháp | Số cách dùng (`usages`) | Ví dụ chi tiết | Bài luyện 16 dạng | Câu trắc nghiệm (`MCQ`) | Ghi chú |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| HSK 1 | 99 | 240 | 1.026 | 363 | 179 | Chuẩn HSK 3.0 (11/2025) + 30 chuyên đề `gh-1-*` |
| HSK 2 | 104 | 236 | 1.003 | 370 | 178 | Chuẩn HSK 3.0 + 26 chuyên đề `gh-2-*` |
| HSK 3 | 134 | 282 | 1.190 | 478 | 232 | Chuẩn HSK 3.0 + 35 chuyên đề `gh-3-*` |
| HSK 4 | 108 | 197 | 765 | 242 | 118 | Chuẩn HSK 3.0 + 11 chuyên đề `gh-4-*` |
| HSK 5 | 75 | 123 | 454 | 160 | 76 | Chuẩn HSK 3.0 + 4 chuyên đề `gh-5-*` |
| HSK 6 | 51 | 89 | 332 | 104 | 53 | Bao phủ đủ 51 điểm theo đề cương HSK 3.0 |
| **Tổng cộng** | **571** | **1.167** | **4.770** | **1.717** | **836** | **0 mục fallback**, bảo toàn **465/465** ID cũ |

- **Bảng phân biệt cấu trúc gần nghĩa (`comparisons.json`)**: **131** nhóm đối chiếu, kèm **524** bài tập tình huống có `optionsMeta` đầy đủ.
- **Chỉ mục tra cứu từ-ngữ pháp (`word-usage-index.json`)**: **292** mục từ/tiểu từ liên kết trực tiếp với Ngăn kéo từ điển (`Ctrl+K`) và Trang từ điển (`/dictionary`).
- **Tài nguyên sơ đồ SVG ngữ nghĩa (`public/assets/grammar/*.svg` & `visual/grammar-diagrams.json`)**: **361** tệp SVG duy nhất (361 SHA-256 riêng biệt, **28** họ sơ đồ ngữ nghĩa như `contrast_columns`, `degree_ladder`, `repetition_continuation`, `aspect_triad`, `complement_matrix`, `directional_viewpoint`, `logic_concession`, `morphology_affix`), tổng **3.815** tài nguyên hợp lệ trong `ASSET_MANIFEST.json`.

## 2. Kết quả kiểm toán độc lập và các đợt khắc phục (M1 đến M7)

Subagent kiểm định chất lượng độc lập (`Independent Grammar Quality Auditor`) đã rà soát mẫu ngẫu nhiên xuyên suốt HSK 1-6, `comparisons.json`, `exercises-hsk1..6.json` và 12/28 họ SVG khái niệm, phát hiện và xử lý dứt điểm toàn bộ 7 nhóm lỗi:

1. **M1 (Mảnh chuỗi sửa JSON bị lọt trong bài luyện)**: Sửa 6 mục phát hiện trực tiếp (`cmp-034-d4`, `cmp-066-d4`, `cmp-067-d3`, `cmp-120-d3`, `cmp-120-d4`, `gex-hsk3-0479`) và thêm 2 mục (`cmp-075-d4`, `cmp-114-d4`) do cổng kiểm định mới phát hiện; đồng bộ `optionsMeta[].text` và `options[]` 100%.
2. **M2 (525 thẻ đối chiếu trong sổ tay lệch câu Hán với Pinyin/Việt)**: Phục hồi đầy đủ 525/525 câu tiếng Hán khớp từng âm tiết qua `pypinyin`, sửa `cāozhǎng` -> `cāochǎng`, đồng bộ `correctExample.{zh, pinyin, vi}` và cập nhật [GrammarArticleDetail.tsx](file:///c:/Users/LaptopK1/Downloads/GitHub_BengBeng/HanPath/src/ui/components/grammar/GrammarArticleDetail.tsx) đọc thống nhất từ `cmp.correctExample`.
3. **M3 (Đa âm, biến điệu và Pinyin tiêu đề)**: Sửa `虚惊一场` (`xūjīng yì chǎng`), chuẩn hóa chính tả `dàngāo`, bổ sung đủ Pinyin cho 10 tiêu đề đa mẫu bị trống, xử lý biến điệu nói chuẩn cho `一` (`yí`/`yì`, giữ nguyên `yī` ở số thứ tự/giờ giấc) và `不` (`bú` trước thanh 4) trong `comparisons.json` và `exercises-hsk1..6.json`.
4. **M4 (Ký tự xuống dòng `\\n`, `commonErrors`, khung tự đặt câu)**: Loại bỏ 4 chuỗi `\\n` trong hội thoại HSK 5, chỉnh `commonErrors[0]` của `syl-g-4-246` và `syl-g-6-425`, bổ sung `vietnameseTrapsVi` cho `syl-g-6-425`, chuẩn hóa `slotType` (11 nhãn chuẩn) và biên soạn Pinyin/nghĩa tiếng Việt cho 1.681 cụm gợi ý khung tự đặt câu (`selfApplyFrames`) + chuẩn hóa `{slotKey}`.
5. **M5 & M6 (Khẳng định tuyệt đối hóa sai thực tế & lỗi diễn đạt tiếng Việt)**: Điều chỉnh tiêu đề `cmp-078` (`往往`), sắc thái `了` với `喜欢`/`认识` trong `syl-g-1-25`, ví dụ `关于` trong `syl-g-3-165`, và sửa `chín chắn`, `chữ 太 (tài)`, `mặt hàng`, `高数`.
6. **M7 (Thiết kế lại hoàn toàn 361 sơ đồ SVG khái niệm)**: Nâng `viewBox="0 0 640 460"`, bổ sung engine tự động xuống dòng `<tspan>` và co cỡ chữ theo chiều rộng ký tự Hán/Latin (loại bỏ hoàn toàn 311 lỗi cắt cụt chữ giữa từ và ngoặc đơn hở), phân tuyến đúng 28 họ sơ đồ trực quan (`degree_ladder` cho `非常`, `repetition_continuation` cho `还`, `aspect_triad` đúng chuẩn cho `了`/`着`/`过`, `complement_matrix` cho tổng quan bổ ngữ, `contrast_columns` cho `二`/`两` và `的`/`地`/`得`, `logic_concession` cho `虽然……但是`).

## 3. Tích hợp hệ thống và kiểm định tự động / E2E / trực quan

- **Cơ sở dữ liệu & Tìm kiếm**: Dexie v3 nâng bảng `grammarProgress` cùng nhập/xuất sao lưu `.hanpath.json` tương thích ngược v1/v2/v3; `globalSearchEngine.ts` nâng cấp chuẩn tìm kiếm tiếng Việt có/không dấu, Hanzi và Pinyin kèm ưu tiên nhẹ theo cấp HSK hiện tại (`userHskLevel`).
- **Liên kết liên mô-đun**: Tích hợp đồng bộ với Ngăn kéo từ điển (`GlobalDictionaryDrawer`), Trang từ điển (`Cách dùng và ngữ pháp`), Trình đọc truyện (`StoryLibraryPage`, tự ẩn khi bật `Just Read`), Bài học 10 bước (`LessonPlayerPage`), `WatchAndSpeakPage`, `PlaybookPage`, `DailyReviewPage` (FSRS 8 chiều), `HskHubPage`, `HskAcademyPage`, `MyLibraryPage`, và xuất PDF khổ A4 (`grammarHandbookPdfGenerator.ts`). Chế độ thi (`Exam Mode`) cô lập 100%.
- **Kết quả kiểm thử thực tế sau lần chỉnh sửa mã/dữ liệu cuối**:
  - `npm run lint` (`eslint .`) & `npm run typecheck` (`tsc --noEmit`): **0 lỗi**.
  - `npm run validate:no-slop`: **197/197** tệp đạt chuẩn (**0** em/en dash, **0** emoji, **0** tiếng Việt mất dấu).
  - `npm run validate:content`: **33/33** tệp dữ liệu đạt chuẩn Zod 100%.
  - `npm run validate:pinyin`: **25.323** cặp tiếng Trung và Pinyin đạt chuẩn (**0** lỗi).
  - `npm run validate:annotations`: **19/19** bộ dữ liệu đạt chuẩn 100%.
  - `npm run validate:discovery` & `npm run validate:quality-gate`: **0 lỗi** (`0 exact_dups`, `0 near_dups`).
  - `npm run validate:grammar`: **0 vi phạm** trên 571 sổ tay, 1.717 bài luyện, 131 bảng phân biệt, 292 chỉ mục từ và 361 SVG.
  - `npm run validate:assets`: **3.815** tài nguyên độc lập hợp lệ trên đĩa.
  - `npm test` (Vitest): **31/31 tệp, 88/88 test đạt 100%** (bao gồm `tests/unit/grammarAcademy.test.ts` chạy đầy đủ không `skipIf`).
  - `npx playwright test --workers=2`: **16/16 kịch bản E2E đạt 100%**, tràn ngang `<= 2px` trên các viewport `320px`, `375px`, `390px`, `430px` và `1280px` ở cả giao diện sáng và tối (`data-theme="dark"` thực tế); đã kiểm tra trực quan trực tiếp ảnh chụp `grammar-320-light.png`, `grammar-390-light.png`, `grammar-390-dark.png`, `grammar-1280-dark.png`.
  - `npm run build` (bản deploy cuối cùng) & Ngưỡng Cloudflare Workers Free: **`3.982` tệp** trong `dist/` (giới hạn `20.000`), tổng dung lượng **`235,78 MiB`**, tệp lớn nhất `hsk-all.json` là **`13,57 MiB`** (giới hạn `25 MiB`), Service Worker precache **88 mục** (`2.599,75 KiB`).
  - `npm audit --omit=dev`: ghi nhận 2 cảnh báo phụ thuộc hiện hữu (`@hono/node-server` mức moderate và `zod < 4.6.6` mức high cần nâng cấp breaking lên Zod v4; không ghi nhận lỗ hổng chặn phát hành phía tĩnh).

## 4. Công bố trung thực về trạng thái xác minh

- Toàn bộ học liệu do HanPath biên soạn có `verificationStatus: "automated_checked"` hoặc `"source_verified"` (khi đối chiếu danh mục Đề cương HSK 3.0 11/2025 và Unihan/Arphic). Hệ thống **không** tự gắn nhãn `"human_reviewed"` và không tuyên bố đã qua thẩm định thủ công bởi giáo viên bản ngữ.
- Kiểm thử di động được thực hiện trên giả lập viewport Chromium (`320px` đến `430px`), chưa đo trên thiết bị iPhone/Android vật lý.

## 5. Triển khai Cloudflare Workers Free và xác minh HTTPS thực tế

- **Production URL**: `https://hanpath.hanpath.workers.dev`
- **Worker Version ID**: `1d78a293-9229-4c91-9e66-71d5ee66ce1f` (`Uploaded 450 files`, `3.531 already uploaded`).
- **Xác minh HTTPS live**:
  - `GET /` và `GET /grammar` -> `200 text/html`
  - `GET /data/grammar/hsk1-6.json` (`571`), `handbook-hsk1.json` (`99`), `handbook-hsk6.json` (`51`), `comparisons.json` (`131`), `exercises-hsk1.json` (`363`), `word-usage-index.json` (`292`) -> `200 application/json` đúng số lượng bản ghi
  - `GET /assets/grammar/gr_gh-1-particle-le.svg` -> `200 image/svg+xml` (`6.777` byte)
  - `GET /api/health` -> `200 application/json` (`ok=true`, `runtime="cloudflare-workers"`)
  - `GET /api/sync/snapshot` -> `401 application/json` (chặn truy cập chưa xác thực qua Cloudflare Access)
