import type { ExerciseItem, Lesson } from "@domain/schemas";

export interface LessonStepMeta {
  stepNumber: number;
  titleVi: string;
  purposeVi: string;
}

export const LESSON_STEPS_META: LessonStepMeta[] = [
  { stepNumber: 1, titleVi: "Ôn kiến thức cũ liên quan", purposeVi: "Kích hoạt từ vựng và cấu trúc nền đã học trước khi nạp điểm mới." },
  { stepNumber: 2, titleVi: "Giải thích kiến thức mới", purposeVi: "Hiểu bản chất bằng tiếng Việt đơn giản, không bắt đầu bằng thuật ngữ khó." },
  { stepNumber: 3, titleVi: "Ví dụ đơn giản", purposeVi: "Đọc và nghe câu mẫu ngắn gọn, tự nhiên sát đời sống." },
  { stepNumber: 4, titleVi: "Phân tích từng phần", purposeVi: "Tách cấu trúc câu, vị trí thành phần và giới hạn sử dụng." },
  { stepNumber: 5, titleVi: "Luyện có hướng dẫn", purposeVi: "Làm bài tập có gợi ý khung câu và kiểm tra ngay." },
  { stepNumber: 6, titleVi: "Tự làm bài", purposeVi: "Thực hành độc lập không bật gợi ý." },
  { stepNumber: 7, titleVi: "Chữa lỗi và tránh nhầm lẫn", purposeVi: "So sánh lỗi người Việt hay mắc và sửa trực diện." },
  { stepNumber: 8, titleVi: "Làm bài tương tự", purposeVi: "Chuyển hóa sang câu biến thể mới để chắc chắn không học vẹt." },
  { stepNumber: 9, titleVi: "Ứng dụng vào tình huống thực tế", purposeVi: "Đọc hội thoại và xử lý tình huống giao tiếp gắn chủ đề." },
  { stepNumber: 10, titleVi: "Lên lịch ôn lại (FSRS)", purposeVi: "Đưa từ vựng, chữ Hán và điểm ngữ pháp mới vào hàng đợi ôn tập giãn cách." }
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
