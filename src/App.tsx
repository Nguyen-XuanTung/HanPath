import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppStateProvider } from "@ui/context/AppStateContext";
import { AppShell } from "@ui/layout/AppShell";
import { DashboardPage } from "@ui/pages/DashboardPage";
import { HskAcademyPlaceholder, ModuleScaffoldPage } from "@ui/pages/ModuleStubViews";

export const App: React.FC = () => (
  <AppStateProvider>
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<DashboardPage />} />
          <Route
            path="/study-plan"
            element={
              <ModuleScaffoldPage
                title="Kế hoạch học tập cá nhân"
                subtitle="Lộ trình 18 đến 24 tháng từ HSK 1 đến HSK 6, tự động điều tiết theo thời lượng ngày và tỷ lệ lỗi."
                milestoneTag="M04"
                capabilities={[
                  "Điều chỉnh thời lượng học từ 30 đến 180 phút mỗi ngày.",
                  "Cho phép bật hoặc tắt phần Nghe khỏi lịch học hằng ngày.",
                  "Tự giảm lượng từ mới khi số thẻ đến hạn ôn tăng cao."
                ]}
              />
            }
          />
          <Route
            path="/placement-test"
            element={
              <ModuleScaffoldPage
                title="Kiểm tra đầu vào thích ứng"
                subtitle="Chẩn đoán đầy đủ 12 năng lực từ nhận diện chữ Hán, thanh điệu đến dịch câu và giao tiếp."
                milestoneTag="M04"
                capabilities={[
                  "Phát hiện lỗ hổng nền tảng ở HSK 1 và HSK 2.",
                  "Hỗ trợ kiểm tra vượt cấp khi kết quả tốt.",
                  "Xuất hồ sơ năng lực chi tiết theo từng mảng kiến thức."
                ]}
              />
            }
          />
          <Route path="/hsk/:level" element={<HskAcademyPlaceholder />} />
          <Route
            path="/lessons/:lessonId"
            element={
              <ModuleScaffoldPage
                title="Bài học 10 bước"
                subtitle="Ôn kiến thức cũ, giảng giải bản chất, ví dụ, phân tích và ứng dụng thực tế."
                milestoneTag="M04"
                capabilities={[
                  "Quy trình 10 bước dạy từ đầu, không mặc định người học đã biết.",
                  "Tự động lên lịch ôn tập FSRS sau khi hoàn thành."
                ]}
              />
            }
          />
          <Route
            path="/vocabulary"
            element={
              <ModuleScaffoldPage
                title="Học viện từ vựng"
                subtitle="5.400 mục từ HSK 1 đến 6 kèm 14 chế độ luyện đa chiều và phân biệt từ gần nghĩa."
                milestoneTag="M05"
                capabilities={[
                  "Phân biệt năng lực nhận diện và năng lực chủ động đặt câu.",
                  "Kho từ gần nghĩa và cấu trúc dễ nhầm chi tiết cho người Việt."
                ]}
              />
            }
          />
          <Route
            path="/hanzi-lab"
            element={
              <ModuleScaffoldPage
                title="Phòng luyện chữ Hán"
                subtitle="1.940 chữ nhận diện, 700 chữ viết tay với ô chữ điền và thứ tự nét offline."
                milestoneTag="M06"
                capabilities={[
                  "5 chế độ viết: xem mẫu, tô theo, nét mờ, từng nét và viết không gợi ý.",
                  "Phân tích nhóm chữ biểu âm và biểu nghĩa tách bạch căn cứ ngôn ngữ học."
                ]}
              />
            }
          />
          <Route
            path="/pronunciation-lab"
            element={
              <ModuleScaffoldPage
                title="Phòng luyện Pinyin và phát âm"
                subtitle="Thanh mẫu, vận mẫu, 4 thanh điệu, biến điệu và các cặp âm người Việt hay nhầm."
                milestoneTag="M07"
                capabilities={[
                  "Luyện các cặp z/c/s với zh/ch/sh, j/q/x, n/l, an/ang, en/eng, u/ü.",
                  "Ghi âm, nghe lại và vẽ đường F0 tham khảo."
                ]}
              />
            }
          />
          <Route
            path="/grammar"
            element={
              <ModuleScaffoldPage
                title="Học viện ngữ pháp"
                subtitle="Toàn bộ điểm ngữ pháp HSK 1 đến 6 sắp xếp theo cây kiến thức tiên quyết."
                milestoneTag="M08"
                capabilities={[
                  "Giải thích bằng tiếng Việt tự nhiên, so sánh trực diện lỗi dịch từ tiếng Việt.",
                  "Chỉ rõ ngữ cảnh dùng đúng và trường hợp không được dùng."
                ]}
              />
            }
          />
          <Route
            path="/sentence-builder"
            element={
              <ModuleScaffoldPage
                title="Xưởng ghép câu tiếng Trung"
                subtitle="Kéo thả và sắp xếp thành phần câu, chấp nhận nhiều trật tự hợp lệ."
                milestoneTag="M08"
                capabilities={[
                  "Tô màu vai trò thành phần câu, thêm trạng ngữ, bổ ngữ và chuyển đổi câu.",
                  "Giải thích sự khác nhau về trọng tâm diễn đạt giữa các trật tự đúng."
                ]}
              />
            }
          />
          <Route
            path="/reading"
            element={
              <ModuleScaffoldPage
                title="Xưởng đọc hiểu"
                subtitle="Bài đọc phân cấp từ HSK 1 đến 6 thuộc 14 thể loại đời sống và học thuật."
                milestoneTag="M10"
                capabilities={[
                  "Tách từ ngữ cảnh, bấm vào từ để tra nghĩa, lưu từ mới và chỉnh sửa tách từ.",
                  "Câu hỏi đọc hiểu chỉ rõ câu văn làm bằng chứng."
                ]}
              />
            }
          />
          <Route
            path="/writing"
            element={
              <ModuleScaffoldPage
                title="Xưởng luyện viết"
                subtitle="Từ ghép câu, dịch Việt sang Trung đến viết đoạn văn và bài luận HSK."
                milestoneTag="M11"
                capabilities={[
                  "Trình soạn thảo hỗ trợ bộ đếm chữ Hán, lưu nháp, so sánh trước và sau khi sửa.",
                  "Phân tích 10 nhóm lỗi viết thực tế kèm bài tập khắc phục."
                ]}
              />
            }
          />
          <Route
            path="/speaking"
            element={
              <ModuleScaffoldPage
                title="Xưởng luyện nói"
                subtitle="Tình huống giao tiếp thực tế và luyện thi nói HSKK Sơ, Trung, Cao cấp."
                milestoneTag="M12"
                capabilities={[
                  "Chế độ luyện tập sửa lỗi trọng tâm và chế độ thi không ngắt lời.",
                  "Thu âm, nghe lại và nhập hoặc sửa transcript khi trình duyệt không hỗ trợ STT."
                ]}
              />
            }
          />
          <Route
            path="/listening"
            element={
              <ModuleScaffoldPage
                title="Xưởng luyện nghe"
                subtitle="Nhận diện thanh điệu, nghe chép chính tả, shadowing và dạng bài thi HSK."
                milestoneTag="M13"
                capabilities={[
                  "Điều chỉnh tốc độ đọc, phân biệt audio người thật và giọng tổng hợp.",
                  "Cho phép ghi nhận kết quả tự luyện nghe bên ngoài khi tắt Nghe hằng ngày."
                ]}
              />
            }
          />
          <Route
            path="/topics"
            element={
              <ModuleScaffoldPage
                title="Bách khoa chủ đề"
                subtitle="Hơn 100 chủ đề thuộc 38 lĩnh vực, học lặp theo vòng xoáy từ HSK 1 đến HSK 6."
                milestoneTag="M16"
                capabilities={[
                  "Mỗi chủ đề kết nối kiến thức nền, từ vựng, ngữ pháp, đọc, viết và nói."
                ]}
              />
            }
          />
          <Route
            path="/tutor"
            element={
              <ModuleScaffoldPage
                title="Gia sư tiếng Trung"
                subtitle="Hoạt động 3 chế độ: Phân tích offline, cầu nối Gemini Ultra thủ công và Gemini API."
                milestoneTag="M17"
                capabilities={[
                  "Tạo prompt đóng gói đầy đủ ngữ cảnh bài học và lỗi sai để dán vào Google AI Ultra.",
                  "Kiểm định đầu ra bằng schema trước khi lưu vào hồ sơ học tập."
                ]}
              />
            }
          />
          <Route
            path="/dictionary"
            element={
              <ModuleScaffoldPage
                title="Từ điển tiếng Trung cá nhân"
                subtitle="Tra theo chữ Hán, Pinyin có dấu/không dấu/số thanh, nghĩa Việt, Hán Việt và bộ thủ."
                milestoneTag="M03"
                capabilities={[
                  "Phân tách và tra cả câu hoặc đoạn văn.",
                  "Lưu từ ngoài danh sách HSK vào sổ từ cá nhân."
                ]}
              />
            }
          />
          <Route
            path="/review"
            element={
              <ModuleScaffoldPage
                title="Ôn tập hằng ngày (FSRS)"
                subtitle="Theo dõi 8 chiều ghi nhớ độc lập và điều tiết lượng từ mới khi quá tải."
                milestoneTag="M05"
                capabilities={[
                  "Ôn tập theo từ khó, từ dễ nhầm, cùng bộ thủ, cùng chủ đề hoặc chữ từng viết sai."
                ]}
              />
            }
          />
          <Route
            path="/errors"
            element={
              <ModuleScaffoldPage
                title="Sổ tay lỗi sai"
                subtitle="Tự động thu thập lỗi từ toàn bộ phân hệ và sinh bài luyện chuyển hóa mới."
                milestoneTag="M18"
                capabilities={[
                  "Không lặp lại nguyên văn câu cũ để tránh học vẹt đáp án."
                ]}
              />
            }
          />
          <Route
            path="/exams"
            element={
              <ModuleScaffoldPage
                title="Trung tâm luyện thi HSK"
                subtitle="60 bộ đề thi thử từ HSK 1 đến HSK 6, chế độ thi máy, mô phỏng thi giấy và HSKK."
                milestoneTag="M19"
                capabilities={[
                  "Phân tích điểm yếu sau thi và chuyển lỗi vào Sổ tay lỗi sai."
                ]}
              />
            }
          />
          <Route
            path="/workbook"
            element={
              <ModuleScaffoldPage
                title="Xuất bài tập in khổ A4"
                subtitle="Tạo tệp PDF 2 mặt: mặt trước là bài tập và ô chữ điền, mặt sau là đáp án."
                milestoneTag="M20"
                capabilities={[
                  "Nhúng bộ font hỗ trợ đầy đủ chữ Hán, Pinyin có dấu thanh và tiếng Việt."
                ]}
              />
            }
          />
          <Route
            path="/notes"
            element={
              <ModuleScaffoldPage
                title="Ghi chú cá nhân"
                subtitle="Lưu ghi chú học tập gắn trực tiếp với từng từ vựng, chữ Hán, ngữ pháp hoặc bài đọc."
                milestoneTag="M18"
                capabilities={["Tìm kiếm theo thẻ và xuất kèm bản sao lưu."]}
              />
            }
          />
          <Route
            path="/bookmarks"
            element={
              <ModuleScaffoldPage
                title="Đánh dấu của tôi"
                subtitle="Quản lý các mục đã lưu và chuyển nhanh sang phiên ôn tập hoặc phiếu bài tập in."
                milestoneTag="M18"
                capabilities={["Phân nhóm đánh dấu theo chủ đề và cấp độ."]}
              />
            }
          />
          <Route
            path="/analytics"
            element={
              <ModuleScaffoldPage
                title="Phân tích năng lực"
                subtitle="Theo dõi độ ổn định trí nhớ FSRS, khoảng cách nhận diện và chủ động dùng từ."
                milestoneTag="M18"
                capabilities={["Hiển thị số liệu thực tế từ lịch sử học tập trong IndexedDB."]}
              />
            }
          />
          <Route
            path="/settings"
            element={
              <ModuleScaffoldPage
                title="Cài đặt và sao lưu"
                subtitle="Cấu hình lịch học, chế độ chữ, giao diện, Gemini API, sao lưu và giấy phép dữ liệu."
                milestoneTag="M18"
                capabilities={[
                  "Xuất và nhập tệp sao lưu .hanpath.json.",
                  "Quản lý giới hạn chi phí Gemini API ở máy chủ cục bộ."
                ]}
              />
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </AppStateProvider>
);
