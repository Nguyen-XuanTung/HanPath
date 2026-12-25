import { Link } from "react-router-dom";
import { cinemaNoteLink } from "./notebookResume";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import { db, type PersonalNoteRecord } from "@db/hanpathDb";
import "@ui/components/learn/learn.css";
import "./pages.css";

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

/** Tags the app adds when a sentence is saved from a reader (source ids, passage numbers, links): not shown as tags. */
const isPersonalTag = (tag: string) =>
  tag !== "reader" && !/^\d+$/.test(tag) && !tag.includes(":") && !tag.startsWith("/") && !/^[a-z]+-\d/.test(tag);
const hasCjk = (t: string) => /[\u3400-\u9fff]/.test(t);
/** WenKai for a title that is Chinese; a Vietnamese title with one character in it stays in the UI font. */
const isChinese = (t: string) => {
  const chars = [...t.replace(/[\s\p{P}]/gu, "")];
  return chars.length > 0 && chars.filter((c) => hasCjk(c)).length / chars.length > 0.6;
};
/** Notes saved from a reader repeat the sentence and its translation; each line is shown once. */
const uniqueLines = (text: string) => [...new Set(text.split("\n").map((l) => l.trim()).filter(Boolean))].join("\n");
/** A reference worth showing: a word or a short label, not an internal id or a JSON key. */
const readableRef = (ref: string) => ref !== "tu-do" && ref.length <= 24 && !/[[\]{}":]/.test(ref) && !/^(v|hp|c|l|gram|story|ser)-/.test(ref);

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
  // The form is open beside the list on a wide screen; on a phone the notes come first and the form opens on demand.
  const [formOpen, setFormOpen] = useState(() => typeof window !== "undefined" && window.matchMedia?.("(min-width: 64rem)").matches === true);
  const titleRef = useRef<HTMLInputElement>(null);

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
      for (const t of n.tags) if (isPersonalTag(t)) set.add(t);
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
    setFormOpen(true);
    requestAnimationFrame(() => {
      titleRef.current?.scrollIntoView?.({ block: "center" });
      titleRef.current?.focus({ preventScroll: true });
    });
  };

  const handleDelete = async (n: PersonalNoteRecord) => {
    if (!window.confirm(`Xoá ghi chú "${n.title}"?`)) return;
    await db.notes.delete(n.id);
    if (editingId === n.id) resetForm();
    await loadNotes();
  };

  const form = (
    <form onSubmit={(e) => void handleSave(e)} className="hp-form">
      <label className="hp-field">
        <span>Tiêu đề</span>
        <input
          ref={titleRef}
          id="note-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ví dụ: Phân biệt 二 và 两 khi đếm"
          className="hp-input"
        />
      </label>
      <label className="hp-field">
        <span>Nội dung</span>
        <textarea
          id="note-content"
          rows={5}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Câu tự đặt, điểm dễ nhầm, cách bạn nhớ"
          className="hp-input"
        />
      </label>
      <div className="hp-form-row">
        <label className="hp-field">
          <span>Loại</span>
          <select
            id="note-type"
            value={entityType}
            onChange={(e) => setEntityType(e.target.value as PersonalNoteRecord["entityType"])}
            className="hp-input"
          >
            {Object.entries(ENTITY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </label>
        <label className="hp-field">
          <span>Từ hoặc chữ liên quan</span>
          <input
            id="note-ref"
            type="text"
            value={entityId}
            onChange={(e) => setEntityId(e.target.value)}
            placeholder="把, 明, HSK 2"
            className="hp-input"
          />
        </label>
      </div>
      <label className="hp-field">
        <span>Thẻ <small>(cách nhau bằng dấu phẩy)</small></span>
        <input
          id="note-tags"
          type="text"
          value={tagsRaw}
          onChange={(e) => setTagsRaw(e.target.value)}
          placeholder="hsk2, luong-tu, hay-nham"
          className="hp-input"
        />
      </label>
      <div className="hp-row">
        <button type="submit" className="hp-btn" disabled={!title.trim() || !content.trim()}>
          <Plus size={16} aria-hidden="true" />
          {editingId ? "Lưu thay đổi" : "Thêm ghi chú"}
        </button>
        {editingId && (
          <button type="button" className="hp-btn-ghost" onClick={resetForm}>Hủy sửa</button>
        )}
      </div>
    </form>
  );

  return (
    <div className="hp-page hp-notes-page">
      <header className="hp-page-head">
        <div>
          <h1>Ghi chú cá nhân</h1>
          <p className="hp-page-meta">
            {notes.length ? `${notes.length} ghi chú. ` : ""}Mẹo nhớ, điểm dễ nhầm và câu tự đặt; câu lưu khi đọc truyện cũng nằm ở đây. Ghi chú có trong bản sao lưu.
          </p>
        </div>
      </header>

      <div className="hp-notes-grid">
        <section className="hp-notes-list" aria-label="Danh sách ghi chú">
          {notes.length > 0 && (
            <div className="hp-notes-filters">
              <label className="hp-search">
                <Search size={17} aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="Tìm trong ghi chú"
                  placeholder="Tìm tiêu đề, nội dung hoặc từ khóa..."
                  className="hp-input"
                />
              </label>
              <select
                aria-label="Lọc theo phân loại"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as "all" | PersonalNoteRecord["entityType"])}
                className="hp-input"
              >
                <option value="all">Mọi loại</option>
                {Object.entries(ENTITY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
              {allTags.length > 0 && (
                <select aria-label="Lọc theo thẻ" value={tagFilter} onChange={(e) => setTagFilter(e.target.value)} className="hp-input">
                  <option value="all">Mọi thẻ</option>
                  {allTags.map((t) => (
                    <option key={t} value={t}>#{t}</option>
                  ))}
                </select>
              )}
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="hp-empty">
              {notes.length === 0 ? (
                <><b>Chưa có ghi chú nào.</b>Viết ghi chú ở mục bên cạnh, hoặc lưu một câu khi đọc truyện.</>
              ) : (
                <>Không có ghi chú khớp bộ lọc.</>
              )}
            </div>
          ) : (
            <ul className="hp-notes">
              {filtered.map((n) => {
                const story = n.tags.map((t) => /^story:([a-z0-9-]+)$/.exec(t)?.[1]).find(Boolean);
                const ownTags = n.tags.filter(isPersonalTag);
                return (
                  <li key={n.id} className={editingId === n.id ? "is-editing" : undefined}>
                    <div className="hp-notes-top">
                      <p className="hp-notes-kicker">
                        {ENTITY_LABELS[n.entityType]}
                        {readableRef(n.entityId) && <> · <span lang={hasCjk(n.entityId) ? "zh-Hans" : undefined}>{n.entityId}</span></>}
                        <span> · {new Date(n.updatedAt).toLocaleDateString("vi-VN")}</span>
                      </p>
                      <div className="hp-notes-actions">
                        <button type="button" className="hp-textbtn" onClick={() => handleEdit(n)}>Sửa</button>
                        <button type="button" className="hp-icon-btn hp-dict-delete" aria-label={`Xoá ghi chú ${n.title}`} onClick={() => void handleDelete(n)}>
                          <Trash2 size={17} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <h2 lang={isChinese(n.title) ? "zh-Hans" : undefined} className={isChinese(n.title) ? "hp-zh is-zh" : undefined}>{n.title}</h2>
                    <p className="hp-notes-body">{uniqueLines(n.content)}</p>
                    {(story || ownTags.length > 0 || n.tags.some((t) => cinemaNoteLink(t) || /^cinema:local-[a-z0-9]+-[0-9]+$/.test(t))) && (
                      <p className="hp-notes-links">
                        {story && <Link className="hp-link" to={`/stories/${story}`}>Mở truyện</Link>}
                        {n.tags.map((tag) => {
                          const source = cinemaNoteLink(tag);
                          return source ? <Link key={tag} className="hp-link" to={source.href}>Xem lại {source.title} tại {source.seconds}s</Link> : null;
                        })}
                        {n.tags.some((tag) => /^cinema:local-[a-z0-9]+-[0-9]+$/.test(tag)) && <span className="hp-meta">Chọn lại video trên thiết bị để xem tiếp.</span>}
                        {ownTags.map((tag) => <span key={tag} className="hp-tag">#{tag}</span>)}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <details className="hp-notes-form" open={formOpen} onToggle={(e) => setFormOpen((e.currentTarget as HTMLDetailsElement).open)}>
          <summary>{editingId ? "Sửa ghi chú" : "Viết ghi chú mới"}</summary>
          {form}
        </details>
      </div>
    </div>
  );
};
