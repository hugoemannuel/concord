-- Eventos de XP multiplicado (issue #728, ADR 0090). Os sorteados ficam aqui
-- antes da hora, para sobreviver a reinício; os disparados pelo time tech
-- também (manual). O feriado nacional é calculado e não entra na tabela.
CREATE TABLE IF NOT EXISTS xp_events (
    id BIGSERIAL PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('weekend', 'happy_hour', 'madrugada', 'surpresa', 'maratona')),
    percent INT NOT NULL CHECK (percent > 100),
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    manual BOOLEAN NOT NULL DEFAULT FALSE,
    cancelled_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS idx_xp_events_ends_at ON xp_events (ends_at);
