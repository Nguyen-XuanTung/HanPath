CREATE TABLE IF NOT EXISTS sync_snapshots (
  user_email TEXT PRIMARY KEY,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL,
  payload_json TEXT NOT NULL
);
