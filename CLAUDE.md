# HanPath: ghi chú cho Claude

Ứng dụng học tiếng Trung cá nhân cho một sinh viên Việt Nam. Local-first (React 19 + Vite + Dexie/IndexedDB + PWA), triển khai Cloudflare Workers. Mục tiêu: học dễ hơn, nhớ lâu hơn, đọc và nói nhiều hơn. Không thêm tính năng chỉ để trông to hơn.

## Git và triển khai (kiểm tra lại trước mỗi việc)

- Chỉ còn một checkout: `HanPath/` (các worktree `.cache/*` đã gỡ khi dọn dung lượng). Làm trên nhánh tính năng (4.1: `feature/hanpath-4.1-personal-path`, 4.1.1: `feature/hanpath-4.1.1-word-study`, bản cuối 2026-12: `feature/hanpath-final-release`), gộp vào `main` bằng fast-forward. Không force-push, không viết lại lịch sử.
- Push lên `main` kích hoạt CI `.github/workflows/ci-cd.yml`: typecheck, validators, vitest, build, Playwright. Job deploy luôn bị bỏ qua vì repo không có secret Cloudflare; sau khi CI xanh, deploy Worker `hanpath` (https://hanpath.hanpath.workers.dev) bằng `npx wrangler deploy` (đăng nhập OAuth trên máy này). Worker chỉ có binding ASSETS, không có D1.
- Rollback: `npx wrangler deployments list` để lấy version trước, rồi `npx wrangler rollback <version-id>`. Rollback chỉ đổi mã phục vụ; dữ liệu học nằm trong IndexedDB của người dùng nên không bị ảnh hưởng.
- Thay đổi chưa commit trong checkout có thể là của chủ dự án: không reset, không stash, không ghi đè.
- Không commit, push, merge, deploy nếu chưa được duyệt.

## Bản đồ mã

- `src/App.tsx`: 44 tuyến. Điều hướng: `src/ui/layout/AppShell.tsx` (5 tab + menu khoảng 35 mục).
- Luồng học chính 3.0: `/hsk-hub` → `/hsk/:level` (`CurriculumCatalog`) → `/lessons/hp3-hN-NN` → `src/ui/components/curriculumV3/CourseLesson.tsx`. Có 5 phần: từ, ngữ pháp, hội thoại, đọc, luyện.
- Bộ nạp bài 3.0: `src/infrastructure/data/curriculumV3.ts` (chuẩn hoá nhiều dạng JSON shard).
- Bài cũ `l-*` (300) và `c-*` (295): `LessonPlayerPage.tsx` + `public/data/lessons/`. Ánh xạ sang 3.0 ở `src/domain/sync/curriculumV3Migration.ts`.
- Daily Chinese 9 bước (một lộ trình song song): `src/ui/components/DailyChineseSession.tsx`, `/study-plan?mode=daily`.
- FSRS: `src/domain/fsrs/`, trang `/review` (`DailyReviewPage.tsx`). Trong bài 3.0, nút "Xong nhóm này" tạo đúng 1 thẻ `meaning_recall` cho mỗi từ chưa có thẻ (`src/domain/fsrs/learnedWords.ts`). Mọi chỗ lưu một từ khác (reader `reader/save.ts`, ngăn từ điển, Reading Studio, bài cũ `l-*`/`c-*`, Vocabulary Academy) cũng gọi `scheduleLearnedWords` và chỉ tạo thẻ đó (trước đây 7-8 thẻ một từ). Thẻ chữ Hán, ngữ pháp, cụm vẫn nhiều chiều. Không bao giờ ghi đè thẻ cũ.
- 4.0: học từ `src/ui/components/learn/` (WordStudy, HanziLayers, GrammarFocus, ReadAloud, speech.ts, focusLesson.ts), `/practice` (đọc liên tục), `/word/:id`, `/words/:setId`. Daily Chinese lấy bài đang học từ `focusLesson.ts`. GrammarFocus chỉ tải sổ tay ngữ pháp khi mở phần ngữ pháp.
- Giao diện (đợt thiết kế cuối, 2026-12): giấy kem, chữ mực, xanh ngọc cho việc cần làm, đỏ son chỉ để đánh dấu từ đang học, điểm ngữ pháp và bài đang học, vàng cho mẹo nhớ và Hán Việt. Token trong `src/styles/theme.css` (`--accent-gold`, `--grid-line`, `--shadow-paper`, `--radius-*`); dark theme có đủ token tương ứng. Không thêm thư viện UI.
  - Trang đầu `DashboardPage.tsx`: bài đang học là "bìa" (`.hp-cover`): tên tiếng Trung lớn, tên Việt, 5 phần có trạng thái, một nút. Bài sách HSK 3 có ảnh của một từ trong bài, chọn bằng mắt theo chủ đề (`lessonPictureWord`, lấy từ `wordImages`, tải lười); bài không có ảnh hợp thì hiện con dấu "第N课" trên lưới (chỉ từ 46rem). Việc phụ là ô (`.hp-tile`): Ôn tập, Bù HSK 1-2, Luyện nói hai người (mở `/lessons/<id>?phan=5`), Nghe và đọc theo. Bài 3.0 cũ cấp 3 không còn hiện ở trang đầu. Vẫn chỉ vẽ khi đã đọc xong prefs (`loaded`), tiến độ, mục lục, gợi ý đọc và số từ nền; vẽ sớm thì bố cục nhảy và câu hỏi "đã học HSK 2 cũ?" hiện sai.
  - `curriculumV3/lessonSteps.ts`: tên 5 phần và chỗ mở lại của bài, dùng chung cho trang đầu, mục lục (`CurriculumCatalog`, `catalog.css`) và bài. Mục lục: dải trạng thái mỗi bài một ô, mỗi dòng tên tiếng Trung trước.
  - Bài (`CourseLesson`, `chapter.css`): tên tiếng Trung là dòng lớn nhất, h1 là tên Việt; thanh 5 phần dính dưới thanh ứng dụng. Phần từ mới: trên 64rem chia hai vùng (nhóm và từ có pinyin bên trái, trang từ bên phải); điện thoại một cột, mở từ mới thì cuộn tới `.hp-vocab` (chạy lại khi từ đã tải). `?phan=1..5` mở thẳng một phần.
  - Trang từ: mỗi chữ trong một ô điền cách (`.hp-zi`, cỡ theo `data-len`), nút nghe tròn `.hp-say`, cấu tạo thành ô ghép (`.hp-part`; từ một chữ dùng `CharTiles` trong `HanziLayers.tsx`, chỉ lấy bộ phận và vai trò gợi nghĩa/gợi âm có trong dữ liệu).
  - Ngữ pháp: công thức thành ô có màu (cố định đỏ son, chỗ thay từ viền xanh, có thể bỏ nét đứt) kèm chú giải; điểm của sách dùng `BookPattern` (tách chuỗi `pattern` theo " + "). Sai/đúng có nhãn màu.
  - Hội thoại trong reader: mỗi lượt có nhãn người nói theo `data-voice` (xanh / đỏ son), công cụ của câu nhỏ; dấu câu đi cùng chữ trước (`groupPunct`). Thực hành giao tiếp: avatar A trái, B phải, nút nghe trên dòng tên vai; hướng dẫn chia Yêu cầu, Cách làm (bước đánh số), bài mẫu.
  - `/review`: thẻ trước; bộ lọc và hồ sơ 8 chiều nằm trong `details.hp-review-tools`. Chưa có thẻ thì báo ngay; có thẻ thì chờ dữ liệu từ rồi mới hiện, không hiện "không còn thẻ" giả. `/words/background`: thanh tiến độ thay cho hàng số đếm, chỉ nêu số khác 0.
  - Trong bài, `.hp-chapter :is(button,select,summary)` có cỡ tối thiểu 44px. Từ trong reader và trong lời thoại là đích chạm nội dòng nên được miễn, nếu không từng chữ bị giãn rời.
  - Chuyển động ngắn (`hp-rise`, `hp-fade`) khi đổi từ, mở cấu tạo, đổi tình huống; `prefers-reduced-motion` và cài đặt giảm chuyển động tắt hết.
- Trang từ (WordStudy, 4.1.1), theo thứ tự:
  - nghĩa và bẫy Hán Việt; hình nhỏ bên cạnh nghĩa nếu từ có hình (catalog `src/domain/visualLearning/`, hoặc với HSK 3-6 là hình có sẵn trong `public/assets/vocab` đã duyệt từng hình ở `content/v4/word-images.txt`, sinh `wordImages.ts` bằng `python scripts/v4/build_word_images.py`; không thêm hình chỉ gần nghĩa);
  - `WordMemory`, luôn mở:
    - cấu tạo: từ nhiều chữ lấy `compoundAnalysis.parts`; từ một chữ lấy cấu tạo chữ từ hanzi slim, vì `parts` của từ một chữ gán nghĩa cho phần gợi âm, như 安 trong 按;
    - mẹo `memoryTipVi`, ghi rõ là liên tưởng; từ ghép một phần đã có mẹo thì chỉ giữ nhãn, ẩn đoạn tóm tắt lặp lại;
    - từ phiên âm và từ nghĩa cả cụm chỉ có một câu nhắc nhớ cả từ: tóm tắt của chúng trong dữ liệu nêu nguồn gốc không có nguồn (咖啡, 马上);
  - `WordUse`: cụm hay dùng, lượng từ, lỗi người Việt hay mắc;
  - câu ví dụ, họ từ;
  - `WordDepth`, đóng mặc định: các nghĩa, cách đọc, dễ nhầm, vị trí và sắc thái, chữ Hán từng lớp.
- Lớp phủ bài 4.0: `public/data/curriculum/v4/lessons/<id>.json`, đủ 95 bài (`index.json`). Mỗi tệp có sessions (nhóm từ), focusGrammarId, dialogues, reading, reflexes, frames và `reviewStatus: "authored_by_claude_not_native_reviewed"`. Không ghi trạng thái này lên màn hình học.
- 4.1, lộ trình cá nhân: người đã học HSK 2 cũ (`UserPreferences.priorStudy = "hsk2_2010"`) bắt đầu ở HSK 3. Từ HSK 1-2 chuẩn 3.0 không có trong danh sách cũ (228 từ, 3 tầng) ở `public/data/curriculum/v4/background-hsk2.json`; trong bài hiện tầng 2-3 mà hội thoại và bài đọc của bài dùng (`LessonBackground` trong `learn/BackgroundWords.tsx`). Tầng 1 (từ ghép từ chữ đã học như 个子) không coi là đã biết: mỗi từ hiện một lần, ở một bài có dùng nó, tối đa 4 từ một bài, trong mục thu gọn "Từ ghép từ chữ đã học" (khoá `compounds`). Cả danh sách ở `/words/background`. "Biết rồi" ghi nhãn `known` vào `personalVocab.customTags` (`src/domain/learner/knownWords.ts`), không tạo thẻ FSRS; "Xong nhóm này" bỏ qua từ đã biết.
- 4.1, họ từ: `learn/WordFamilies.tsx` trên trang từ, dữ liệu `public/data/vocab/families/<0-f>.json` do `python scripts/v4/build_families.py` sinh từ `compoundAnalysis` (cùng chữ, cùng âm, cùng nghĩa; bỏ từ phiên âm và từ nghĩa cả cụm; phụ tố chỉ có ghi chú).
  - Từ một chữ là gốc. Từ ghép vào nhóm của gốc khi một cụm nghĩa của chính nó trùng một nghĩa của gốc, hoặc bắt đầu bằng nghĩa đó như một từ trọn vẹn ("học tập" theo "học").
  - Không ghép khi cụm nghĩa là từ Hán Việt ("học vấn"), hoặc khi nghĩa của gốc có giới hạn ("sống (chưa nấu chín)").
  - Các cách đọc khác nhau tách riêng: 长 cháng/zhǎng, 发 fā/fà.
  - Xem nhóm của một chữ: `python scripts/v4/build_families.py --show 学发`. Từ liên quan mở tại chỗ bằng `WordPeek`.
- Ngân hàng câu và từ theo bài: `public/data/sentences/lessons/`, `public/data/vocab/lessons/`, `public/data/hanzi/slim/` do `node scripts/build-sentence-bank.ts` sinh ra (đọc cả lớp phủ). Gói ngoại tuyến theo cấp: `src/infrastructure/data/offlineV3Manifest.ts`, giao diện ở `/me`.
- Cập nhật PWA: service worker trả index.html đã precache, nên lần mở đầu sau deploy vẫn chạy bản cũ. Khi service worker mới thay bản cũ, `public/sw-update.js` (nạp qua `workbox.importScripts`) gửi `hanpath-replaced` cho từng cửa sổ: cửa sổ có `appUpdates.ts` trả lời rồi tự tải lại khi không còn chữ người học đã gõ trên trang (`watchTyping`, `reloadWhenFree`, tối đa một lần mỗi 30 giây, hiện `UpdateNotice` khi chờ và sau khi đổi); cửa sổ không trả lời trong 1,5 giây (bản cũ hơn, tab bị đóng băng) thì service worker `navigate`. Lần cài đầu không làm gì. Không `await` `client.navigate` trong activate: trang tải lại chờ chính service worker đó, activate treo khoảng 5 phút.
  - `appUpdates.ts` còn: kiểm tra lại khi quay về app (tối đa 30 phút, bỏ qua khi Save-Data), tải lại một lần khi chunk không còn (`vite:preloadError`), đưa gói ngoại tuyến lên phiên bản mới (`refreshOutdatedPacks`), rồi `removeStaleCaches`: chỉ chạy khi script của chính bản này đã nằm trong precache; xoá `hanpath-data-runtime-*` của phiên bản khác, `hanpath-optin-v3-*` không còn gói nào cần làm nguồn chép, `hanpath-curriculum-data` và `hanpath-visual-assets-v1`; không đụng cache của app khác, font, ảnh, `hanpath-offline-packs`.
  - Cloudflare (và wrangler dev) trả index.html 200 cho mọi đường dẫn không có tệp, kể cả `/assets/*.js` đã mất, và không gọi Worker cho các yêu cầu đó; đừng sửa ở `worker/`. Chunk cũ mất thì import lỗi và `vite:preloadError` tải lại.
  - `/settings` hiện ngày dựng và commit (`__HANPATH_BUILD__` trong `vite.config.ts`, `pwa/buildInfo.ts`) và nút kiểm tra bản mới.
  - Thử nâng cấp thật: phục vụ bằng `node node_modules/wrangler/bin/wrangler.js dev --config <cấu hình trỏ assets tới một thư mục>`, chép dist cũ vào, mở bằng hồ sơ Edge (Playwright `channel: "msedge"`), rồi chép dist mới vào cùng thư mục (wrangler dev tự nhận) và gọi `registration.update()`. Đừng xoá rồi tạo lại thư mục đang phục vụ: wrangler dev mất danh sách tệp và trả index.html cho mọi tệp, trông như lỗi MIME của app. Với hồ sơ đã có service worker, `serviceWorkers: "block"` không chặn được nó; muốn đo đúng bản đang phục vụ thì gỡ service worker và cache trong bản sao hồ sơ QA trước. Đã thử: bản c53a531 sang bản mới, cửa sổ có ghi chú đang gõ chờ, cài đặt hỏng giữa chừng giữ bản cũ và vẫn mở được khi ngoại tuyến.
- Font WenKai: `python scripts/build_font_subsets.py` chia 4 tệp theo tần suất chữ trong dữ liệu; dấu câu, mũi tên, ✓ và ⿰ nằm ở tệp đầu (nằm ở tệp cuối thì một dấu "…" kéo theo 2,5 MB). Tên tệp có hash nội dung vì service worker giữ font theo URL một năm.
- Sổ tay đọc + thẻ FSRS: `src/domain/reader/save.ts` (`saveReadingEncounter`). Reader: `src/ui/components/reader/InteractiveReader.tsx`.
- TTS: `AudioButton` trong `src/ui/components/Primitives.tsx` (Web Speech, zh-CN, mỗi lần một câu). Không có audio thu sẵn.
- DB: `src/db/hanpathDb.ts` (Dexie, tên `hanpath_db`). Sao lưu: `src/db/backup.ts`. Đồng bộ: `src/infrastructure/sync/`, `worker/`.

## Dữ liệu (public/data, khoảng 281 MB; đừng đọc cả file vào context, hãy dùng script)

- `sentences/lessons/<bài>.json` (bản 3). Độ khó đọc tại bài dạy từ (`difficultyAt` trong `build-sentence-bank.ts`); câu có `x:1` là câu mở rộng, `gl` ghi nghĩa từ chưa học.
  - Câu cơ bản phải đủ ba điều:
    - ít nhất 90% chữ đã học;
    - không có cấu trúc ngữ pháp bài sau mới dạy. Cấu trúc lấy từ `hanziHeadword` của `grammar/hsk1-6.json` (不是……吗, 越……越…; 在……上 và 不是……还 bị loại vì trùng câu thường), coi là đã học từ bài dạy nó hoặc bài dạy một từ của nó (越 mang theo 越……越);
    - không dài quá phân vị 90 của câu ví dụ mở rộng cùng cấp (`MAX_BASIC`).
  - Thứ tự trong mỗi phần:
    - từ chưa học, tính trọng số theo cấp;
    - cấu trúc bài sau;
    - độ dài vượt phân vị 90 của câu ví dụ đơn giản (`COMFY`), mỗi chữ vượt tính 1 điểm, nên câu rất dài xếp sau câu ngắn có một từ chưa học (có `gl`);
    - số vế;
    - câu dựa vào câu trước (所以……, 那我们……, A: …… B: ……).
    - Sau đó xếp cho đa dạng: tránh ba câu đầu cùng từ đứng sau (保持安静 ×3), nhưng chỉ giữa các câu dễ gần bằng câu dễ nhất còn lại (`EASE_MARGIN`): đa dạng không đẩy câu dài lên trước câu ngắn. Manifest ghi `wordsRepeatingTheWordAfter`.
  - Gắn từ vào câu phải đúng từ và đúng nghĩa, không chỉ khớp chuỗi:
    - tách từ theo `content/v4/segmentation.txt` (`|` ranh giới bắt buộc, `{…}` giữ nguyên cụm, không tách qua dấu câu): 不得|以, 几天|才, 七点|十分. Thử: `node scripts/build-sentence-bank.ts --seg 句子`. Từ có 儿 viết thiếu 儿 là chính từ đó (面条 là 面条儿, 聊天 là 聊天儿; trừ 一点, 一块, 一会), xem `erhuaOf`;
    - mục cùng chữ cùng âm chọn theo `content/v4/homographs.txt` (才 "mới"/"tài", 两 "hai"/"lạng", 会 "biết"/"cuộc họp"); không chọn được thì không gắn. Độ khó tính theo bài dạy mục đã chọn;
    - chữ thuộc tên riêng (pinyin viết hoa giữa câu, họ trước chức danh như 张老师) không gắn vào từ;
    - nghĩa của từ một chữ có nghĩa lượng từ theo ngữ cảnh (一部电影 là lượng từ); `gl` lấy nghĩa mà bản dịch dùng nếu khác nghĩa đầu; với từ có dòng nghĩa trong `homographs.txt` (`v-934-s2 一直 * | luôn; mãi…`) thì theo gợi ý đó. Nghĩa rút gọn (`shortVi`, `short_meaning` trong `compile_overlays.py`) bỏ nhãn trong ngoặc, không bao giờ rỗng hay cắt giữa chữ.
  - Nguồn câu có thêm ví dụ của từng điểm ngữ pháp và các cặp câu phân biệt từ gần nghĩa. Bài tập và truyện không dùng. Câu tự soạn ở `content/v4/sentences/hskN.txt` (dòng `v-id | 中文 | Việt [|| pinyin]`), biên dịch bằng `python scripts/v4/compile_sentences.py`. Mọi từ HSK 3-6 có ít nhất 3 câu cơ bản, và câu tự soạn cũng phải đạt chuẩn cơ bản mới. Manifest ghi số liệu kiểm tra độ khó và số liệu của ba câu đầu (`hsk3to6FirstView`).
- `vocab/hskN.json`: 5.400 từ. Trường chính: senses[], examples[] (thường 3 câu: simple/conversational/extended), basicExample, compoundAnalysis, memoryTipVi, hanViet, hanVietWarning, usageDetails, nearSynonyms, collocationItems.
- `hanzi/hsk-all.json`: 1.940 chữ. Gồm decomposition, etymologyType/Confidence, etymologyNoteVi, pedagogicalMnemonic, phonetic/semanticComponent.
- `grammar/`: `hsk1-6.json` (571 mục), `handbook-hskN.json` (usages, khoảng 6-10 câu/điểm, dialogues, selfApplyFrames), `exercises-hskN.json`, `comparisons.json`.
- `curriculum/v3/hskN.json`: 95 bài (15×5 + 20). Mỗi bài rất mỏng: khoảng 3-4 lượt thoại, khoảng 3 câu đọc, 1 câu ví dụ ngữ pháp, 2-3 bài tập.
- `stories-v3/`: 900 truyện. Văn tự nhiên hơn, nhưng 840 truyện `graded:false`, pinyin máy.
- `readings.json`: 432 bài. **Lặp khuôn nặng** (3.536 câu, chỉ 833 câu riêng biệt). Không dùng làm nguồn mẫu.
- Mọi `provenance.verificationStatus` = `automated_checked`. Chưa có người bản ngữ thẩm định.

## Bảo toàn tiến độ (bắt buộc)

- Không đổi ID từ, chữ, câu, bài, ngữ pháp (`v-*`, `hp3-*`, `l-*`, `c-*`, `gram-*`, `syl-g-*`, ID câu `v-N-exK`).
- Không xoá hay ghi đè bảng `fsrsCards`, `notes`, `bookmarks`, `personalVocab`, `lessonProgress`. Migration phải nằm trong transaction, chạy lại phải cho cùng kết quả.
- Thử nghiệm bằng hồ sơ trình duyệt mới, cổng khác production. Không đụng D1 production hay cấu hình Cloudflare.

## Lệnh

- `npm run dev` (5173). Nếu cần cổng riêng: `node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 43271 --strictPort`.
- `npm run typecheck`, `npm test` (vitest), `npm run test:e2e` (preview cổng 43193), `npm run validate:all`.
- Vitest trên máy này: chạy từ `C:/Users/...` (ổ C viết hoa). Nếu cwd là `c:/...`, cả 69 tệp lỗi "Cannot read properties of undefined (reading 'config')".
- Khi máy bận (dev server, agent khác), test `pins six curricula` trong `offline-v3-packs.test.ts` có thể quá 5 giây (chạy riêng khoảng 1,2 giây): chạy lại riêng tệp đó trước khi coi là lỗi. Worktree của agent nằm trong `.claude/worktrees/`; Vite và ESLint bỏ qua `.claude/`.
- Ghi chú: `npx tsx -e` từng bị treo trên máy này. Dùng Python cho script thống kê dữ liệu.
- Playwright: máy này 16 luồng, mặc định 8 worker làm preview quá tải và sinh lỗi trang trắng giả. Chạy `npx playwright test --workers=2` như CI. Vitest khi máy bận: `npx vitest run --maxWorkers=2`.
- Python trên Windows: đặt `PYTHONIOENCODING=utf-8` trước khi in tiếng Trung.

## HSK 3 theo giáo trình 新HSK教程3 (2026)

- HSK 3 đi theo sách 新HSK教程3 (FLTRP 2026, chủ biên 郭风岚, ISBN 9787521368031): 18 bài `nhsk2026-h3-01..18`, nhánh `feature/hsk3-textbook-2026`. 15 bài `hp3-h3-*` vẫn mở được, ở mục "Lộ trình trước đây" trong `/hsk/3`.
- Dữ kiện sách: `content/textbook-2026/hsk3-book.txt` (tên bài, trang, 63 điểm ngôn ngữ, danh sách từ theo bài, nguồn O/H/C/P/S ghi ở đầu tệp). Chỉ ghi dữ kiện, không chép hội thoại, bài đọc, bài tập của sách. Bài 1 đối chiếu bản xem thử chính thức; bài 2-18 theo hai nguồn phụ khớp nhau (chưa có trang 词语表 174-182). Hai chỗ lệch: bài 11 笔记本/笔记本电脑, bài 18 出国/出发.
- `python scripts/textbook2026/build_hsk3.py` sinh `public/data/curriculum/textbook-2026/hsk3.json` (dạng bài 3.0 + `book`: words có kind new/ext/old/bridge/add, sense, noteVi; names; points có grammarIds/comparisonIds; coverage). Từ sách dùng mà HSK không có: `scripts/textbook2026/add_words.py` ghi `vocab/extra.json` (id `v-110xx`, `curriculumSource: textbook_2026_extension`) và thêm nghĩa sách dạy (v-97-s4, v-326-s3); không thêm vào hskN.json (giữ 5.400).
- Bài HanPath viết cho sách: `content/textbook-2026/hsk3-lessons.txt`, DSL 4.0 thêm `point N:`, `wrong:`, `vs:`, `order:`, `choose:`, `translate:`, `ask:` (cú pháp ở đầu `scripts/textbook2026/compile_lessons.py`). Biên dịch: `python scripts/textbook2026/compile_lessons.py`, ra `curriculum/textbook-2026/lessons/<id>.json` + `index.json`, rồi `finalize.ts --dir=textbook-2026/lessons`. Nhóm từ phải đúng thứ tự từ của sách, tối đa 10; mỗi điểm cần ghi chú và ít nhất 2 câu (cộng câu sổ tay đủ 4). Chạy lại `build_hsk3.py` sau khi đổi nhóm. Đủ 18 bài.
  - `sentence: v-id | 中文 | Việt` là câu dễ cho trang từ (không hiện trong bài; ngân hàng câu coi là câu của từ đó). Dùng khi từ còn dưới 3 câu cơ bản ở lộ trình sách; câu chỉ dùng từ HSK 1-2 và từ sách tới bài đó (tránh từ HSK 3 sách dạy sau: 地方, 可是, 周末, 常常...).
  - Bộ biên dịch dùng `content/v4/segmentation.txt` như ngân hàng câu, đọc tên riêng của sách thành một khối viết hoa, viết `bu` trong bổ ngữ khả năng (听不懂), không chú nghĩa hai chữ của từ ly hợp bị tách (发了两天烧, 下起雨来), và đảo thứ tự lựa chọn của `choose:` (nguồn viết đáp án đúng trước). Vẫn đọc kỹ dòng `check`: 还 huán, 得 děi/dé, 待 dāi phải ghi đè bằng ` || pinyin`. Khung `frame:` và `choose:` chỉ một chỗ trống; tránh chữ Latin (HSK) và ngoặc 《》“” trong câu.
- Ngân hàng câu có lộ trình thứ hai (`TEXTBOOK` trong `build-sentence-bank.ts`): 30 bài HSK 1-2 rồi 18 bài sách. Tệp `sentences/lessons/nhsk2026-*.json`, `vocab/lessons/nhsk2026-*.json`, khoá `textbook2026` trong `lesson-words.json` (khoá `lessons` chỉ có bài hp3). `loadWordSentences(id, level, lessonId)` và `loadVocabForLesson` dùng tệp của bài sách khi đang ở bài đó. Manifest `textbook2026.wordsWithFewerThan3Basic` phải bằng 0 (test `textbook2026.test.ts`). Từ sách thêm (`extra.json`) là từ khi tách câu; ở lộ trình chính chúng tính là đã biết khi mọi chữ đã học. Gói ngoại tuyến HSK 3 có tệp của sách; chỉ mục tìm kiếm có 18 bài (`build_search_index_and_packs.py`). E2E: `tests/e2e/textbook-2026.spec.ts`.
- Bù HSK 1-2: 225 từ (danh sách cũ 300 từ, có 哪儿/那儿/这儿). Bài sách hiện mỗi từ một lần, ở bài đầu tiên dùng nó (`lessons`/`compounds` khoá nhsk trong `background-hsk2.json`), tối đa 8 từ trước rồi "Xem thêm". Trang `/words/background` nhóm theo bài cần (`textbookGroups`), có Biết rồi / Học từ này / Để sau (nhãn `later` trong `customTags`) và thao tác cả nhóm. Không tự đánh dấu, không tự tạo thẻ.
- Thực hành giao tiếp (phần 5 của bài sách, `learn/PairPractice.tsx`): 3-5 tình huống hai người mỗi bài và hướng dẫn làm bài tập theo dạng (`pair`, `picture`, `qa`, `complete`, `fill`, `order`, `read`, `retell`, `grammar`). Nguồn `content/textbook-2026/hsk3-practice.txt` (cú pháp ở đầu `scripts/textbook2026/compile_practice.py`), biên dịch `python scripts/textbook2026/compile_practice.py` ra `curriculum/textbook-2026/practice/<id>.json`.
  - Bộ biên dịch kiểm: 6-12 lượt, có lượt mở và kết, mỗi bài có lượt hỏi lại, tối đa 2 từ lạ mỗi lượt (được chú nghĩa), tình huống 1 dễ nhất, tối đa 2 từ HSK 5-6 mỗi bài, không trùng nhau hay trùng hội thoại của bài. Từ quen: HSK 1-2 trừ từ bù chưa giới thiệu (từ bù tầng 1 coi là quen), cộng từ sách tới bài đó. Vẫn đọc dòng `check`: 得 děi/dé, 觉 jiào trong 睡……觉, 相 xiàng trong 照相, 来 lái trong bổ ngữ khả năng phải ghi đè.
  - Hướng dẫn là bài luyện HanPath, không nhận là bài tập của sách và không ghi số trang, số bài tập khi chưa có trang sách.
  - Tiến độ luyện: `pairScene` và số lần nói từng vai (`pair2A`) trong `lessonProgress.sectionPositions`, không cần migration.
  - Tô ngữ pháp trong lời thoại theo `point_forms` (mẫu có chỗ trống: `……` được qua dấu phẩy, `…` chỉ trong một vế); không tô từ đơn phổ biến (就, 在, 也不). `grammarMarks` trong `PairPractice.tsx` phải khớp `form_hits` trong script.
  - Chạm từ trong lời thoại: nghĩa và pinyin theo chính câu đó. `dict` ghi theo lần xuất hiện: lần đầu dùng khoá là từ; lần sau đọc hoặc nghĩa khác thì khoá `từ#n`, ghi trong `dk` của dòng (`{chỉ số token: khoá}`). Từ ly hợp bị tách (睡……觉) và bổ ngữ 见/到 tách bởi 不/得 (听不见, 得不到; tập `RESULTATIVE`) trỏ về cả từ. Nghĩa chọn bằng dòng nghĩa `v-N-sK` trong `content/v4/homographs.txt`, cùng luật với `glossVi` của ngân hàng câu (sau số từ hay chỉ thị từ thì lấy nghĩa lượng từ trước; gợi ý `-cụm` loại trừ; gợi ý trỏ tới vế sau của nghĩa thì hiện vế đó, như 就 "chỉ"). Chữ đa âm chưa rõ cách đọc là lỗi biên dịch: ghi ` || pinyin`. Nghĩa sách dạy mà dữ liệu thiếu (下次 "sau", 上次 "trước", 回 "trả lời", 看起来/看上去 "trông", 一会儿……一会儿, 从……起) thêm bằng `add_words.py`. Tách từ: `[听看]不|见` (không thành 不见 "biến mất"), `{音乐会}` (không gắn câu hoà nhạc vào 会 "cuộc họp").
  - Luật chọn nghĩa theo vị trí trong câu nằm ở `particle_sense()` của `compile_practice.py` (chỉ cho bài luyện): 的 (của / nối định ngữ / cái… / 是……的 / khẳng định), 呢, 要 (mất / sắp / muốn), 在, 好, 叫 "bảo", 那 đầu câu "vậy thì", 会 "sẽ"/很会 "giỏi", 多 + tính từ hỏi "bao nhiêu" / 多 + động từ "thêm", 上/下 sau danh từ "trên/dưới" (không khi sau nó là danh từ: 下雪), 下次/上个月, 下雨 "rơi", 过得/过十分钟, 对 + người "đối với", 对着, 住 sau 记/站…, 成 sau động từ "thành", 得起 "nổi", V不上 "khớp", X归X, 非……不可, 净是, 倒是, 出事, 那天, 透, 音乐会 (会 danh từ). Bổ ngữ 见/到/开/懂 tách bởi 不/得 và kiểu AAB (散散步, 帮帮忙) trỏ về cả từ. Đổi luật thì biên dịch lại `hsk1`, `hsk2`, `hsk4`, `hsk5`, `hsk6` và bài sách (chạy không tham số), rồi xem `git diff` của các tệp practice: mỗi nghĩa đổi phải đúng với câu của nó.
  - Thêm (2026-12-26): 又A又B "vừa… vừa…"; 跳 khi múa hiện "múa" (dòng trong `homographs.txt`); tách `草地|上`. Câu `order:` chỉ được có đúng một thứ tự đúng, vì máy chấm so cả chuỗi.
  - Dòng nghĩa trong `homographs.txt` dùng chung cho chạm từ và `gl` của ngân hàng câu. Gợi ý quá ngắn dễ khớp nhầm phần khác của bản dịch ("phần" trong "phần trăm", "viên" trong "hội viên", "à" trong "Vậy à?"); khi khớp nhầm thì sửa gợi ý hoặc bản dịch, rồi dựng lại ngân hàng câu. `glossVi`/`gloss_vi` chỉ hiện tiêu đề mục từ khi gợi ý nằm trong tiêu đề (要 "cần" hiện "muốn, cần, gọi").
  - Tránh trong câu luyện: chữ Latin (cỡ L/XL), từ ghép không có trong từ điển (水龙头, 通讯录, 台词: mỗi chữ sẽ hiện nghĩa riêng sai), và ` || pinyin` phải tách âm tiết theo token (`liáng bēi`, không `liángbēi`).
- Thực hành giao tiếp cho lộ trình 3.0 (mọi bài trừ `hp3-h3-*`): nguồn `content/v4/practice/hskN.txt` cùng cú pháp, biên dịch `python scripts/textbook2026/compile_practice.py hskN` ra `curriculum/v4/practice/<id>.json` và `index.json`. HSK 1 và 2: 15 bài, 2 tình huống; HSK 4: 15 bài, 3 tình huống (6/8/10 lượt); HSK 5: 15 bài, HSK 6: 20 bài, 2 tình huống (6-7 và 10 lượt); mỗi bài 2 hướng dẫn. Số lượt theo cấp ở `TURNS`; từ quen là từ của mọi bài hp3 tới bài đó; mỗi tình huống dùng ít nhất 3 từ của bài; không trùng hội thoại 4.0 của bài. Chủ đề theo cấp: HSK 1 hỏi đáp ngắn, HSK 2 đời sống, HSK 4 lý do và lựa chọn, HSK 5 ý kiến, kể chuyện, học và làm, HSK 6 thảo luận và lập luận. Test: `tests/unit/practice-v4.test.ts`, `tests/e2e/practice-v4.spec.ts`. Tên năm phần của bài: `stepTitles` trong `lessonSteps.ts`.
- Mục lục các cấp không theo sách ghi "Theo đề cương HSK 3.0" và lý do chưa theo sách (`syllabusNote` trong `CurriculumCatalog.tsx`).
- Giao diện: `curriculumV3/TextbookParts.tsx` (mọi điểm ngữ pháp của bài, bài tập, tên riêng, dòng nguồn); `CourseLesson` nhận ra bài sách qua `lesson.book`. `/words/hsk3-not-in-book`: 48 từ HSK 3 sách không dạy. Trang đầu, `focusLesson.ts` ưu tiên bài sách ở cấp 3.
- Các cấp khác (kiểm 2026-12-25), giữ lộ trình 3.0 hiện có:
  - 新HSK教程1 (15 bài, 300 từ, 40 điểm) và 新HSK教程2 (15 bài) mới có một phần mục lục, chưa có danh sách từ theo bài.
  - 新HSK教程4 có 20 bài: 4上 bài 1-10, ISBN 9787521374445; 4下 bài 11-20, ISBN 9787521374452. Xuất bản 2026-09. Mục lục có trên yuntaigo.com của FLTRP, nhưng chưa có 词语表.
  - Chưa thấy 新HSK教程5 và 6.
  - Chỉ dựng bài theo sách khi có danh sách từ theo bài, lấy từ trang sách hoặc từ hai nguồn khớp nhau.
- Bù HSK 1-2 đã kiểm lại (2026-12-25): 225 từ đúng bằng phần HSK 3.0 cấp 1-2 không có trong danh sách 2010 (`content/v4/hsk2-2010-levels-1-2.txt`, 300 từ); cả 225 đủ mẹo nhớ, cấu tạo, cách dùng, cụm từ và ít nhất 3 câu cơ bản. Không thêm, không bớt.

## Soạn bài 4.0

1. `python scripts/v4/lesson_brief.py hp3-hN-NN` xem từ, ngữ pháp và cảnh của bài 3.0.
2. Viết `content/v4/hskN.txt` (DSL: `=== id`, `grammar:`, `note:`, `group auto`, `dialogue: Tiêu đề | bối cảnh` với dòng `Người: 中文 | Việt`, `reading: Tiêu đề`, `reflex:`, `frame:`). Ghi đè pinyin bằng ` || pinyin` khi cần.
3. `python scripts/v4/compile_overlays.py hskN`: sửa mọi dòng ALIGN/ERROR, đọc kỹ dòng "check" (chữ đa âm). Từ đọc sai thì thêm vào bảng `EXTRA` trong script. Biến điệu 一/不 do `scripts/v4/finalize.ts` xử lý.
4. `python scripts/v4/crosscheck_pinyin.py hp3-hN` đối chiếu pypinyin. pypinyin cũng sai (地 de, 得 děi, 长 cháng...), nên chỉ coi là gợi ý.
5. `node scripts/build-sentence-bank.ts`, rồi `npx vitest run tests/unit/learning-v4.test.ts tests/unit/pinyin-sandhi.test.ts`. Lệnh build in số từ thiếu câu cơ bản và `authoredProblems`; cả hai phải bằng 0.
- Sửa dữ liệu từ bằng script có điều kiện, chạy lại không đổi gì: `fix_compound_segments.py` (phần cấu tạo phải là chữ giản thể của chính từ đó), `fix_history_tips.py` (mẹo nhớ không được nói sai cấu tạo chữ), `add_hanviet_warnings.py` (chỉ điền ô trống, ghi cả `hsk-all.json`), `fix_core_entries.py`, `fix_core_hanzi.py`, `add_sense_examples.py` (từ HSK 3 của sách, từ bù, từ khó; `audit_core_words.py` đối chiếu CC-CEDICT), `fix_upper_vocab.py` (HSK 4-6 mặc định, `--levels=` cho cấp khác). `vocab/hsk-all.json` là một dòng: hai nhánh cùng sửa thì giữ một bên rồi chạy lại script của bên kia. Sau đó chạy lại `build-sentence-bank.ts` và `build_families.py`.
- Lỗi pinyin lan khắp dữ liệu (ví dụ 变得 biàn de, phó từ 大都 dàdōu): sửa bằng script có điều kiện như `scripts/v4/fix_known_pinyin.py` (giữ định dạng JSON, chạy lại không đổi gì), rồi dựng lại truyện (`node scripts/build-stories-v3.mjs`, gói đặt tên theo hash, xoá gói cũ bằng `git rm`) và chỉ mục tìm kiếm (`python scripts/build_search_index_and_packs.py`).
- Không viết câu chỉ để đủ số lượng; tránh "……" và 嗯 trong dòng thoại (pinyin lệch khoảng trắng).

## Quy chuẩn học liệu tiếng Trung

- Tách bốn thứ: cấu tạo chữ hiện đại, nguồn gốc lịch sử (phải có nguồn), cách hình vị tạo nghĩa từ, mẹo liên tưởng (ghi rõ là mẹo).
- Không tách nghĩa gượng ép từ vay mượn, thành ngữ, từ không suy được nghĩa (东西, 沙发...).
- Pinyin: thống nhất biến điệu 一/不. Dữ liệu hiện trộn lẫn, ví dụ `bù` trước thanh 4 xuất hiện khoảng 391 lần, `yī bēi`. Thanh nhẹ đúng. Tên riêng viết hoa.
- Câu ví dụ phải đúng cấp: câu đầu tiên của từ chỉ nên dùng từ cùng cấp trở xuống.
- Đánh dấu bẫy Hán Việt (`hanVietWarning`). Hiện có 48/5.400 từ (thêm 手段, 表情, 地道, 爱人, 困难...), còn thiếu nhiều.
- Không ghi "đã được bản ngữ thẩm định" khi chưa có người thật duyệt.

## Mở file nào cho việc gì

- Sửa luồng học từ: `CourseLesson.tsx`, `ChapterReferences.tsx`, `curriculumV3.ts`.
- Ngữ pháp: `src/ui/components/grammar/`, `GrammarAcademyPage.tsx`, `grammar/handbook-*.json`.
- Ôn tập: `src/domain/fsrs/`, `DailyReviewPage.tsx`, `reader/save.ts`.
- Đọc/truyện: `InteractiveReader.tsx`, `StoryLibraryPage.tsx`, `src/infrastructure/data/storyV3.ts`.
- Nhật ký khảo sát và bước tiếp theo: `.ai-local/work.log`.
