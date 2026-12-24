-- Avisos e punições do time da Salinha a partir de uma denúncia (ADR 0132).
-- O estado "suspensa" continua em users.suspended_at (ADR 0097); aqui ficam o
-- motivo, o prazo, se é banimento e o histórico da denúncia.
CREATE TABLE report_notices (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_id    UUID NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
    user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rule         TEXT NOT NULL,
    items        TEXT[] NOT NULL DEFAULT '{}',
    body         TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
    deadline     TIMESTAMPTZ NOT NULL,
    explanation  TEXT NOT NULL DEFAULT '' CHECK (char_length(explanation) <= 500),
    explained_at TIMESTAMPTZ,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX report_notices_report ON report_notices (report_id, created_at DESC);
CREATE INDEX report_notices_user ON report_notices (user_id);

CREATE TABLE account_punishments (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    report_id  UUID REFERENCES reports(id) ON DELETE SET NULL,
    kind       TEXT NOT NULL CHECK (kind IN ('suspensao', 'banimento')),
    reason     TEXT NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 200),
    ends_at    TIMESTAMPTZ,
    servers    JSONB NOT NULL DEFAULT '[]',
    lifted_at  TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Uma punição valendo por conta.
CREATE UNIQUE INDEX account_punishments_active ON account_punishments (user_id) WHERE lifted_at IS NULL;
CREATE INDEX account_punishments_report ON account_punishments (report_id);

CREATE TABLE report_events (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    report_id  UUID NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
    actor_id   UUID REFERENCES users(id) ON DELETE SET NULL,
    kind       TEXT NOT NULL,
    detail     JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX report_events_report ON report_events (report_id, id);
