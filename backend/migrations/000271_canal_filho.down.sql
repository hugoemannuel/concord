-- Tópicos e fóruns (com as mensagens deles) não cabem no schema antigo.
DELETE FROM channels WHERE type IN ('topic', 'forum');
DROP INDEX IF EXISTS idx_channels_parent;
ALTER TABLE channels DROP CONSTRAINT IF EXISTS channels_server_id_name_key;
ALTER TABLE channels ADD CONSTRAINT channels_server_id_name_key UNIQUE (server_id, name);
DROP INDEX IF EXISTS idx_channels_name_per_server;
ALTER TABLE channels DROP CONSTRAINT IF EXISTS channels_parent_check;
ALTER TABLE channels DROP CONSTRAINT IF EXISTS channels_type_check;
ALTER TABLE channels ADD CONSTRAINT channels_type_check CHECK (type IN ('text', 'voice'));
ALTER TABLE channels DROP COLUMN IF EXISTS parent_id;
