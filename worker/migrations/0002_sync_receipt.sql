-- Operation receipt for the last committed atomic snapshot. Legacy rows remain intact.
ALTER TABLE sync_snapshots ADD COLUMN last_operation_id TEXT;
