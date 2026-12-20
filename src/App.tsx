import React, { Suspense, lazy, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { registerOnlineSyncRetry } from "@infra/sync/cloudSync";
import { AppStateProvider } from "@ui/context/AppStateContext";
import { AppShell } from "@ui/layout/AppShell";
import { DashboardPage } from "@ui/pages/DashboardPage";

const PracticePage = lazy(() => import("@ui/pages/PracticePage"));
const WordPage = lazy(() => import("@ui/pages/WordPage"));
const WordSetPage = lazy(() => import("@ui/pages/WordSetPage"));
const BackgroundWordsPage = lazy(() => import("@ui/pages/BackgroundWordsPage"));
const DictionaryPage = lazy(() =>
  import("@ui/pages/DictionaryPage").then((m) => ({ default: m.DictionaryPage }))
);
const PlacementTestPage = lazy(() =>
  import("@ui/pages/PlacementTestPage").then((m) => ({ default: m.PlacementTestPage }))
);
const StudyPlanPage = lazy(() =>
  import("@ui/pages/StudyPlanPage").then((m) => ({ default: m.StudyPlanPage }))
);
const LessonPlayerPage = lazy(() =>
  import("@ui/pages/LessonPlayerPage").then((m) => ({ default: m.LessonPlayerPage }))
);
const VocabularyAcademyPage = lazy(() =>
  import("@ui/pages/VocabularyAcademyPage").then((m) => ({ default: m.VocabularyAcademyPage }))
);
const DailyReviewPage = lazy(() =>
  import("@ui/pages/DailyReviewPage").then((m) => ({ default: m.DailyReviewPage }))
);
const HanziLabPage = lazy(() =>
  import("@ui/pages/HanziLabPage").then((m) => ({ default: m.HanziLabPage }))
);
const PronunciationLabPage = lazy(() =>
  import("@ui/pages/PronunciationLabPage").then((m) => ({ default: m.PronunciationLabPage }))
);
const GrammarAcademyPage = lazy(() =>
  import("@ui/pages/GrammarAcademyPage").then((m) => ({ default: m.GrammarAcademyPage }))
);
const SentenceBuilderPage = lazy(() =>
  import("@ui/pages/SentenceBuilderPage").then((m) => ({ default: m.SentenceBuilderPage }))
);
const HskAcademyPage = lazy(() =>
  import("@ui/pages/HskAcademyPage").then((m) => ({ default: m.HskAcademyPage }))
);
const ReadingStudioPage = lazy(() =>
  import("@ui/pages/ReadingStudioPage").then((m) => ({ default: m.ReadingStudioPage }))
);
const WritingStudioPage = lazy(() =>
  import("@ui/pages/WritingStudioPage").then((m) => ({ default: m.WritingStudioPage }))
);
const SpeakingStudioPage = lazy(() =>
  import("@ui/pages/SpeakingStudioPage").then((m) => ({ default: m.SpeakingStudioPage }))
);
const ListeningStudioPage = lazy(() =>
  import("@ui/pages/ListeningStudioPage").then((m) => ({ default: m.ListeningStudioPage }))
);
const ConversationStudioPage = lazy(() =>
  import("@ui/pages/ConversationStudioPage").then((m) => ({ default: m.ConversationStudioPage }))
);
const CultureExplorerPage = lazy(() =>
  import("@ui/pages/CultureExplorerPage").then((m) => ({ default: m.CultureExplorerPage }))
);
const TopicEncyclopediaPage = lazy(() =>
  import("@ui/pages/TopicEncyclopediaPage").then((m) => ({ default: m.TopicEncyclopediaPage }))
);
const AiTutorPage = lazy(() =>
  import("@ui/pages/AiTutorPage").then((m) => ({ default: m.AiTutorPage }))
);
const ErrorNotebookPage = lazy(() =>
  import("@ui/pages/ErrorNotebookPage").then((m) => ({ default: m.ErrorNotebookPage }))
);
const PersonalNotesPage = lazy(() =>
  import("@ui/pages/PersonalNotesPage").then((m) => ({ default: m.PersonalNotesPage }))
);
const BookmarksPage = lazy(() =>
  import("@ui/pages/BookmarksPage").then((m) => ({ default: m.BookmarksPage }))
);
const AnalyticsPage = lazy(() =>
  import("@ui/pages/AnalyticsPage").then((m) => ({ default: m.AnalyticsPage }))
);
const SettingsPage = lazy(() =>
  import("@ui/pages/SettingsPage").then((m) => ({ default: m.SettingsPage }))
);
const ExamCenterPage = lazy(() =>
  import("@ui/pages/ExamCenterPage").then((m) => ({ default: m.ExamCenterPage }))
);
const PrintableWorkbookPage = lazy(() =>
  import("@ui/pages/PrintableWorkbookPage").then((m) => ({ default: m.PrintableWorkbookPage }))
);
const HskHubPage = lazy(() =>
  import("@ui/pages/HskHubPage").then((m) => ({ default: m.HskHubPage }))
);
const PlaybookPage = lazy(() =>
  import("@ui/pages/PlaybookPage").then((m) => ({ default: m.PlaybookPage }))
);
const DiscoverHubPage = lazy(() =>
  import("@ui/pages/DiscoverHubPage").then((m) => ({ default: m.DiscoverHubPage }))
);
const StoryLibraryPage = lazy(() =>
  import("@ui/pages/StoryLibraryPage").then((m) => ({ default: m.StoryLibraryPage }))
);
const WatchAndSpeakPage = lazy(() =>
  import("@ui/pages/WatchAndSpeakPage").then((m) => ({ default: m.WatchAndSpeakPage }))
);
const CinemaPage = lazy(() => import("@ui/pages/CinemaPage"));
const PictureDictionaryPage = lazy(() => import("@ui/pages/PictureDictionaryPage"));
const LensPage = lazy(() => import("@ui/pages/LensPage").then(m => ({ default: m.LensPage })));
const ImmersionPage = lazy(() => import("@ui/pages/ImmersionPage").then(m => ({ default: m.ImmersionPage })));
const KnowledgeMapPage = lazy(() => import("@ui/pages/KnowledgeMapPage").then(m => ({ default: m.KnowledgeMapPage })));
const KnowledgeWorldPage = lazy(() =>
  import("@ui/pages/KnowledgeWorldPage").then((m) => ({ default: m.KnowledgeWorldPage }))
);
const ThinkInChinesePage = lazy(() =>
  import("@ui/pages/ThinkInChinesePage").then((m) => ({ default: m.ThinkInChinesePage }))
);
const MyLibraryPage = lazy(() =>
  import("@ui/pages/MyLibraryPage").then((m) => ({ default: m.MyLibraryPage }))
);

const RouteFallback: React.FC = () => (
  <div role="status" className="p-4 text-sm text-[var(--text-secondary)]">Đang mở nội dung học...</div>
);

export const App: React.FC = () => {
  useEffect(() => registerOnlineSyncRetry(), []);

  return (
    <AppStateProvider>
      <BrowserRouter>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route element={<AppShell />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/study-plan" element={<StudyPlanPage />} />
              <Route path="/placement-test" element={<PlacementTestPage />} />
              <Route path="/hsk-hub" element={<HskHubPage />} />
              <Route path="/playbook" element={<PlaybookPage />} />
              <Route path="/discover" element={<DiscoverHubPage />} />
              <Route path="/lens" element={<LensPage />} />
              <Route path="/immersion" element={<ImmersionPage />} />
              <Route path="/knowledge-map" element={<KnowledgeMapPage />} />
              <Route path="/stories" element={<StoryLibraryPage />} />
              <Route path="/stories/:storyId" element={<StoryLibraryPage />} />
              <Route path="/cinema" element={<CinemaPage />} />
              <Route path="/picture-dictionary" element={<PictureDictionaryPage />} />
              <Route path="/watch" element={<WatchAndSpeakPage />} />
              <Route path="/watch/:videoId" element={<WatchAndSpeakPage />} />
              <Route path="/world" element={<KnowledgeWorldPage defaultCollection="world" />} />
              <Route path="/what-if" element={<KnowledgeWorldPage defaultCollection="what_if" />} />
              <Route path="/think-in-chinese" element={<ThinkInChinesePage />} />
              <Route path="/me" element={<MyLibraryPage />} />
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
              <Route path="/practice" element={<PracticePage />} />
              <Route path="/word/:vocabId" element={<WordPage />} />
              <Route path="/words/background" element={<BackgroundWordsPage />} />
              <Route path="/words/:setId" element={<WordSetPage />} />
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
        </Suspense>
      </BrowserRouter>
    </AppStateProvider>
  );
};
