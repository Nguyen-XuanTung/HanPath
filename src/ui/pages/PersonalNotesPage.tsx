import { Link } from "react-router-dom";
import { cinemaNoteLink } from "./notebookResume";
import React, { useEffect, useMemo, useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import { db, type PersonalNoteRecord } from "@db/hanpathDb";
import { Badge, Button, Card, PageHeader } from "@ui/components/Primitives";

const ENTITY_LABELS: Record<PersonalNoteRecord["entityType"], string> = {
  vocab: "Từ vựng",
  hanzi: "Chữ Hán",
  grammar: "Ngữ pháp",
  reading: "Bài đọc",
  topic: "Chủ đề",
  general: "Ghi chú chung",
  story: "Truyện tiếng Trung",
  video: "Video",
  world: "Khám phá",
  what_if: "What If?",
  playbook: "Bộ khung",
  chunk: "Cụm từ ngữ cảnh"
};

export const PersonalNotesPage: React.FC = () => {
  const [notes, setNotes] = useState<PersonalNoteRecord[]>([]);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | PersonalNoteRecord["entityType"]>("all");
  const [tagFilter, setTagFilter] = useState("all");

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [entityType, setEntityType] = useState<PersonalNoteRecord["entityType"]>("general");
  const [entityId, setEntityId] = useState("");
  const [tagsRaw, setTagsRaw] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const loadNotes = async () => {
    const rows = await db.notes.orderBy("updatedAt").reverse().toArray();
    setNotes(rows);
  };

  useEffect(() => {
    void loadNotes();
  }, []);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const n of notes) {
      for (const t of n.tags) set.add(t);
    }
    return [...set].sort();
  }, [notes]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes.filter((n) => {
      if (typeFilter !== "all" && n.entityType !== typeFilter) return false;
      if (tagFilter !== "all" && !n.tags.includes(tagFilter)) return false;
      if (
        q &&
        !n.title.toLowerCase().includes(q) &&
        !n.content.toLowerCase().includes(q) &&
        !n.entityId.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [notes, query, typeFilter, tagFilter]);

  const resetForm = () => {
    setTitle("");
    setContent("");
    setEntityType("general");
    setEntityId("");
    setTagsRaw("");
    setEditingId(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    const tags = tagsRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const record: PersonalNoteRecord = {
      id: editingId ?? `note-${Date.now()}`,
      entityType,
      entityId: entityId.trim() || "tu-do",
      title: title.trim(),
      content: content.trim(),
      tags,
      updatedAt: new Date().toISOString()
    };
    await db.notes.put(record);
    resetForm();
    await loadNotes();
  };

  const handleEdit = (n: PersonalNoteRecord) => {
    setEditingId(n.id);
    setTitle(n.title);
    setContent(n.content);
    setEntityType(n.entityType);
    setEntityId(n.entityId);
    setTagsRaw(n.tags.join(", "));
  };

  const handleDelete = async (id: string) => {
    await db.notes.delete(id);
    if (editingId === id) resetForm();
    await loadNotes();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ghi chú cá nhân"
        subtitle="Lưu mẹo nhớ, điểm dễ nhầm và ví dụ tự đặt gắn với từ vựng, chữ Hán, ngữ pháp hoặc bài đọc. Dữ liệu nằm trong IndexedDB và đi kèm bản sao lưu."
      />

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <Card className="h-fit space-y-3">
          <h2 className="text-sm font-semibold">
            {editingId ? "Cập nhật ghi chú" : "Tạo ghi chú mới"}
          </h2>
          <form onSubmit={(e) => void handleSave(e)} className="space-y-3">
            <div>
              <label htmlFor="note-title" className="text-xs font-medium text-[var(--text-secondary)]">
                Tiêu đề
              </label>
              <input
                id="note-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ví dụ: Phân biệt 二 và 两 khi đếm"
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
              />
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <div>
                <label htmlFor="note-type" className="text-xs font-medium text-[var(--text-secondary)]">
                  Phân loại
                </label>
                <select
                  id="note-type"
                  value={entityType}
                  onChange={(e) => setEntityType(e.target.value as PersonalNoteRecord["entityType"])}
                  className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs"
                >
                  {Object.entries(ENTITY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="note-ref" className="text-xs font-medium text-[var(--text-secondary)]">
                  Mã hoặc từ liên quan
                </label>
                <input
                  id="note-ref"
                  type="text"
                  value={entityId}
                  onChange={(e) => setEntityId(e.target.value)}
                  placeholder="Ví dụ: 把, 明, HSK 2"
                  className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label htmlFor="note-content" className="text-xs font-medium text-[var(--text-secondary)]">
                Nội dung ghi chú
              </label>
              <textarea
                id="note-content"
                rows={4}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Viết lại ví dụ hoặc lưu ý tự kiểm chứng của em..."
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2.5 text-xs"
              />
            </div>

            <div>
              <label htmlFor="note-tags" className="text-xs font-medium text-[var(--text-secondary)]">
                Thẻ (cách nhau bằng dấu phẩy)
              </label>
              <input
                id="note-tags"
                type="text"
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
                placeholder="hsk2, luong-tu, hay-nham"
                className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm">
                <Plus className="h-3.5 w-3.5" />
                {editingId ? "Lưu thay đổi" : "Thêm ghi chú"}
              </Button>
              {editingId && (
                <Button type="button" size="sm" variant="secondary" onClick={resetForm}>
                  Hủy sửa
                </Button>
              )}
            </div>
          </form>
        </Card>

        <div className="space-y-4">
          <Card padding="sm" className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm tiêu đề, nội dung hoặc từ khóa..."
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] py-1.5 pl-8 pr-3 text-xs"
              />
            </div>

            <select
              aria-label="Lọc theo phân loại"
              value={typeFilter}
              onChange={(e) =>
                setTypeFilter(e.target.value as "all" | PersonalNoteRecord["entityType"])
              }
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
            >
              <option value="all">Tất cả loại</option>
              {Object.entries(ENTITY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>

            <select
              aria-label="Lọc theo thẻ"
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
            >
              <option value="all">Mọi thẻ ({allTags.length})</option>
              {allTags.map((t) => (
                <option key={t} value={t}>
                  #{t}
                </option>
              ))}
            </select>
          </Card>

          {filtered.length === 0 ? (
            <Card className="text-sm text-[var(--text-secondary)]">
              Chưa có ghi chú nào. Em có thể tạo ghi chú từ biểu mẫu bên trái hoặc khi đọc bài trong Đọc hiểu.
            </Card>
          ) : (
            <div className="grid gap-3">
              {filtered.map((n) => (
                <Card key={n.id} className="space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone="jade">{ENTITY_LABELS[n.entityType]}</Badge>
                        <Badge tone="neutral">{n.entityId}</Badge>
                        {n.tags.some(tag => /^cinema:local-[a-z0-9]+-[0-9]+$/.test(tag)) && <span>Chọn lại video trên thiết bị để xem tiếp.</span>}
                        {n.tags.map((tag) => { const source = cinemaNoteLink(tag); return source ? <Link key={tag} className="underline" to={source.href}>Xem lại {source.title} tại {source.seconds}s</Link> : (
                          <span
                            key={tag}
                            className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] text-[var(--text-muted)]"
                          >
                            #{tag}
                          </span>
                        ); })}
                      </div>
                      <h3 className="text-sm font-semibold">{n.title}</h3>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button size="sm" variant="ghost" onClick={() => handleEdit(n)}>
                        Sửa
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => void handleDelete(n.id)}>
                        <Trash2 className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
                      </Button>
                    </div>
                  </div>
                  <p className="whitespace-pre-wrap text-xs leading-relaxed text-[var(--text-secondary)]">
                    {n.content}
                  </p>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    Cập nhật: {new Date(n.updatedAt).toLocaleString("vi-VN")}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
