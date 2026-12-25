# HanPath | 汉语之路

Ứng dụng học tiếng Trung cá nhân cho người Việt, HSK 1 đến 6. Chạy trong trình duyệt; tiến độ, thẻ ôn và ghi chú lưu trên máy (IndexedDB) và dùng được khi không có mạng (PWA).

Bản đang chạy: https://hanpath.hanpath.workers.dev

## Lộ trình

| Cấp | Theo | Bài | Thực hành giao tiếp |
|---|---|---|---|
| HSK 1 | đề cương HSK 3.0 | 15 | 30 tình huống, 30 hướng dẫn |
| HSK 2 | đề cương HSK 3.0 | 15 | 30 tình huống, 30 hướng dẫn |
| HSK 3 | giáo trình 新HSK教程3 (2026) | 18 (15 bài cũ vẫn mở trong mục lục) | 72 tình huống, 54 hướng dẫn |
| HSK 4 | đề cương HSK 3.0 | 15 | 45 tình huống, 30 hướng dẫn |
| HSK 5 | đề cương HSK 3.0 | 15 | 30 tình huống, 30 hướng dẫn |
| HSK 6 | đề cương HSK 3.0 | 20 | 40 tình huống, 40 hướng dẫn |

- Mỗi bài có năm phần: từ mới, ngữ pháp, hội thoại, bài đọc, thực hành giao tiếp. Phần thực hành cho đọc cả hai vai hoặc tự nói một vai; chạm vào một từ để xem cách đọc và nghĩa của từ đó trong chính câu ấy.
- Người đã học HSK 2 theo chuẩn cũ (2010) chọn một lần ở trang đầu và bắt đầu từ HSK 3. 225 từ HSK 1-2 chuẩn mới mà danh sách cũ không có được nhắc ở bài cần dùng; danh sách đủ ở `/words/background`. Ứng dụng không tự đánh dấu từ là đã biết.
- Ôn tập FSRS ở `/review`. "Xong nhóm này" tạo một thẻ cho mỗi từ chưa có thẻ và không ghi đè thẻ cũ; lưu từ khi đọc hoặc khi tra từ điển cũng chỉ tạo một thẻ nghĩa.
- Dữ liệu: 5.400 từ, 1.940 chữ Hán, 571 mục ngữ pháp, câu ví dụ có pinyin và nghĩa tiếng Việt.
- Giao diện: chữ Hán là phần nổi bật nhất (mỗi chữ trong một ô điền cách), pinyin, Hán Việt và nghĩa tách cấp rõ; trang đầu đưa thẳng vào bài đang học; có chế độ sáng và tối.

## Nguồn và mức thẩm định

- HSK 3 đi theo thứ tự bài, từ mới và điểm ngữ pháp của 新HSK教程3 (FLTRP 2026). Bài 1 đối chiếu bản xem thử chính thức; bài 2-18 theo hai nguồn phụ khớp nhau; chưa có các trang 词语表 174-182. Ứng dụng không chép hội thoại, bài đọc hay bài tập của sách.
- HSK 1, 2 và 4 có sách 新HSK教程 nhưng chưa có danh sách từ theo bài đủ tin cậy; HSK 5 và 6 chưa có sách (kiểm ngày 25/12/2026). Các cấp này chia bài theo đề cương HSK 3.0.
- Hội thoại, bài đọc, tình huống thực hành và hướng dẫn do Claude (AI) soạn, kiểm bằng script. Chưa có người bản ngữ duyệt. Cách đọc và nghĩa khi chạm từ được chọn tự động theo ngữ cảnh nên vẫn có thể sai.

## Chạy và kiểm tra

Cần Node.js 20 trở lên; Python 3.10 trở lên cho các script dữ liệu.

```bash
npm install
npm run dev               # http://localhost:5173
npm run typecheck
npm run lint
npm run validate:all      # validators + vitest
npm run build
npx playwright test --workers=2
```

Soạn và biên dịch học liệu: xem `CLAUDE.md`.

## Sao lưu và chuyển máy

Dữ liệu học nằm trong trình duyệt của từng máy. Để chuyển sang máy khác: `/settings` → xuất tệp `.hanpath.json`, rồi khôi phục tệp đó ở máy mới. Khôi phục thay toàn bộ dữ liệu trên máy, nên ứng dụng cho xem tệp có gì và hỏi lại trước khi thay.

## Cập nhật

Khi có bản mới, ứng dụng tự chuyển sang bản đó lúc có mạng và báo một dòng ngắn. Nếu đang gõ dở (ghi chú, câu trả lời), cửa sổ đó chờ đến khi phần đang gõ được gửi hoặc xoá. Ngày dựng và mã commit của bản đang chạy nằm ở `/settings`, kèm nút kiểm tra bản mới.

## Triển khai

Cloudflare Worker `hanpath`, chỉ phục vụ tệp tĩnh. Sau khi CI xanh: `npm run build` rồi `npx wrangler deploy`. Quay lại bản trước: `npx wrangler deployments list` và `npx wrangler rollback <version-id>`; rollback không đụng đến dữ liệu học trên máy người dùng.

## Giới hạn

- Giọng đọc dùng Web Speech của trình duyệt, không có audio thu sẵn; máy không có giọng tiếng Trung thì không đọc được.
- Máy chủ AI trong `server/` chỉ chạy trên máy cá nhân, không có trên bản cloud.
- Giấy phép dữ liệu và hình ảnh: `DATA_LICENSES.md`, `IMAGE_CREDITS.md`, thư mục `public/licenses/`.
