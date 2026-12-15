-- Conta de Counter-Strike 2 informada pela pessoa (internal/cs2, ADR 0099):
-- o nickname e o player_id na FACEIT quando vinculou. Sem login: só serve
-- para ler o histórico de partidas na FACEIT Data API e resolver os
-- palpites no CS2.
CREATE TABLE IF NOT EXISTS cs2_contas (
    user_id UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    faceit_nickname TEXT NOT NULL,
    faceit_player_id TEXT NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
