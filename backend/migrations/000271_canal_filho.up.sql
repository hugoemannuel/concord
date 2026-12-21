-- Tópico e canal de fórum (ADR 0115): o tópico é um canal filho (parent_id), com
-- as mensagens, anexos e fixadas que todo canal já tem.
ALTER TABLE channels ADD COLUMN IF NOT EXISTS parent_id UUID NULL REFERENCES channels (id) ON DELETE CASCADE;

ALTER TABLE channels DROP CONSTRAINT IF EXISTS channels_type_check;
ALTER TABLE channels ADD CONSTRAINT channels_type_check CHECK (type IN ('text', 'voice', 'forum', 'topic'));

-- Só tópico tem pai, e todo tópico tem um.
ALTER TABLE channels DROP CONSTRAINT IF EXISTS channels_parent_check;
ALTER TABLE channels ADD CONSTRAINT channels_parent_check CHECK ((type = 'topic') = (parent_id IS NOT NULL));

-- O nome continua único entre os canais do servidor; tópicos podem repetir.
CREATE UNIQUE INDEX IF NOT EXISTS idx_channels_name_per_server ON channels (server_id, name) WHERE parent_id IS NULL;
ALTER TABLE channels DROP CONSTRAINT IF EXISTS channels_server_id_name_key;

CREATE INDEX IF NOT EXISTS idx_channels_parent ON channels (parent_id) WHERE parent_id IS NOT NULL;
