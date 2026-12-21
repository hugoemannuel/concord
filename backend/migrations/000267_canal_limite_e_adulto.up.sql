-- Limite de pessoas no canal de voz (0 = sem limite). Só de expandir: o
-- binário anterior ignora a coluna.
ALTER TABLE channels
    ADD COLUMN IF NOT EXISTS user_limit SMALLINT NOT NULL DEFAULT 0 CHECK (user_limit BETWEEN 0 AND 99);
