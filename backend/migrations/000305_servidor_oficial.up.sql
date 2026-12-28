-- O servidor oficial da Salinha (docs/adr/0144): toda conta nova nasce dentro dele.
-- Por isso ele não conta como "servidor em comum" nem entra no rank. No máximo um.
ALTER TABLE servers ADD COLUMN IF NOT EXISTS official BOOLEAN NOT NULL DEFAULT FALSE;
CREATE UNIQUE INDEX IF NOT EXISTS uq_servers_official ON servers (official) WHERE official;

-- Quem já respondeu à janela da primeira abertura (continuar ou sair). Fica por
-- conta, e não por membro: sair e voltar não mostra a janela de novo.
CREATE TABLE IF NOT EXISTS official_server_intros (
    user_id UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- O da Salinha. Num servidor próprio este id não existe e nada muda.
UPDATE servers SET official = TRUE WHERE id = '4458abf9-b65c-52f1-aaf1-4665baa7d38e';

-- Quem já está nele (a equipe) entrou por escolha: sem janela e sem segunda chegada.
INSERT INTO official_server_intros (user_id)
SELECT m.user_id
FROM server_members m
JOIN servers s ON s.id = m.server_id AND s.official
JOIN users u ON u.id = m.user_id AND NOT u.is_bot
ON CONFLICT DO NOTHING;
