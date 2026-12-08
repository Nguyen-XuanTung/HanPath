# Giáo trình HanPath 3.0

Tài liệu thiết kế trên nhánh feature/hanpath-3.0. Bảng dưới là mục tiêu biên tập, không phải số liệu sản phẩm đã triển khai. Hai yêu cầu ngày 09/12/2026 giờ Việt Nam dùng chung một chương trình, một Reader và một sổ tay.

## Mốc đối chiếu

Tại 2bd19bb, 295 đơn vị VC gồm 258 bài chính, 31 bài ôn và 6 cầu nối. Danh mục nguồn hsk-3.0-2025-11 có 5.400 ID từ; các bài VC phủ 1.940 chữ Hán và 571 điểm ngữ pháp biên soạn. Không nhầm 571 điểm này với 452 mục đề cương ngữ pháp gốc. Giữ 300 ID bài legacy và 295 ID VC để mở lại liên kết cũ. Không tái sinh hồ sơ từ và chữ đã đạt chuẩn.

| Cấp | Bài chính | Từ giới thiệu lần đầu | Cách chia danh mục |
| --- | ---: | ---: | --- |
| HSK 1 | 15 | 300 | 20 từ/bài nếu chủ đề phù hợp |
| HSK 2 | 15 | 200 | trung bình 13 đến 14 từ |
| HSK 3 | 15 | 500 | trung bình 33 đến 34 từ |
| HSK 4 | 15 | 1.000 | trung bình 66 đến 67 từ |
| HSK 5 | 15 | 1.600 | trung bình 106 đến 107 từ |
| HSK 6 | 20 | 1.800 | trung bình 90 từ |
| Tổng | 95 | 5.400 | ưu tiên mạch chủ đề, không cắt theo số thứ tự |

## Bản đồ 95 bài

Mỗi mục dưới đây là một bài có mục tiêu giao tiếp. Số thứ tự trong từng cấp tạo ID ổn định. Tác giả có thể tinh chỉnh tiêu đề sau khi đối chiếu từ thực; đổi vị trí hoặc ID cần được ghi trong mapping.

### HSK 1: tự giới thiệu và sinh hoạt

1. Chào một người bạn mới
2. Giới thiệu tên và quê
3. Nhận diện đồ dùng trong lớp
4. Nói về người thân
5. Hẹn nhau theo ngày và giờ
6. Kể một buổi sáng
7. Chọn đồ ăn sáng
8. Gọi món cho hai người
9. Hỏi giá và số lượng
10. Tìm đường về nhà
11. Chọn cách đi đến trường
12. Chọn quần áo theo thời tiết
13. Kể việc đang làm
14. Rủ bạn cùng đi chơi
15. Đón khách đến thăm nhà

### HSK 2: tự xoay xở trong thành phố

1. Hẹn lại khi đến muộn
2. Hỏi cửa ra ở ga tàu
3. Thuê xe cho một buổi
4. Chọn mua món quà
5. Đổi chiếc áo không vừa
6. Mô tả căn phòng muốn thuê
7. Sắp xếp một buổi dọn nhà
8. Kể lại ngày cuối tuần
9. Gọi điện hỏi thăm
10. Đăng ký lớp thể thao
11. Nói mình đang khó chịu ở đâu
12. Xin nghỉ một buổi học
13. Xem thực đơn và chia phần
14. So sánh hai địa điểm gặp
15. Lên lịch một ngày tham quan

### HSK 3: giải quyết việc thường gặp

1. Làm quen bạn cùng phòng
2. Lập thời khóa biểu mới
3. Chọn một câu lạc bộ
4. Mô tả thói quen và thay đổi
5. Đặt vé cho chuyến đi
6. Nhận phòng khách sạn
7. Giải thích khi lạc đường
8. Tìm lại đồ thất lạc
9. Gọi món và dặn dị ứng
10. Xin tư vấn ở cửa hàng
11. Hẹn khám và mô tả triệu chứng
12. Đề nghị đổi ca làm
13. Lập kế hoạch học theo nhóm
14. Thuật lại một việc bất ngờ
15. Viết lời mời và đáp lễ

### HSK 4: giải thích lựa chọn và thương lượng

1. Phỏng vấn xin việc lần đầu
2. Trình bày kinh nghiệm học tập
3. Phân công công việc trong nhóm
4. Thương lượng hạn nộp
5. Đọc thông báo và hỏi lại
6. So sánh hai hợp đồng thuê nhà
7. Báo hỏng và hẹn thợ sửa
8. Đổi kế hoạch khi tàu trễ
9. Lập ngân sách chuyến đi
10. Viết phản hồi cho dịch vụ
11. Giải quyết hiểu lầm với bạn
12. Điều chỉnh lịch sinh hoạt
13. Giới thiệu phong tục gia đình
14. Đưa lời khuyên có lý do
15. Trình bày một đề xuất nhỏ

### HSK 5: phân tích và bảo vệ quan điểm

1. Chọn môi trường học phù hợp
2. So sánh hai hướng nghề
3. Trình bày kết quả khảo sát
4. Phân tích một quyết định của nhóm
5. Phản hồi góp ý khó nghe
6. Đàm phán điều khoản hợp tác
7. Xác minh một thông tin trên mạng
8. Viết tóm tắt cho độc giả mới
9. So sánh thói quen tiêu dùng
10. Giải thích một hiện tượng tự nhiên
11. Thảo luận công nghệ trong học tập
12. Phỏng vấn về ký ức địa phương
13. Đọc truyện và nhận xét nhân vật
14. Tranh luận về một dự án môi trường
15. Thuyết trình giải pháp có dẫn chứng

### HSK 6: lập luận, sắc thái và tổng hợp

1. Xây dựng giả thuyết từ một hiện tượng
2. Phân biệt bằng chứng và suy diễn
3. Trình bày giới hạn của một nghiên cứu
4. Tóm lược hai nguồn trái chiều
5. Chủ trì phiên thảo luận
6. Thương lượng khi lợi ích mâu thuẫn
7. Phân tích cách một bản tin đặt vấn đề
8. Biên tập bài bình luận cho độc giả mới
9. Bàn về công nghệ và quyền riêng tư
10. Đánh giá một mô hình giáo dục
11. Giải thích sự thay đổi của đô thị
12. So sánh hai chính sách văn hóa
13. Kể lịch sử từ hai điểm nhìn
14. Phân tích ẩn ý trong hội thoại
15. Đọc truyện trinh thám và xét lời khai
16. Bình nhân vật trước lựa chọn khó
17. Viết đề cương nghiên cứu
18. Phản biện giải pháp kinh tế
19. Điều phối một cuộc tranh luận công khai
20. Bảo vệ đề xuất và trả lời chất vấn

## Hợp đồng dữ liệu và tiến độ

Đặt dữ liệu mới trong public/data/curriculum/v3/. Mỗi tác giả sở hữu duy nhất hskN.json của cấp được giao. Tệp chứa đối tượng {version: 3, level, lessons}. Mỗi bài có id dạng hp3-hN-NN, level, ordinal, titleVi, titleZh, goalVi, newVocabIds, hanziIds, grammarIds, sourceUnitIds và sections. Mỗi phần gồm kind, id, titleVi, references và nội dung biên tập; năm kind là vocabulary, grammar, speaking, readingListening, practice. references giữ ID học liệu thực, không cắt dán toàn bộ bài VC. Đọc/nghe truy xuất đoạn; Speaking có lượt lời và câu hỏi; bài thực hành có đáp án/phản hồi. Mỗi câu hay hoạt động phải phục vụ mục tiêu giao tiếp của bài. Cấp cao có phiên 10 đến 15 từ, lưu riêng mục và vị trí, không biến phiên thành bài mới.

Integrator duy nhất sinh index.json nhẹ để điều hướng, legacy-map.json để chuyển tuyến và báo cáo đối soát. Mỗi từ chính thức xuất hiện đúng một lần trong newVocabIds, nhưng có thể ôn nhiều lần; không dùng các khoảng số để thay cho phân loại chủ đề. Đối soát tập ID nguồn với union từng trường, kiểm tra trùng, thiếu, sai HSK và tham chiếu rỗng. Chữ và ngữ pháp có thể xuất hiện lại giữa các bài. Một độc giả tiếng Trung độc lập phải đánh giá độ tự nhiên, không chỉ đếm ID. Từ nguyên, vai trò gợi âm/gợi nghĩa và mẹo liên tưởng là ba trường khác nhau; thiếu nguồn thì nói rõ.

Mapping theo từng ID cũ sang một hoặc nhiều bài mới và ID thành phần giao nhau. Mở deep link cũ tới bài hoặc danh sách đích hợp lệ, có giải thích khi một bài được chia. Không cấp tiến độ chỉ vì đã mở link. Chuyển l-* và c-* theo bằng chứng hoàn thành từng mục. Không chép cờ hoàn thành một phần thành toàn chương; khi cũ chỉ có trạng thái cấp bài thì giữ lịch sử, không bịa chi tiết. Giữ nguyên FSRS, sổ tay, lịch sử và mẹo nhớ; migration trong transaction, có version marker, chạy hai lần phải cho kết quả giống nhau. Thử backup cũ và round-trip bằng dữ liệu giả tại origin preview khác production. Bản backup Git không sao lưu IndexedDB của người học.

## Một nền tảng, không phải nhiều app

Điều hướng Hôm nay, Học HSK, Khám phá, Ôn tập và Cá nhân. Hôm nay đọc tiến độ thật; giữ lịch ôn FSRS, phiên 5/10/15/30 phút, luyện từ khó, phản xạ và nhật ký. Không giấu tính năng cũ: Grammar Academy, Hanzi Lab, đề thi và workbook. Web và PDF A4 cùng đọc dữ liệu bài 3.0, có đáp án in riêng, kiểm tra phông Trung, Pinyin và tiếng Việt.

Reader chia đoạn bằng từ điển hiện có, không tách từng chữ mặc định. Mọi bài, truyện, What If và transcript dùng chung chọn từ/cụm/câu, tra tại chỗ, TTS có fallback, chú thích và sổ tay. Khôi phục vị trí đọc hoặc xem theo ID ổn định. Sổ tay lưu nghĩa riêng và ngữ cảnh (nguồn, câu, chương hoặc timestamp); không tạo nhiều thẻ FSRS chỉ vì gặp lại cùng một nghĩa.

Khám phá tải chỉ mục nhẹ rồi tải đúng chương/bài; không tải toàn bộ kho khi mở trang. Đặt minh họa ở nơi nó giải thích khái niệm. Registry phải có nguồn, giấy phép, tác giả, alt, kích thước và trạng thái duyệt. Báo độ phủ theo ID đã kiểm tra, tách ảnh/sơ đồ/thiếu ảnh, không lấy số file thay độ phủ. Picture Dictionary dùng vùng chạm; bổ sung tình huống và bài tập từ ảnh có đáp án. Giữ corpus truyện cũ, chọn và biên tập, không kéo dài bằng câu lặp. What If cần bài có giải thích, sơ đồ, nguồn và giả định phân biệt rõ; deep link đúng sau chọn bài, tải lại, Back và Forward.

Cinema dùng chuỗi series, mùa, tập, đoạn học. Nhúng trình phát chính thức khi cho phép. Một tập chỉ tính khả dụng khi playback thực bật và thời gian tăng. Không tải video bên thứ ba, không bẻ giới hạn hoặc nhầm phụ đề trong player với giấy phép tái phân phối. Chỉ lưu transcript/timing có quyền hoặc do người dùng nhập hợp lệ. Bản dịch tự biên không mặc nhiên có quyền dùng nguyên tác. Hỗ trợ SRT/VTT/TXT/JSON và video cá nhân tại máy; chỉ cho seek, đổi tốc độ, vòng lặp nếu API hỗ trợ. Truyện minh họa nguyên bản không được gọi là phim hoạt hình nếu không có hoạt ảnh.

## Thứ tự bàn giao và tiêu chí dừng

Hai lát cắt có thể làm song song: (1) tác giả từng cấp soạn shard mới trong public/data/curriculum/v3/, một người mỗi tệp; (2) integrator xây bộ kiểm hợp đồng và mapping nguồn, sở hữu index/legacy-map và bộ test của chúng. Integrator dùng fixture trong khi shard chưa đủ, không công bố lộ trình 95 bài chạy thật cho tới khi sáu shard đạt. Sau đó mới nối loader/migration, Lesson Player, workbook; nhóm Reader, Cinema và visual sở hữu module riêng, không đồng thời sửa router.

Dùng phiên preview, dữ liệu giả và port riêng. Mỗi lần mở deep link, học, lưu, phục hồi và offline phải được thử thật. Chạy lint, typecheck, validator hiện có kể cả validate:vc, unit, build, Playwright; kiểm tra chi phí tải, cỡ màn 320/375/390/430/768/1280/1440 px, bàn phím và hai theme. Đo trên trình duyệt giả lập không thay cho iPhone vật lý. Không nới validator để qua kiểm. Không nghiệm thu theo số lượng nếu có nội dung rỗng hay không được phép dùng. Tổng hợp diff, bằng chứng, ảnh preview, phiên bản và cách rollback. Dừng tại release gate cho chủ sở hữu; không merge/push main hay deploy production.
