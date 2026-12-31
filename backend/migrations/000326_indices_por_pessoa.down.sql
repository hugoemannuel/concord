CREATE INDEX IF NOT EXISTS idx_apm_endpoint_windows_at ON apm_endpoint_windows (window_at DESC);
DROP INDEX IF EXISTS idx_friendships_addressee;
DROP INDEX IF EXISTS idx_server_members_user;
