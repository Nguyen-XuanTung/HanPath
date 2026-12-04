import { exportBackup, importBackup, type BackupPayload } from "@db/backup";

export interface SupabaseSyncConfig {
  supabaseUrl: string;
  anonOrAccessToken: string;
  userId: string;
}

/**
 * Bộ đồng bộ tùy chọn lên Supabase.
 * Mặc định luôn tắt; chỉ gửi dữ liệu khi người học chủ động bật và cung cấp URL/token hợp lệ.
 */
export async function pushBackupToSupabase(
  config: SupabaseSyncConfig
): Promise<{ ok: boolean; syncedRecords: number; messageVi: string }> {
  const url = config.supabaseUrl.trim().replace(/\/+$/, "");
  if (!url.startsWith("https://") || !config.anonOrAccessToken.trim() || !config.userId.trim()) {
    return {
      ok: false,
      syncedRecords: 0,
      messageVi: "Thiếu Supabase HTTPS URL, Access Token hoặc User ID hợp lệ."
    };
  }

  const backup = await exportBackup();
  const res = await fetch(`${url}/rest/v1/hanpath_backups?on_conflict=user_id`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: config.anonOrAccessToken.trim(),
      Authorization: `Bearer ${config.anonOrAccessToken.trim()}`,
      Prefer: "resolution=merge-duplicates"
    },
    body: JSON.stringify({
      user_id: config.userId.trim(),
      payload: backup,
      updated_at: new Date().toISOString()
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    return {
      ok: false,
      syncedRecords: 0,
      messageVi: `Không thể đồng bộ lên Supabase (${res.status}): ${errText.slice(0, 120)}`
    };
  }

  return {
    ok: true,
    syncedRecords:
      backup.data.fsrsCards.length +
      backup.data.errors.length +
      backup.data.lessonProgress.length +
      backup.data.notes.length,
    messageVi: "Đã đẩy bản sao lưu IndexedDB lên Supabase thành công."
  };
}

export async function pullBackupFromSupabase(
  config: SupabaseSyncConfig
): Promise<{ ok: boolean; importedRecords: number; messageVi: string }> {
  const url = config.supabaseUrl.trim().replace(/\/+$/, "");
  if (!url.startsWith("https://") || !config.anonOrAccessToken.trim() || !config.userId.trim()) {
    return {
      ok: false,
      importedRecords: 0,
      messageVi: "Thiếu Supabase HTTPS URL, Access Token hoặc User ID hợp lệ."
    };
  }

  const res = await fetch(
    `${url}/rest/v1/hanpath_backups?user_id=eq.${encodeURIComponent(config.userId.trim())}&select=payload`,
    {
      headers: {
        apikey: config.anonOrAccessToken.trim(),
        Authorization: `Bearer ${config.anonOrAccessToken.trim()}`
      }
    }
  );

  if (!res.ok) {
    return {
      ok: false,
      importedRecords: 0,
      messageVi: `Không tải được dữ liệu từ Supabase (${res.status}).`
    };
  }

  const rows = (await res.json()) as Array<{ payload?: BackupPayload }>;
  const first = rows[0];
  if (!first?.payload) {
    return {
      ok: false,
      importedRecords: 0,
      messageVi: "Chưa tìm thấy bản sao lưu nào cho tài khoản này trên Supabase."
    };
  }

  const imported = await importBackup(JSON.stringify(first.payload));
  return {
    ok: true,
    importedRecords: imported.importedRecords,
    messageVi: `Đã khôi phục ${imported.importedRecords} bản ghi từ Supabase.`
  };
}
