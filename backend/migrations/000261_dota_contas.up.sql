-- Conta do Dota 2 informada pela pessoa (internal/dota, ADR 0104): o
-- account_id de 32 bits (o Friend ID do Dota; o SteamID64 vira ele) e o nome
-- na Steam quando vinculou. Sem login da Steam: só serve para ler as
-- partidas recentes na OpenDota e resolver os palpites no Dota 2.
CREATE TABLE IF NOT EXISTS dota_contas (
    user_id UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    account_id BIGINT NOT NULL CHECK (account_id BETWEEN 1 AND 4294967295),
    nome TEXT NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
