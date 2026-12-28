ALTER TABLE servers
  ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS suspended_reason TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_servers_suspended_at
  ON servers (suspended_at)
  WHERE suspended_at IS NOT NULL;
