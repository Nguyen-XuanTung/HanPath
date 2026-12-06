import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BookmarkPlus, Trash2 } from "lucide-react";
import { db, type BookmarkRecord } from "@db/hanpathDb";
import { Badge, Button, Card, PageHeader } from "@ui/components/Primitives";

const TYPE_LABELS: Record<BookmarkRecord["entityType"], string> = {
  vocab: "Từ vựng",
  hanzi: "Chữ Hán",
  grammar: "Ngữ pháp",
  reading: "Bài đọc",
  topic: "Chủ đề",
  confusable: "Từ dễ nhầm",
  story: "Truyện tiếng Trung",
  video: "Video",
  world: "Khám phá",
  what_if: "What If?",
  playbook: "Bộ khung",
  chunk: "Cụm từ ngữ cảnh"
};

export const BookmarksPage: React.FC = () => {
  const [bookmarks, setBookmarks] = useState<BookmarkRecord[]>([]);
  const [collectionFilter, setCollectionFilter] = useState("all");
  const [label, setLabel] = useState("");
  const [entityType, setEntityType] = useState<BookmarkRecord["entityType"]>("vocab");
  const [entityId, setEntityId] = useState("");
  const [collection, setCollection] = useState("Ôn cuối tuần");

  const reload = async () => {
    const list = await db.bookmarks.orderBy("createdAt").reverse().toArray();
    setBookmarks(list);
  };

  useEffect(() => {
    void reload();
  }, []);

  const collections = useMemo(() => {
    return [...new Set(bookmarks.map((b) => b.collection))].sort();
  }, [bookmarks]);

  const filtered = useMemo(
    () =>
      bookmarks.filter((b) => collectionFilter === "all" || b.collection === collectionFilter),
    [bookmarks, collectionFilter]
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    await db.bookmarks.put({
      id: `bm-${Date.now()}`,
      entityType,
      entityId: entityId.trim() || label.trim(),
      label: label.trim(),
      collection: collection.trim() || "Mặc định",
      createdAt: new Date().toISOString()
    });
    setLabel("");
    setEntityId("");
    await reload();
  };

  const handleRemove = async (id: string) => {
    await db.bookmarks.delete(id);
    await reload();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Đánh dấu của tôi"
        subtitle="Lưu giữ từ vựng, chữ Hán, điểm ngữ pháp hoặc bài đọc cần ôn kỹ, gom theo bộ sưu tập và chuyển sang in bài tập khổ A4."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to="/review">
              <Button size="sm" variant="secondary">
                Ôn tập ngay
              </Button>
            </Link>
            <Link to="/workbook">
              <Button size="sm">In phiếu ôn tập A4</Button>
            </Link>
          </div>
        }
      />

      <Card>
        <form onSubmit={(e) => void handleAdd(e)} className="grid gap-3 md:grid-cols-[150px_1fr_1fr_180px_auto] md:items-end">
          <div>
            <label htmlFor="bm-type" className="text-xs font-medium text-[var(--text-secondary)]">
              Loại mục
            </label>
            <select
              id="bm-type"
              value={entityType}
              onChange={(e) => setEntityType(e.target.value as BookmarkRecord["entityType"])}
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs"
            >
              {Object.entries(TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="bm-label" className="text-xs font-medium text-[var(--text-secondary)]">
              Tên hiển thị
            </label>
            <input
              id="bm-label"
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Ví dụ: 把 - Câu xử lý"
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label htmlFor="bm-id" className="text-xs font-medium text-[var(--text-secondary)]">
              Chữ Hán / Mã
            </label>
            <input
              id="bm-id"
              type="text"
              value={entityId}
              onChange={(e) => setEntityId(e.target.value)}
              placeholder="Ví dụ: 把"
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label htmlFor="bm-col" className="text-xs font-medium text-[var(--text-secondary)]">
              Nhóm bộ sưu tập
            </label>
            <input
              id="bm-col"
              type="text"
              value={collection}
              onChange={(e) => setCollection(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
            />
          </div>
          <Button type="submit" size="sm">
            <BookmarkPlus className="h-3.5 w-3.5" />
            Lưu đánh dấu
          </Button>
        </form>
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={collectionFilter === "all" ? "primary" : "secondary"}
          onClick={() => setCollectionFilter("all")}
        >
          Tất cả ({bookmarks.length})
        </Button>
        {collections.map((c) => (
          <Button
            key={c}
            size="sm"
            variant={collectionFilter === c ? "primary" : "secondary"}
            onClick={() => setCollectionFilter(c)}
          >
            {c}
          </Button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <Card className="text-sm text-[var(--text-secondary)]">
          Chưa có mục đánh dấu nào trong nhóm này.
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((b) => (
            <Card key={b.id} className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex flex-wrap gap-1.5">
                  <Badge tone="jade">{TYPE_LABELS[b.entityType]}</Badge>
                  <Badge tone="neutral">{b.collection}</Badge>
                </div>
                <div className="font-semibold text-sm">{b.label}</div>
                <div className="text-xs text-[var(--text-muted)]">Mã tham chiếu: {b.entityId}</div>
              </div>
              <Button size="sm" variant="ghost" onClick={() => void handleRemove(b.id)}>
                <Trash2 className="h-3.5 w-3.5 text-[var(--accent-seal)]" />
              </Button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
