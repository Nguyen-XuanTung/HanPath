import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookMarked, ExternalLink, X } from "lucide-react";
import { db, type UserTemplateRecord } from "@db/hanpathDb";
import type { EmergencyPhrase, PersonalStoryTemplate, SentencePlaybookGroup } from "@domain/schemas";
import { ChineseTextBlock } from "@ui/components/ChineseTextBlock";
import { useAppState } from "@ui/context/AppStateContext";

interface PlaybookQuickDrawerProps {
  open: boolean;
  onClose: () => void;
  examLock?: boolean;
  initialFocus?: "sentence" | "story" | "emergency" | "mine";
  onInsertChinese?: (zh: string) => void;
}

/**
 * Ngăn kéo mở nhanh My Chinese Playbook ngay trong lúc đang luyện Nói, Viết, Ngữ pháp, Hội thoại
 * hoặc Sổ tay lỗi sai. Bắt buộc ẩn hoàn toàn khi examLock = true (chế độ thi thử).
 */
export const PlaybookQuickDrawer: React.FC<PlaybookQuickDrawerProps> = ({
  open,
  onClose,
  examLock = false,
  initialFocus = "sentence",
  onInsertChinese
}) => {
  const { prefs } = useAppState();
  const [tab, setTab] = useState<"sentence" | "story" | "emergency" | "mine">(initialFocus);
  const [sentences, setSentences] = useState<SentencePlaybookGroup[]>([]);
  const [stories, setStories] = useState<PersonalStoryTemplate[]>([]);
  const [emergency, setEmergency] = useState<EmergencyPhrase[]>([]);
  const [myTemplates, setMyTemplates] = useState<UserTemplateRecord[]>([]);

  useEffect(() => {
    setTab(initialFocus);
  }, [initialFocus]);

  useEffect(() => {
    if (!open || examLock) return;
    let active = true;
    void Promise.all([
      sentences.length
        ? Promise.resolve(sentences)
        : fetch("/data/playbook/sentence-playbook.json").then((r) =>
            r.ok ? (r.json() as Promise<SentencePlaybookGroup[]>) : []
          ),
      stories.length
        ? Promise.resolve(stories)
        : fetch("/data/playbook/personal-story-bank.json").then((r) =>
            r.ok ? (r.json() as Promise<PersonalStoryTemplate[]>) : []
          ),
      emergency.length
        ? Promise.resolve(emergency)
        : fetch("/data/playbook/speaking-writing-hskk.json").then((r) =>
            r.ok
              ? (r.json() as Promise<{ emergencyKit?: EmergencyPhrase[] }>).then(
                  (d) => d.emergencyKit ?? []
                )
              : []
          ),
      db.userTemplates.filter((t) => !t.archived).toArray()
    ]).then(([sp, sb, em, mine]) => {
      if (!active) return;
      setSentences(sp);
      setStories(sb);
      setEmergency(em);
      setMyTemplates(mine);
    });
    return () => {
      active = false;
    };
  }, [open, examLock, sentences, stories, emergency]);

  if (!open || examLock) return null;

  const levelSentences = sentences
    .filter((s) => s.primaryHskLevel <= Math.max(2, prefs.currentEstimatedLevel + 1))
    .slice(0, 12);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45"
      role="dialog"
      aria-modal="true"
      aria-label="Mở nhanh My Chinese Playbook"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="pb-safe relative z-10 flex h-full w-full max-w-lg flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-canvas)] shadow-xl">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
          <div className="flex items-center gap-2">
            <BookMarked className="h-4 w-4 text-[var(--brand-jade)]" />
            <h2 className="text-sm font-bold">My Chinese Playbook hỗ trợ nhanh</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] cursor-pointer rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            aria-label="Đóng Playbook hỗ trợ"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs">
          {(
            [
              ["sentence", "Khung câu"],
              ["story", "Story Bank"],
              ["emergency", "Cứu nguy"],
              ["mine", `Của tôi (${myTemplates.length})`]
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`min-h-[34px] cursor-pointer rounded-lg border px-2.5 py-1 font-medium ${
                tab === id
                  ? "border-[var(--brand-jade)] bg-[var(--brand-jade)] text-white"
                  : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
              }`}
            >
              {label}
            </button>
          ))}
          <Link
            to="/playbook"
            onClick={onClose}
            className="ml-auto inline-flex items-center gap-1 font-medium text-[var(--brand-jade)] hover:underline"
          >
            Trang đầy đủ <ExternalLink className="h-3 w-3" />
          </Link>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-3.5 sm:p-4">
          {tab === "sentence" &&
            levelSentences.map((s) => (
              <div key={s.id} className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--brand-jade)]">{s.titleVi}</span>
                  {onInsertChinese && (
                    <button
                      type="button"
                      onClick={() => {
                        onInsertChinese(s.tiers[0].exampleZh);
                        onClose();
                      }}
                      className="cursor-pointer rounded border border-[var(--brand-jade)] px-2 py-0.5 text-[11px] font-semibold text-[var(--brand-jade)]"
                    >
                      Chèn câu mẫu
                    </button>
                  )}
                </div>
                <p className="font-hanzi text-sm font-medium text-[var(--text-primary)]">
                  Khung: {s.tiers[0].patternZh}
                </p>
                <ChineseTextBlock
                  zh={s.tiers[0].exampleZh}
                  pinyin={s.tiers[0].examplePinyin}
                  vi={s.tiers[0].exampleVi}
                  mode="full"
                  showAudio
                  size="sm"
                />
              </div>
            ))}

          {tab === "story" &&
            stories.slice(0, 12).map((st) => (
              <div key={st.id} className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs">
                <p className="font-semibold text-[var(--text-primary)]">{st.titleVi}</p>
                <ChineseTextBlock
                  zh={st.easyVersion.zh}
                  pinyin={st.easyVersion.pinyin}
                  vi={st.easyVersion.vi}
                  mode="full"
                  showAudio
                  size="sm"
                />
                {onInsertChinese && (
                  <button
                    type="button"
                    onClick={() => {
                      onInsertChinese(st.easyVersion.zh);
                      onClose();
                    }}
                    className="cursor-pointer rounded border border-[var(--brand-jade)] px-2 py-1 text-[11px] font-semibold text-[var(--brand-jade)]"
                  >
                    Dùng câu chuyện này làm khung
                  </button>
                )}
              </div>
            ))}

          {tab === "emergency" &&
            emergency.slice(0, 15).map((em) => (
              <div key={em.id} className="space-y-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--text-secondary)]">{em.contextVi}</span>
                  <span className="text-[11px] text-[var(--brand-jade)]">
                    {em.allowedInExam ? "Dùng được trong thi" : "Giao tiếp đời sống"}
                  </span>
                </div>
                <ChineseTextBlock zh={em.zh} pinyin={em.pinyin} vi={em.vi} mode="full" showAudio size="sm" />
              </div>
            ))}

          {tab === "mine" &&
            (myTemplates.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                Bạn chưa lưu khung cá nhân nào. Hãy mở{" "}
                <Link to="/playbook" onClick={onClose} className="font-semibold text-[var(--brand-jade)] underline">
                  My Chinese Playbook
                </Link>{" "}
                để chọn khung mặc định hoặc tự chỉnh sửa câu chuyện của riêng bạn.
              </p>
            ) : (
              myTemplates.map((t) => (
                <div key={t.id} className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{t.titleVi}</span>
                    {onInsertChinese && (
                      <button
                        type="button"
                        onClick={() => {
                          onInsertChinese(t.zh);
                          onClose();
                        }}
                        className="cursor-pointer rounded border border-[var(--brand-jade)] px-2 py-0.5 text-[11px] font-semibold text-[var(--brand-jade)]"
                      >
                        Chèn vào bài
                      </button>
                    )}
                  </div>
                  <ChineseTextBlock zh={t.zh} pinyin={t.pinyin} vi={t.vi} mode="full" showAudio size="sm" />
                </div>
              ))
            ))}
        </div>
      </div>
    </div>
  );
};
