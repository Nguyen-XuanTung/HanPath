import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppStateProvider } from "@ui/context/AppStateContext";
import { AppShell } from "@ui/layout/AppShell";
import { DashboardPage } from "@ui/pages/DashboardPage";
import { DictionaryPage } from "@ui/pages/DictionaryPage";
import { PlacementTestPage } from "@ui/pages/PlacementTestPage";
import { StudyPlanPage } from "@ui/pages/StudyPlanPage";
import { LessonPlayerPage } from "@ui/pages/LessonPlayerPage";
import { VocabularyAcademyPage } from "@ui/pages/VocabularyAcademyPage";
import { DailyReviewPage } from "@ui/pages/DailyReviewPage";
import { HanziLabPage } from "@ui/pages/HanziLabPage";
import { PronunciationLabPage } from "@ui/pages/PronunciationLabPage";
import { GrammarAcademyPage } from "@ui/pages/GrammarAcademyPage";
import { SentenceBuilderPage } from "@ui/pages/SentenceBuilderPage";
import { HskAcademyPage } from "@ui/pages/HskAcademyPage";
import { ReadingStudioPage } from "@ui/pages/ReadingStudioPage";
import { WritingStudioPage } from "@ui/pages/WritingStudioPage";
import { SpeakingStudioPage } from "@ui/pages/SpeakingStudioPage";
import { ListeningStudioPage } from "@ui/pages/ListeningStudioPage";
import { TopicEncyclopediaPage } from "@ui/pages/TopicEncyclopediaPage";
import { AiTutorPage } from "@ui/pages/AiTutorPage";
import { ErrorNotebookPage } from "@ui/pages/ErrorNotebookPage";
import { PersonalNotesPage } from "@ui/pages/PersonalNotesPage";
import { BookmarksPage } from "@ui/pages/BookmarksPage";
import { AnalyticsPage } from "@ui/pages/AnalyticsPage";
import { SettingsPage } from "@ui/pages/SettingsPage";
import { ModuleScaffoldPage } from "@ui/pages/ModuleStubViews";

export const App: React.FC = () => (
  <AppStateProvider>
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/study-plan" element={<StudyPlanPage />} />
          <Route path="/placement-test" element={<PlacementTestPage />} />
          <Route path="/hsk/:level" element={<HskAcademyPage />} />
          <Route path="/lessons/:lessonId" element={<LessonPlayerPage />} />
          <Route path="/vocabulary" element={<VocabularyAcademyPage />} />
          <Route path="/hanzi-lab" element={<HanziLabPage />} />
          <Route path="/pronunciation-lab" element={<PronunciationLabPage />} />
          <Route path="/grammar" element={<GrammarAcademyPage />} />
          <Route path="/sentence-builder" element={<SentenceBuilderPage />} />
          <Route path="/reading" element={<ReadingStudioPage />} />
          <Route path="/writing" element={<WritingStudioPage />} />
          <Route path="/speaking" element={<SpeakingStudioPage />} />
          <Route path="/listening" element={<ListeningStudioPage />} />
          <Route path="/topics" element={<TopicEncyclopediaPage />} />
          <Route path="/tutor" element={<AiTutorPage />} />
          <Route path="/dictionary" element={<DictionaryPage />} />
          <Route path="/review" element={<DailyReviewPage />} />
          <Route path="/errors" element={<ErrorNotebookPage />} />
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
          <Route path="/notes" element={<PersonalNotesPage />} />
          <Route path="/bookmarks" element={<BookmarksPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </AppStateProvider>
);
