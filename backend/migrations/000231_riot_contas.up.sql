-- Conta da Riot informada pela pessoa (internal/riot, ADR 0081): o Riot ID
-- (nome#tag) como a Riot devolveu, o PUUID e a plataforma (br1, na1...).
-- Sem login da Riot: só serve para achar a partida e o resultado no LoL.
CREATE TABLE IF NOT EXISTS riot_contas (
    user_id UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    riot_id TEXT NOT NULL,
    puuid TEXT NOT NULL,
    plataforma TEXT NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
