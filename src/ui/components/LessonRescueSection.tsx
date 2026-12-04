import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, CheckCircle2, HelpCircle, Image as ImageIcon, Layers, Lightbulb, Sparkles } from "lucide-react";
import type { Lesson, VocabEntry } from "@domain/schemas";
import { AudioButton, Badge, Button, Card, PinyinText } from "@ui/components/Primitives";
import { VisualAssetFigure } from "@ui/components/VisualAssetFigure";

export type RescueToolKey =
  | "not_understood"
  | "reexplain"
  | "easier_example"
  | "more_visuals"
  | "why_wrong"
  | "practice_more"
  | "related_review";

export const RESCUE_BUTTONS: Array<{ key: RescueToolKey; label: string }> = [
  { key: "not_understood", label: "Tôi chưa hiểu" },
  { key: "reexplain", label: "Giải thích lại" },
  { key: "easier_example", label: "Cho ví dụ dễ hơn" },
  { key: "more_visuals", label: "Cho thêm hình minh họa" },
  { key: "why_wrong", label: "Tại sao câu này sai?" },
  { key: "practice_more", label: "Luyện thêm" },
  { key: "related_review", label: "Ôn kiến thức liên quan" }
];

export const LessonRescueSection: React.FC<{
  activeTool: RescueToolKey;
  lesson: Lesson;
  vocabMap: Map<string, VocabEntry>;
}> = ({ activeTool, lesson, vocabMap }) => {
  const [drillAnswer, setDrillAnswer] = useState<string>("");
  const [drillChecked, setDrillChecked] = useState<boolean>(false);

  const lessonVocabs = useMemo(
    () =>
      lesson.newVocabIds
        .map((id) => vocabMap.get(id))
        .filter((v): v is VocabEntry => Boolean(v)),
    [lesson.newVocabIds, vocabMap]
  );

  const visualVocabs = useMemo(
    () => lessonVocabs.filter((v) => Boolean(v.assetPath)),
    [lessonVocabs]
  );

  const extraDrill = lesson.transferDrills[0] ?? lesson.guidedDrills[0] ?? null;

  return (
    <Card className="space-y-3 border-2 border-[var(--brand-jade)]/40 bg-[var(--brand-jade-soft)]/20">
      <div className="flex items-center gap-2 text-sm font-bold text-[var(--brand-jade)]">
        {activeTool === "not_understood" && <HelpCircle className="h-4 w-4" />}
        {activeTool === "reexplain" && <Lightbulb className="h-4 w-4" />}
        {activeTool === "easier_example" && <BookOpen className="h-4 w-4" />}
        {activeTool === "more_visuals" && <ImageIcon className="h-4 w-4" />}
        {activeTool === "why_wrong" && <Sparkles className="h-4 w-4" />}
        {activeTool === "practice_more" && <CheckCircle2 className="h-4 w-4" />}
        {activeTool === "related_review" && <Layers className="h-4 w-4" />}
        <span>Góc dạy lại kiến thức: {RESCUE_BUTTONS.find((b) => b.key === activeTool)?.label}</span>
      </div>

      {activeTool === "not_understood" && (
        <div className="space-y-2 text-sm">
          <p className="font-medium text-[var(--text-primary)]">{lesson.lectureSteps.coreExplanationVi}</p>
          <p className="text-xs text-[var(--text-secondary)]">
            Bước gỡ rối nhanh: tập trung trước vào {lessonVocabs.slice(0, 3).map((v) => `${v.simplified} (${v.viMeaning.split(";")[0]})`).join(", ")} trước khi ghép cả đoạn.
          </p>
        </div>
      )}

      {activeTool === "reexplain" && (
        <div className="space-y-2 text-sm">
          <p className="leading-relaxed">{lesson.lectureSteps.componentBreakdownVi}</p>
          <div className="rounded-lg bg-[var(--bg-surface)] p-2.5 text-xs text-[var(--text-secondary)]">
            Mẹo cho người Việt: luôn xác định chủ ngữ + thời gian/địa điểm trước, rồi mới đặt động từ và tân ngữ phía sau.
          </div>
        </div>
      )}

      {activeTool === "easier_example" && (
        <div className="space-y-2">
          {lesson.lectureSteps.simpleExamples.map((ex) => (
            <div key={ex.id} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-hanzi text-lg font-medium">{ex.zh}</span>
                <AudioButton textZh={ex.zh} />
              </div>
              <PinyinText pinyin={ex.pinyin} className="text-xs" />
              <p className="mt-1 text-xs text-[var(--text-secondary)]">{ex.vi}</p>
            </div>
          ))}
          {lessonVocabs.slice(0, 2).map((v) =>
            v.basicExample ? (
              <div key={v.id} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-hanzi text-base">
                    <Badge tone="jade">{v.simplified}</Badge> {v.basicExample.zh}
                  </span>
                  <AudioButton textZh={v.basicExample.zh} />
                </div>
                <PinyinText pinyin={v.basicExample.pinyin} className="text-xs" />
                <p className="mt-1 text-xs text-[var(--text-secondary)]">{v.basicExample.vi}</p>
              </div>
            ) : null
          )}
        </div>
      )}

      {activeTool === "more_visuals" && (
        <div className="grid gap-3 sm:grid-cols-2">
          {visualVocabs.length > 0 ? (
            visualVocabs.slice(0, 4).map((v) => (
              <div key={v.id} className="space-y-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                <VisualAssetFigure
                  assetId={v.assetId}
                  assetPath={v.assetPath}
                  altVi={`${v.simplified} - ${v.viMeaning}`}
                  aspectClass="aspect-[16/10]"
                />
                <p className="font-hanzi text-sm font-bold">
                  {v.simplified} <span className="font-sans text-xs font-normal text-[var(--text-secondary)]">({v.viMeaning.split(";")[0]})</span>
                </p>
              </div>
            ))
          ) : (
            <p className="text-xs text-[var(--text-secondary)] sm:col-span-2">
              Các từ trong bài này chủ yếu là từ trừu tượng/ngữ pháp; hãy chuyển sang "Cho ví dụ dễ hơn" hoặc mở Sơ đồ ngữ pháp trực quan trong mục Ngữ pháp.
            </p>
          )}
        </div>
      )}

      {activeTool === "why_wrong" && (
        <ul className="list-disc space-y-1.5 pl-5 text-xs text-[var(--text-primary)]">
          {lesson.lectureSteps.commonMistakesVi.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}

      {activeTool === "practice_more" && (
        <div className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
          {extraDrill ? (
            <>
              <p className="text-xs font-semibold">{extraDrill.promptVi}</p>
              {extraDrill.promptZh && <p className="font-hanzi text-base">{extraDrill.promptZh}</p>}
              {extraDrill.options ? (
                <div className="flex flex-wrap gap-2">
                  {extraDrill.options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        setDrillAnswer(opt);
                        setDrillChecked(true);
                      }}
                      className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs ${
                        drillAnswer === opt
                          ? "border-[var(--brand-jade)] bg-[var(--brand-jade-soft)] font-semibold"
                          : "border-[var(--border-strong)] bg-[var(--bg-canvas)]"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={drillAnswer}
                    onChange={(e) => {
                      setDrillAnswer(e.target.value);
                      setDrillChecked(false);
                    }}
                    placeholder="Gõ nhanh câu trả lời..."
                    className="flex-1 rounded-lg border border-[var(--border-strong)] px-2.5 py-1 text-sm"
                  />
                  <Button size="sm" onClick={() => setDrillChecked(true)}>
                    Kiểm tra
                  </Button>
                </div>
              )}
              {drillChecked && (
                <p className="text-xs text-[var(--brand-jade)]">
                  Đáp án chuẩn: <strong>{Array.isArray(extraDrill.answer) ? extraDrill.answer.join(" / ") : extraDrill.answer}</strong>. {extraDrill.explanationVi}
                </p>
              )}
            </>
          ) : (
            <p className="text-xs">Em hãy bấm "Bước 5" hoặc "Bước 6" ở thanh trên để làm thêm bài tập có hướng dẫn.</p>
          )}
        </div>
      )}

      {activeTool === "related_review" && (
        <div className="flex flex-wrap gap-2 text-xs">
          <Link to="/vocabulary" className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 hover:border-[var(--brand-jade)]">
            Học viện từ vựng HSK {lesson.hskLevel}
          </Link>
          <Link to="/hanzi-lab" className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 hover:border-[var(--brand-jade)]">
            Phòng luyện chữ Hán ({lesson.newHanziChars.slice(0, 3).join(", ")})
          </Link>
          <Link to="/grammar" className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 hover:border-[var(--brand-jade)]">
            Ngữ pháp trực quan
          </Link>
          <Link to="/conversations" className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 hover:border-[var(--brand-jade)]">
            Hội thoại tình huống minh họa
          </Link>
        </div>
      )}
    </Card>
  );
};
