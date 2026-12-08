import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Edit3, Info, Layers, PenTool, Sparkles } from "lucide-react";
import { db, type PersonalVocabRecord } from "@db/hanpathDb";
import type { HanziEntry } from "@domain/schemas";
import { AudioButton, Badge, Button, PinyinText } from "@ui/components/Primitives";

export interface CharacterBreakdownViewProps {
  hanzi: HanziEntry;
  onSelectRelatedChar?: (ch: string) => void;
  onOpenStrokePad?: (ch: string) => void;
  compact?: boolean;
}

const STRUCTURE_LABELS_VI: Record<NonNullable<HanziEntry["structureType"]>, string> = {
  left_right: "Trái - Phải",
  top_bottom: "Trên - Dưới",
  left_mid_right: "Trái - Giữa - Phải",
  top_mid_bottom: "Trên - Giữa - Dưới",
  full_enclosure: "Bao quanh toàn phần",
  top_left_enclosure: "Bao góc trên trái / trên phải",
  bottom_left_enclosure: "Bao góc dưới trái",
  top_enclosure: "Bao phía trên",
  bottom_enclosure: "Bao phía dưới",
  left_enclosure: "Bao bên trái",
  overlay: "Đan xen / Chồng nét",
  single: "Chữ độc thể (nguyên khối)"
};

const ROLE_STYLES: Record<
  "radical" | "semantic" | "phonetic" | "structural" | "unknown",
  { labelVi: string; cardCls: string; badgeTone: "jade" | "amber" | "seal" | "neutral" }
> = {
  semantic: {
    labelVi: "Gợi nghĩa",
    cardCls: "border-[var(--brand-jade)]/45 bg-[var(--brand-jade-soft)]/30",
    badgeTone: "jade"
  },
  phonetic: {
    labelVi: "Gợi âm",
    cardCls: "border-amber-500/40 bg-amber-500/10",
    badgeTone: "amber"
  },
  radical: {
    labelVi: "Bộ thủ tra cứu",
    cardCls: "border-sky-500/40 bg-sky-500/10",
    badgeTone: "neutral"
  },
  structural: {
    labelVi: "Thành phần kết cấu",
    cardCls: "border-[var(--border-strong)] bg-[var(--bg-canvas)]",
    badgeTone: "neutral"
  },
  unknown: {
    labelVi: "Thành phần cấu tạo",
    cardCls: "border-[var(--border-subtle)] bg-[var(--bg-canvas)]",
    badgeTone: "neutral"
  }
};

const CONFIDENCE_LABELS: Record<
  NonNullable<HanziEntry["etymologyConfidence"]>,
  { label: string; tone: "jade" | "amber" | "neutral" }
> = {
  verified_source: { label: "Cấu tạo & nguồn đã đối chiếu", tone: "jade" },
  modern_structure_only: { label: "Phân tích theo chữ hiện đại", tone: "amber" },
  uncertain: { label: "Chưa xác định chắc chắn từ nguyên", tone: "neutral" }
};

export const CharacterBreakdownView: React.FC<CharacterBreakdownViewProps> = ({
  hanzi,
  onSelectRelatedChar,
  onOpenStrokePad,
  compact = false
}) => {
  const [selectedCompIdx, setSelectedCompIdx] = useState<number>(0);
  const [personalRec, setPersonalRec] = useState<PersonalVocabRecord | null>(null);
  const [editingMnemonic, setEditingMnemonic] = useState(false);
  const [draftMnemonic, setDraftMnemonic] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);

  const entityKey = `hanzi:${hanzi.char}`;

  useEffect(() => {
    setSelectedCompIdx(0);
    setEditingMnemonic(false);
    setSavedNotice(false);
    let active = true;
    void db.personalVocab.get(entityKey).then((rec) => {
      if (!active) return;
      setPersonalRec(rec ?? null);
      setDraftMnemonic(rec?.customMnemonic ?? "");
    });
    return () => {
      active = false;
    };
  }, [entityKey]);

  const saveCustomMnemonic = async () => {
    const clean = draftMnemonic.trim();
    const now = new Date().toISOString();
    const next: PersonalVocabRecord = {
      entityKey,
      entityType: "hanzi",
      entityId: hanzi.char,
      hskLevel: hanzi.recognitionLevel,
      isHard: personalRec?.isHard ?? false,
      priorityLearn: personalRec?.priorityLearn ?? false,
      customMnemonic: clean,
      personalNote: personalRec?.personalNote ?? "",
      savedExampleIds: personalRec?.savedExampleIds ?? [],
      ownSentences: personalRec?.ownSentences ?? [],
      customTags: personalRec?.customTags ?? [],
      updatedAt: now
    };
    await db.personalVocab.put(next);
    setPersonalRec(next);
    setEditingMnemonic(false);
    setSavedNotice(true);
  };

  const components = hanzi.components ?? [];
  const activeComp = components[selectedCompIdx] ?? null;
  const confMeta = CONFIDENCE_LABELS[hanzi.etymologyConfidence ?? "modern_structure_only"];
  const structureLabel = hanzi.structureType ? STRUCTURE_LABELS_VI[hanzi.structureType] : null;
  const userMnemonic = personalRec?.customMnemonic?.trim();

  return (
    <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
      {/* Đầu thẻ: Chữ Hán cỡ lớn, Pinyin, Hán Việt, Bộ thủ, Số nét */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-hanzi text-5xl font-semibold text-[var(--text-primary)]">
            {hanzi.char}
          </div>
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <PinyinText pinyin={hanzi.pinyin.join(" / ")} className="text-base font-bold" />
              {hanzi.hanViet && <Badge tone="neutral">Hán Việt: {hanzi.hanViet}</Badge>}
              {hanzi.traditional && hanzi.traditional !== hanzi.char && (
                <Badge tone="neutral">Phồn thể: {hanzi.traditional}</Badge>
              )}
            </div>
            <p className="text-sm font-medium text-[var(--text-primary)]">{hanzi.viMeaning}</p>
            <div className="flex flex-wrap gap-1.5 text-xs text-[var(--text-secondary)]">
              <span>
                Bộ thủ: <strong className="font-hanzi">{hanzi.radical}</strong>{" "}
                {hanzi.radicalMeaningVi ? `(${hanzi.radicalMeaningVi})` : ""}
              </span>
              <span>· {hanzi.strokeCount} nét</span>
              {structureLabel && <span>· Kết cấu: {structureLabel}</span>}
              {hanzi.decomposition && (
                <span>
                  · Mã ghép: <span className="font-hanzi">{hanzi.decomposition}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <AudioButton textZh={hanzi.char} label="Nghe chữ" />
          {onOpenStrokePad ? (
            <Button size="sm" variant="secondary" onClick={() => onOpenStrokePad(hanzi.char)}>
              <PenTool className="h-3.5 w-3.5" />
              Tập viết nét
            </Button>
          ) : (
            <Link to={`/hanzi-lab?char=${encodeURIComponent(hanzi.char)}`}>
              <Button size="sm" variant="secondary">
                <PenTool className="h-3.5 w-3.5" />
                Mở Hanzi StrokePad
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Sơ đồ tách thành phần tương tác */}
      {components.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5 text-[var(--brand-jade)]" />
              Tách thành phần cấu tạo (chạm vào từng phần để xem vai trò)
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {components.map((comp, idx) => {
              const style = ROLE_STYLES[comp.role] ?? ROLE_STYLES.unknown;
              const isSelected = idx === selectedCompIdx;
              return (
                <button
                  key={`${comp.char}-${idx}`}
                  type="button"
                  onClick={() => setSelectedCompIdx(idx)}
                  className={`flex min-w-[84px] cursor-pointer flex-col items-center rounded-xl border px-3 py-2 text-center transition-all ${style.cardCls} ${
                    isSelected ? "ring-2 ring-[var(--brand-jade)] ring-offset-1" : "opacity-90 hover:opacity-100"
                  }`}
                >
                  <span className="font-hanzi text-2xl font-bold text-[var(--text-primary)]">
                    {comp.char}
                  </span>
                  <span className="mt-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                    {style.labelVi}
                  </span>
                  {comp.meaningVi && (
                    <span className="text-[11px] text-[var(--text-muted)]">{comp.meaningVi}</span>
                  )}
                </button>
              );
            })}
          </div>

          {activeComp && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-secondary)]">
              <span className="font-hanzi text-sm font-bold text-[var(--text-primary)]">
                {activeComp.char}
              </span>{" "}
              ({ROLE_STYLES[activeComp.role]?.labelVi ?? "Thành phần"}
              {activeComp.pinyin ? ` · đọc gợi ý: ${activeComp.pinyin}` : ""}):{" "}
              <span className="font-medium text-[var(--text-primary)]">
                {activeComp.meaningVi || "Thành phần cấu tạo"}
              </span>
              {activeComp.noteVi ? ` - ${activeComp.noteVi}` : ""}
            </div>
          )}
        </div>
      )}

      {/* Tách bạch 3 lớp: Cấu tạo xác minh | Từ nguyên có nguồn | Mẹo liên tưởng sáng tạo */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
              <Info className="h-3.5 w-3.5 text-[var(--brand-jade)]" />
              Phân tích cấu tạo
            </span>
            <Badge tone={confMeta.tone}>{confMeta.label}</Badge>
          </div>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            {hanzi.attestedAnalysis}
          </p>
          {hanzi.etymologyNoteVi && (
            <p className="border-t border-[var(--border-subtle)] pt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              <strong className="text-[var(--text-primary)]">Ghi chú nguồn gốc:</strong>{" "}
              {hanzi.etymologyNoteVi}
            </p>
          )}
        </div>

        <div className="space-y-2 rounded-lg border border-amber-500/35 bg-amber-500/5 p-3">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
              <Sparkles className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              Mẹo liên tưởng ghi nhớ
            </span>
            <Badge tone="amber">Liên tưởng học tập (phi lịch sử)</Badge>
          </div>

          {userMnemonic && (
            <div className="rounded-md border border-[var(--brand-jade)]/40 bg-[var(--brand-jade-soft)]/35 p-2 text-xs">
              <span className="font-semibold text-[var(--brand-jade)]">Mẹo riêng của bạn: </span>
              <span className="text-[var(--text-primary)]">{userMnemonic}</span>
            </div>
          )}

          {hanzi.pedagogicalMnemonic ? (
            <p className="text-xs leading-relaxed text-[var(--text-primary)]">
              {hanzi.pedagogicalMnemonic}
            </p>
          ) : (
            <p className="text-xs italic text-[var(--text-muted)]">
              Chữ cơ bản dễ nhận diện trực tiếp theo nét, không cần thêm câu chuyện rườm rà.
            </p>
          )}

          {hanzi.modernSenseNoteVi && (
            <p className="text-xs text-[var(--text-secondary)]">
              <strong className="text-[var(--text-primary)]">Nghĩa hiện đại cần phân biệt:</strong>{" "}
              {hanzi.modernSenseNoteVi}
            </p>
          )}

          <div className="pt-1">
            {!editingMnemonic ? (
              <button
                type="button"
                onClick={() => setEditingMnemonic(true)}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[var(--brand-jade)] hover:underline"
              >
                <Edit3 className="h-3 w-3" />
                {userMnemonic ? "Sửa mẹo nhớ của tôi" : "Tạo mẹo nhớ của riêng tôi"}
              </button>
            ) : (
              <div className="space-y-2">
                <textarea
                  rows={2}
                  value={draftMnemonic}
                  onChange={(e) => setDraftMnemonic(e.target.value)}
                  placeholder="Viết câu chuyện hoặc hình ảnh liên tưởng riêng của bạn..."
                  className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                />
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => void saveCustomMnemonic()}>
                    Lưu mẹo riêng
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setEditingMnemonic(false)}>
                    Hủy
                  </Button>
                </div>
              </div>
            )}
            {savedNotice && (
              <p className="mt-1 text-[11px] font-medium text-[var(--brand-jade)]">
                Đã lưu mẹo nhớ cá nhân (không bị ghi đè khi cập nhật học liệu).
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Chữ dễ nhầm & Họ chữ liên quan */}
      {!compact && ((hanzi.confusableDetails && hanzi.confusableDetails.length > 0) || hanzi.confusableChars.length > 0) && (
        <div className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
            <BookOpen className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
            Chữ gần nét / dễ nhầm cần phân biệt
          </div>
          {hanzi.confusableDetails && hanzi.confusableDetails.length > 0 ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {hanzi.confusableDetails.map((cf) => (
                <div
                  key={cf.char}
                  className="flex items-start justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-hanzi text-lg font-bold">{cf.char}</span>
                      <PinyinText pinyin={cf.pinyin} className="text-xs font-semibold" />
                      <span className="text-[var(--text-secondary)]">({cf.viMeaning})</span>
                    </div>
                    <p className="mt-0.5 text-[var(--text-secondary)]">{cf.diffVi}</p>
                  </div>
                  {onSelectRelatedChar && (
                    <Button size="sm" variant="secondary" onClick={() => onSelectRelatedChar(cf.char)}>
                      Xem
                    </Button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {hanzi.confusableChars.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onSelectRelatedChar?.(c)}
                  className="cursor-pointer rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 font-hanzi text-base hover:border-[var(--brand-jade)]"
                >
                  {c}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
