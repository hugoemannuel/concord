DROP INDEX IF EXISTS idx_servers_suspended_at;

ALTER TABLE servers
  DROP COLUMN IF EXISTS suspended_reason,
  DROP COLUMN IF EXISTS suspended_at;
