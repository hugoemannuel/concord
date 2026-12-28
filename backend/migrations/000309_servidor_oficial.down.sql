DROP TABLE IF EXISTS official_server_intros;
DROP INDEX IF EXISTS uq_servers_official;
ALTER TABLE servers DROP COLUMN IF EXISTS official;
