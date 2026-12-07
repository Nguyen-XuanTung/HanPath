import type { ContentStateRecord } from "@db/hanpathDb";

/**
 * Bảo vệ dữ liệu người học khi học liệu được biên soạn lại hoặc sửa chữa lỗi nhân bản:
 * giữ nguyên bookmark, đánh dấu ôn lại, ghi chú và bộ sưu tập, đồng thời không chuyển
 * trạng thái "đã đọc / đã xem" từ nội dung cũ sang phiên bản nội dung mới vừa thay thế.
 */
export function reconcileContentRevision(params: {
  existing: ContentStateRecord | undefined;
  nextRevision?: number;
}): Pick<ContentStateRecord, "consumptionStatus" | "practiceStatus" | "seenContentRevision"> {
  const targetRev = params.nextRevision ?? 1;
  const ex = params.existing;
  if (!ex) {
    return {
      consumptionStatus: "reading",
      practiceStatus: "none",
      seenContentRevision: targetRev
    };
  }
  const seenRev = ex.seenContentRevision ?? 1;
  if (targetRev > seenRev) {
    return {
      consumptionStatus: "reading",
      practiceStatus: "none",
      seenContentRevision: targetRev
    };
  }
  return {
    consumptionStatus: ex.consumptionStatus,
    practiceStatus: ex.practiceStatus,
    seenContentRevision: seenRev
  };
}
