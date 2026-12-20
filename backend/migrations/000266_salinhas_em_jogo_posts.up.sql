-- Salinhas em Jogo v2 (#829): o Salinha Bot posta a partida nos canais.
-- salinhas_post_channel_id: o canal de texto em que o servidor recebe os
-- convites de outros servidores (nulo = o primeiro canal de texto).
ALTER TABLE servers ADD COLUMN IF NOT EXISTS salinhas_post_channel_id UUID NULL REFERENCES channels (id) ON DELETE SET NULL;

-- origin: o endereço do app de quem publicou, para os links das DMs do varredor.
-- reminded_at: quando saiu o aviso de 10 minutos antes (uma vez por partida).
ALTER TABLE sej_matches ADD COLUMN IF NOT EXISTS origin TEXT NOT NULL DEFAULT '';
ALTER TABLE sej_matches ADD COLUMN IF NOT EXISTS reminded_at TIMESTAMPTZ NULL;
CREATE INDEX IF NOT EXISTS idx_sej_matches_remind ON sej_matches (starts_at) WHERE status = 'open' AND reminded_at IS NULL;
