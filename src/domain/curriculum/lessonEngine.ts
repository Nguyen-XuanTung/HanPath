import type { ExerciseItem, Lesson } from "@domain/schemas";

export interface LessonStepMeta {
  stepNumber: number;
  titleVi: string;
  purposeVi: string;
}

export const LESSON_STEPS_META: LessonStepMeta[] = [
  { stepNumber: 1, titleVi: "Giới thiệu bài học", purposeVi: "Nắm tình huống giao tiếp, mục tiêu đầu ra và kích hoạt lại từ vựng liên quan." },
  { stepNumber: 2, titleVi: "Từ vựng và câu", purposeVi: "Hiểu cấu tạo chữ, ghép từ, mẹo nhớ, cách dùng và 3+ câu ví dụ theo ngữ cảnh." },
  { stepNumber: 3, titleVi: "Ngữ pháp liên quan", purposeVi: "Nắm cấu trúc cần thiết để vận dụng ngay từ vựng vừa học, kết nối Học viện Ngữ pháp." },
  { stepNumber: 4, titleVi: "Cụm từ thực dụng", purposeVi: "Làm chủ các tổ hợp tự nhiên và câu giao tiếp ngắn dùng ngay trong đời sống." },
  { stepNumber: 5, titleVi: "Hội thoại thực tế", purposeVi: "Nghe, đọc và đóng vai vào hội thoại tự nhiên với nhiều biến thể tình huống." },
  { stepNumber: 6, titleVi: "Nghe hiểu", purposeVi: "Luyện nhận diện từ, câu, biến điệu và nội dung hội thoại bằng giọng tổng hợp TTS." },
  { stepNumber: 7, titleVi: "Nói & Speaking", purposeVi: "Trả lời câu hỏi chủ đề với từ khóa gợi ý, câu mẫu và khung biến tấu cá nhân." },
  { stepNumber: 8, titleVi: "Đọc hiểu (Reading)", purposeVi: "Đọc trọn vẹn câu chuyện hoặc đoạn văn sử dụng kiến thức vừa học theo Think in Chinese." },
  { stepNumber: 9, titleVi: "Viết & Vận dụng", purposeVi: "Đặt câu hoặc viết đoạn ngắn với phản hồi lỗi tức thì và gợi ý kiểm tra nâng cao." },
  { stepNumber: 10, titleVi: "Ôn tập & Lịch FSRS", purposeVi: "Làm bài tập tổng hợp, xem chữa lỗi chi tiết và lên lịch ôn 8 chiều FSRS." }
];

export function canUnlockLesson(lesson: Lesson, completedLessonIds: Set<string>): {
  unlocked: boolean;
  missingPrerequisites: string[];
} {
  const missing = lesson.prerequisites.filter((preId) => !completedLessonIds.has(preId));
  return {
    unlocked: missing.length === 0,
    missingPrerequisites: missing
  };
}

export function normalizeChineseInput(text: string): string {
  return text
    .trim()
    .replace(/[。，！？、.,!?\s""''「」]+/g, "")
    .toLowerCase();
}

export function checkExerciseAnswer(item: ExerciseItem, userInput: string): boolean {
  const normUser = normalizeChineseInput(userInput);
  if (!normUser) return false;

  const expectedList = Array.isArray(item.answer) ? item.answer : [item.answer];
  const allAccepted = [...expectedList, ...item.acceptedVariants];

  return allAccepted.some((ans) => normalizeChineseInput(ans) === normUser);
}
