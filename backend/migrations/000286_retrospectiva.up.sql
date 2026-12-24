-- Retrospectiva do ano (docs/adr/0125): os contadores que somam desde sempre
-- (tempo em call, ao vivo, presentes), copiados uma vez na virada do ano para
-- o que veio depois não entrar na conta.
CREATE TABLE IF NOT EXISTS retrospectiva_contadores (
    year SMALLINT NOT NULL,
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    voice_seconds BIGINT NOT NULL DEFAULT 0,
    longest_session_seconds BIGINT NOT NULL DEFAULT 0,
    stream_seconds BIGINT NOT NULL DEFAULT 0,
    gifts_caught BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (year, user_id)
);

-- A exclusão da conta apaga pela pessoa.
CREATE INDEX IF NOT EXISTS idx_retrospectiva_contadores_user ON retrospectiva_contadores (user_id);
