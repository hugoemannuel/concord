-- Jogos sugeridos para os servidores de jogos da Salinha (internal/gamesuggestion):
-- qualquer conta sugere, só o time tech vê a lista.
CREATE TABLE IF NOT EXISTS sugestoes_jogos (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    jogo TEXT NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS sugestoes_jogos_criado_em ON sugestoes_jogos (criado_em DESC);
