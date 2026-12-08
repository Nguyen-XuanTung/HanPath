# HanPath: Bao cao nghiem thu tai cau truc toan dien tu vung, chu Han & chuong trinh HSK 1-6 (VC01-VC20)

## 1. Tong quan du an va Tieu chuan giam dinh

Tai lieu nay tong hop ket qua tai cau truc toan dien he thong tu vung, chu Han, ho chu, ho tu va giao trinh 6 cap HSK 1-6 cho du an **HanPath** theo chuan **HSK 3.0 (ban hanh 11/2025, hieu luc 07/2026)** (`syllabusStandard: "hsk-3.0-2025-11"`), khong xay dung he thong V2 song song ma nang cap truc tiep Vocabulary Academy, Hanzi Lab, Lesson Player, Dexie v4, Grammar Academy, Search va Cẩm nang A4 PDF hien co.

### Minh bach phuong phap kiem dinh & gioi han ky thuat
- **Trang thai kiem dinh du lieu (`verificationStatus`)**: Toan bo du lieu su dung nhan trung thuc `"source_verified"` (doi chieu 100% danh muc tu vung, chu Han va thanh phan goc voi de cuong HSK 3.0, Unihan/MakeMeAHanzi, CEDICT) hoac `"automated_checked"` (kiem dinh bang Python/Zod/Quality Gate va kiem toan doc lap AI); **khong** su dung nhan gia `"human_reviewed"`.
- **Am thanh (Audio / TTS)**: Toan bo nut nghe trong tu vung, chu Han va bai nghe bai hoc dung cong nghe giong tong hop trinh duyet Web Speech (`audioType: "tts"`), khong gan nhan phong thu tu nhien.
- **Kiem thu giao dien Responsive**: Duoc kiem chung tren trinh duyet Chromium gia lap kich thuoc man hinh desktop (`1280px`) va thiet bi di dong (`320px`, `375px`, `390px`, `430px`) ca giao dien sang va toi (`data-theme="dark"`), khong phai do dac tren phan cung iPhone/Android vat ly.
- **Thong ke cau vi du doc lap**: Bao cao tach bach ro `vocabExampleLinks` va `uniqueVocabExampleSentences` (`16.200` / `16.200`, ty le trung lap `0%`).

---

## 2. Bang chi so toan dien theo tung cap HSK 1-6

Nguon so lieu: `public/data/curriculum/coverage-manifest.json`, `public/data/hanzi/hsk-all.json`, `public/data/hanzi/component-families.json`, `public/data/vocab/word-families.json`.

| Chi so | HSK 1 | HSK 2 | HSK 3 | HSK 4 | HSK 5 | HSK 6 | Tong cong HSK 1-6 |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Tu vung moi (CTI 11/2025) | 300 | 200 | 500 | 1.000 | 1.600 | 1.800 | **5.400** |
| Tu vung tich luy | 300 | 500 | 1.000 | 2.000 | 3.600 | 5.400 | **5.400** |
| Chu Han nhan dien moi | 246 | 125 | 284 | 441 | 431 | 413 | **1.940** |
| Chu Han viet tay moi | 0 | 100 | 150 | 150 | 150 | 150 | **700** |
| Diem ngu phap tich hop | 99 | 104 | 134 | 108 | 75 | 51 | **571** |
| Bai hoc chu de cot loi | 25 | 15 | 28 | 48 | 70 | 72 | **258** |
| So tu/bai cot loi (min/avg/max) | 10 / 12,0 / 14 | 12 / 13,33 / 15 | 15 / 17,86 / 20 | 18 / 20,83 / 24 | 20 / 22,86 / 26 | 22 / 25,0 / 27 | **10 - 27** |
| Bai on tich luy & Chuyen tiep | 5 | 4 | 5 | 7 | 8 | 8 | **37** |
| Tong don vi hoc (`totalUnits`) | 30 | 19 | 33 | 55 | 78 | 80 | **295** |
| Hoi thoai tinh huong (`dialogues`) | 60 | 38 | 66 | 110 | 156 | 160 | **590** |
| Muc luyen nghe (`listeningItems`) | 149 | 95 | 165 | 276 | 388 | 400 | **1.473** |
| Cau hoi Speaking (`speakingQuestions`) | 200 | 129 | 224 | 374 | 530 | 545 | **2.002** |
| Doan doc sau bai (`readingPassages`) | 30 | 19 | 33 | 55 | 78 | 80 | **295** |
| Do dai bai doc (min/avg/max CJK) | 80 / 102,0 / 118 | 150 / 168,8 / 230 | 233 / 267,6 / 316 | 331 / 404,1 / 460 | 437 / 557,3 / 665 | 610 / 717,7 / 864 | **80 - 864 CJK** |
| Bai tap viet (`writingTasks`) | 60 | 38 | 66 | 110 | 156 | 160 | **590** |
| `vocabExampleLinks` | 900 | 600 | 1.500 | 3.000 | 4.800 | 5.400 | **16.200** |
| `uniqueVocabExampleSentences` | 900 | 600 | 1.500 | 3.000 | 4.800 | 5.400 | **16.200** |

### Phan bo Tu vung & Phan tich Chu Han / Mang luoi
- **Doi chieu HSK 2.0 (2012) qua `legacyHsk2Level`**: Chi muc tach biet giua chuong trinh moi HSK 3.0 (`new_in_hsk30`) va bac tuong ung cua HSK 2.0; phan biet ro `hsk_core` (5.400 muc tu) voi tu bo tro giao tiep trong bai doc (`supplementVocabNotes`), du lieu Discovery/Story (`3.631` chu CJK doc lap, `1.697` chu ngoai pham vi HSK 1-6), va so tay ca nhan (`IndexedDB`).
- **Tu dong hinh (`homograph_audit`)**: **64** hinh chu gian the trung nhau (**130** muc tu) deu da duoc gan `homographIndex` tuan tu (`1, 2, ...`) va phan biet nghia, Pinyin, tu loai rieng biet (`本`, `别`, `会`, `只`, `两`, `喂`, `为`, `中`, `调`, `露`...).
- **Phan tich 1.940 chu Han (`public/data/hanzi/hsk-all.json`)**:
  - `etymologyConfidence`: `verified_source`: **1.049** | `modern_structure_only`: **839** | `uncertain`: **52**.
  - `mnemonicKind`: `component_association`: **1.053** | `visual_story`: **626** | `phonetic_bridge`: **258** | `none`: **3** (`一`, v.v. khong ep tao meo).
  - `structureType`: `left_right` (1.028), `top_bottom` (536), `top_left_enclosure` (98), `overlay` (84), `bottom_left_enclosure` (66), `single` (58), `top_enclosure` (29), `top_mid_bottom` (19), `full_enclosure` (14), `left_mid_right` (4), `left_enclosure` (4).
  - Tach bach bo thu tra cuu (`radical`), thanh phan ket cau (`structural`), goi nghia (`semantic`), goi am (`phonetic`), nguon goc co chung cu vs meo lien tuong phi lich su, kem luu meo ghi nho rieng cua nguoi hoc trong IndexedDB.
- **Mang luoi Ho chu & Ho tu**:
  - `public/data/hanzi/component-families.json`: **268** ho thanh phan (**241** nhom thanh phu / phonetic bao gom nhom kinh dien `青`, `马`, `包`, `工`...; **27** nhom bo thu / nghia semantic).
  - `public/data/vocab/word-families.json`: **239** ho tu vung lien ket **1.636** muc tu theo hinh vi chung & mang luoi ngu nghia.

---

## 3. Nang cap kien truc he thong & Giao dien (VC15-VC17)

- **Dexie v4 & Di chuyen an toan (`src/db/hanpathDb.ts`, `src/domain/sync/curriculumMigration.ts`)**:
  - Them bang `personalVocab` (danh dau tu kho, uu tien hoc truoc, meo nho ca nhan, ghi chu va cau tu dat) va giu nguyen hoan toan du lieu cu.
  - `migrateLegacyLessonProgress` chuyen doi an toan cac ban ghi tien do lo trinh cu `l-*` sang bai hoc chu de `c-*` ma khong xoa ban ghi `l-*` goc trong IndexedDB.
  - Tich hop `backup.ts` va `backupMerge.ts` bao toan toan bo `personalVocab` va tien do khi xuat/nhap tep `.hanpath.json` hoac dong bo D1.
- **Tai du lieu phan manh & Gioi han Cloudflare Workers (`vocabLoader.ts`, `lessonLoader.ts`, `hanziLoader.ts`)**:
  - Tach du lieu nang ra tung cap `public/data/vocab/hsk1..6.json` (`1,60 - 10,59 MiB`) va `public/data/lessons/hsk1..6.json` (`1,95 - 9,68 MiB`), giu Slim Index `vocab/hsk-all.json` (`13,18 MiB`) va `lessons.json` (`10,57 MiB`) duoi nguong gioi han Workbox `15 MiB`.
  - Cap nhat `DictionaryPage.tsx` va `GlobalDictionaryDrawer.tsx` nap dong ho so chi tiet khi nguoi hoc chon tu.
- **Nang cap UI hien co**:
  - **Học viện từ vựng (`VocabularyAcademyPage.tsx`)**: Thiet ke 2 tang (Hieu nhanh + Mo rong 5 tab: *Chữ Hán & Từ ghép*, *Cách dùng*, *Ví dụ*, *Họ từ & Liên quan*, *Sổ tay cá nhân*), phan tich ghep tu khong cong co hoc (`东西`, `小心`, `马虎`), loc theo `Họ từ (239)` và `Sổ tay cá nhân`.
  - **Phòng luyện chữ Hán (`HanziLabPage.tsx` & `CharacterBreakdownView.tsx`)**: So do tach thanh phan co mau vai tro (`Gợi nghĩa`, `Gợi âm`, `Bộ thủ tra cứu`, `Thành phần kết cấu`), tach khung `Phân tích cấu tạo` va `Mẹo liên tưởng ghi nhớ` kem nut tao/sua meo rieng.
  - **Trình học bài 10 phần (`LessonPlayerPage.tsx`)**: 3 che do hoc (*Học đầy đủ (10 phần)*, *Học nhanh*, *Ôn tập kiến thức yếu*), nhay tu do giua 10 phan, on nhanh kien thuc cu, hoi thoai, nghe hieu, noi theo khung bien tau + bai mau don gian/mo rong, doc doan van co *Just Read*, viet co danh gia `targetWords`, bai tap phan hoi sua loi va lien ket truot 571 diem Grammar Academy.
  - **In Cẩm nang PDF A4 (`PrintableWorkbookPage.tsx`, `pdfWorkbookGenerator.ts`)**: Bo sung xuat Cam nang bai hoc / cap HSK ben canh 12 loai phieu bai tap 2 mat (`WORKSHEET_TYPES.length === 12`).
  - **Co lap phong thi (`ExamCenterPage.tsx`)**: Giu nguyen nguyen tac khong hien thi meo nho, Pinyin hoac goi y trong luc dang lam de thi thu va de danh gia doc lap.

---

## 4. Kiem toan doc lap & Khac phuc VC18

Hai kiem toan vien doc lap (`Independent HSK 1-6 Curriculum Auditor` va `HSK 1-6 Lessons Pedagogy Auditor`) da kiem tra mau phan tang toan bo 6 cap HSK (`25` chu Han, `6` ho chu + `6` ho tu, `37` tu vựng, `12` bai hoc/on tap). Tu cac phat hien diem, he thong da quet toan cuc toan bo `1.940` chu Han, `5.400` tu vung, `268` ho chu va `295` don vi bai học va khac phuc triet de:

1. **Chu Han (`hanzi_seeds.json` + 72 tep cache)**: Sua chu phon the sai cho 21 chu (`附->附`, `碍->礙`, `参->參`, `实->實`, `历->歷`, `厨->廚`, `尔->爾`, `价->價`, `剧->劇`...), bo sung 56 am Han Viet con thieu (`请 -> thỉnh`, `睛 -> tinh`, `跑 -> bào`...), dien `modernSenseNoteVi` thieu cho `林` va `睛`, chuan hoa `mnemonicKind`/`etymologyType`/`viMeaning` cho `清`, `青`, `果`, `困`.
2. **Ho chu (`component-families.json`)**: Loai bo `经`, `轻`, `径` khoi nhom `工` (`cf-phon-5de5`) kem chu thich gian the `巠 -> 圣`, sua `basePinyin` cua ho `尧` (`cf-phon-5c27`) tu `shāo` thanh `yáo` va thay vi du don am `浇` thanh `浇花`.
3. **Tu vung (`baseline_vocab_meta.json` + 177 tep batch)**: Sua chu phon the cho `v-287 只` (`秖 -> 隻`), cap nhat `homographIndex` cho toan bo 64 cap tu dong hinh (`81` muc duoc bo sung), tinh lai `pinyinNumbered` day du dau thanh tung am tiet cho **4.301** tu da am tiet (`dian4nao3`, `huo3che1`, `tu2shu1guan3`...), chuan hoa 565 dau phay ASCII thanh `，`, sua dau nhay Pinyin va bien dieu `一` + cau dien dat Tieng Viet/Trung (`v-36`, `v-201`, `v-898`, `v-975`, `v-4483`).
4. **295 Don vi bai hoc (`239` tep duoc cap nhat)**: Giai ma toan bo `70` ma `v-*` tho trong `writingSection.targetWords`, sua `19` bo `optionsMeta` doc hieu bi hoan doi/dut chuoi (gom `c-1-bridge`, `c-3-bridge`, `c-3-28`), xoa `28` chuoi tieng Viet ro ri trong `listening.optionsMeta.pinyin` (`c-5-27`, `c-5-bridge`), chuan hoa `19` bai tap chon cau dung trat tu tu sang `multiple_choice`, dong bo `353` nhan `wordHskLevel` trong `supplementVocabNotes` theo de cuong CTI, bo sung chu giai tu vuot cap (`光临`, `夸奖`, `一路顺风`, `旅途`) va sua cac loi chinh ta (`夏雨 -> 下雨`, `chuyển折`, `bǐng -> bìng`, `línwēibúluan -> línwēibúluàn`, `点一个鱼和肉`...).

---

## 5. Ket qua kiem dinh, kiem thu va dong goi san pham (Build Audit)

- **`npm run lint`**: 0 loi ESLint (1 canh bao nho pre-existing tai `DictionaryPage.tsx`).
- **`npm run validate:all`**: Dat 100% exit code 0:
  - `tsc --noEmit`: 0 loi TypeScript.
  - `validate:no-slop`: **213** tep kiem tra, **0** em/en dash, **0** emoji, **0** tieng Viet khong dau.
  - `validate:content` (Zod): **47** tep du lieu hop le 100%.
  - `validate:pinyin`: Doi chieu **82.833** cau tieng Trung va Pinyin, **0** loi.
  - `validate:annotations`: Toan bo **19** bo du lieu dat 100%.
  - `validate:discovery`, `validate:quality-gate`, `validate:grammar` (571 ngu phap, 131 so sanh, 361 SVG), `validate:vc` (`0` errors), `validate:assets` (**3.815** tai nguyen SVG hop le): tat ca dat 100%.
  - **Vitest (`npm test`)**: **33/33** tep kiem thu dat (**94/94** tests pass).
- **Playwright E2E (`npx playwright test --workers=2`)**: **22/22** tests pass tren Chromium (`grammar-academy.spec.ts`, `corrective-feedback.spec.ts`, `hanpath.spec.ts`, `mobile-pwa-cloud.spec.ts`, `playbook-discovery-ux.spec.ts`, `visual-learning.spec.ts` va `vocab-curriculum.spec.ts`), xac minh:
  - Dung so don vi `30 / 19 / 33 / 55 / 78 / 80` (= `295`) tren `/hsk/1` den `/hsk/6`.
  - Di chuyen an toan `l-2-01 -> c-2-01` bao toan ban ghi goc `l-2-01` trong IndexedDB.
  - 3 che do hoc, 10 phan Lesson Player, luu meo ca nhan o Hanzi Lab va Vocabulary Academy qua `reload`, co lap gợi ý khi lam de thi thu `/exams`.
  - Khong tran ngang (`scrollWidth - clientWidth <= 2px`) o `320px`, `375px`, `390px`, `430px`, `1280px` tren ca Light va Dark theme.
- **Production Build (`npm run build`)**:
  - Tong so tep trong `dist/`: **3.996** tep (< gioi han `20.000` cua Cloudflare Workers).
  - Service Worker: `dist/sw.js` ton tai (`6.725` bytes), Workbox precache `91` muc (`2.688,01 KiB`).
  - Tep lon nhat trong `dist/`: `data/discovery/stories-short.json` = **13,49 MiB** (`14.141.846` bytes); tiep theo la `data/vocab/hsk-all.json` = **13,18 MiB** (`13.821.322` bytes), `data/exam-pool.json` = **11,34 MiB**, `data/vocab/hsk6.json` = **10,59 MiB**, `data/lessons.json` = **10,57 MiB**, `data/lessons/hsk6.json` = **9,68 MiB** (< gioi han `14,5 MiB`).

## 6. Trien khai Production (Cloudflare Workers)
- Muc tieu trien khai: `https://hanpath.hanpath.workers.dev/` (`npx wrangler deploy` thuc hien ngay sau buoc dong goi va luu commit Git).
