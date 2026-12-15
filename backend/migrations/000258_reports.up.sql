-- Denúncias de mensagens e perfis (#792, ADR 0102): guarda o snapshot
-- imutável da evidência no momento da denúncia e roteia para os admins do
-- servidor ou diretamente para a equipe da Salinha.
CREATE TABLE reports (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    target_type       TEXT NOT NULL CHECK (target_type IN ('message', 'profile')),
    destination       TEXT NOT NULL CHECK (destination IN ('server', 'salinha')),
    status            TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
    category          TEXT NOT NULL,
    details           TEXT NOT NULL DEFAULT '' CHECK (char_length(details) <= 500),
    reporter_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reported_user_id  UUID REFERENCES users(id) ON DELETE SET NULL,
    server_id         UUID REFERENCES servers(id) ON DELETE SET NULL,
    channel_id        UUID REFERENCES channels(id) ON DELETE SET NULL,
    conversation_id   UUID REFERENCES conversations(id) ON DELETE SET NULL,
    message_id        UUID REFERENCES messages(id) ON DELETE SET NULL,
    evidence_snapshot JSONB NOT NULL,
    resolution_note   TEXT NOT NULL DEFAULT '' CHECK (char_length(resolution_note) <= 500),
    resolved_by       UUID REFERENCES users(id) ON DELETE SET NULL,
    resolved_at       TIMESTAMPTZ,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Evita denúncias repetidas abertas pelo mesmo autor para o mesmo alvo e destino.
CREATE UNIQUE INDEX reports_one_open_message
    ON reports (reporter_id, message_id, destination)
    WHERE status = 'open' AND target_type = 'message' AND message_id IS NOT NULL;

CREATE UNIQUE INDEX reports_one_open_profile
    ON reports (reporter_id, reported_user_id, destination, COALESCE(server_id, '00000000-0000-0000-0000-000000000000'::uuid))
    WHERE status = 'open' AND target_type = 'profile' AND reported_user_id IS NOT NULL;

-- Filas de análise do servidor e da Salinha.
CREATE INDEX reports_server_queue
    ON reports (server_id, status, created_at DESC)
    WHERE destination = 'server';

CREATE INDEX reports_salinha_queue
    ON reports (status, created_at DESC)
    WHERE destination = 'salinha';
