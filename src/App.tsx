import React, { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { registerOnlineSyncRetry } from "@infra/sync/cloudSync";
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
import { ConversationStudioPage } from "@ui/pages/ConversationStudioPage";
import { CultureExplorerPage } from "@ui/pages/CultureExplorerPage";
import { TopicEncyclopediaPage } from "@ui/pages/TopicEncyclopediaPage";
import { AiTutorPage } from "@ui/pages/AiTutorPage";
import { ErrorNotebookPage } from "@ui/pages/ErrorNotebookPage";
import { PersonalNotesPage } from "@ui/pages/PersonalNotesPage";
import { BookmarksPage } from "@ui/pages/BookmarksPage";
import { AnalyticsPage } from "@ui/pages/AnalyticsPage";
import { SettingsPage } from "@ui/pages/SettingsPage";
import { ExamCenterPage } from "@ui/pages/ExamCenterPage";
import { PrintableWorkbookPage } from "@ui/pages/PrintableWorkbookPage";

export const App: React.FC = () => {
  useEffect(() => registerOnlineSyncRetry(), []);

  return (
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
          <Route path="/conversations" element={<ConversationStudioPage />} />
          <Route path="/culture" element={<CultureExplorerPage />} />
          <Route path="/listening" element={<ListeningStudioPage />} />
          <Route path="/topics" element={<TopicEncyclopediaPage />} />
          <Route path="/tutor" element={<AiTutorPage />} />
          <Route path="/dictionary" element={<DictionaryPage />} />
          <Route path="/review" element={<DailyReviewPage />} />
          <Route path="/errors" element={<ErrorNotebookPage />} />
          <Route path="/exams" element={<ExamCenterPage />} />
          <Route path="/workbook" element={<PrintableWorkbookPage />} />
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
};
