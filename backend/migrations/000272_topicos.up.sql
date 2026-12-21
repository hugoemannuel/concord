-- O que só o tópico tem (a linha dele em channels guarda nome, autor e datas).
CREATE TABLE IF NOT EXISTS topics (
    channel_id UUID PRIMARY KEY REFERENCES channels (id) ON DELETE CASCADE,
    parent_id UUID NOT NULL REFERENCES channels (id) ON DELETE CASCADE,
    -- Mensagem do canal que deu origem ao tópico; apagada, o tópico fica.
    source_message_id UUID NULL REFERENCES messages (id) ON DELETE SET NULL,
    -- Primeira mensagem de um post de fórum (o começo e a imagem da lista).
    first_message_id UUID NULL REFERENCES messages (id) ON DELETE SET NULL,
    auto_archive_minutes INTEGER NOT NULL DEFAULT 1440 CHECK (auto_archive_minutes IN (60, 1440, 4320, 10080)),
    -- Fechado à mão. locked: fechado por moderador, só moderador reabre.
    closed_at TIMESTAMPTZ NULL,
    locked BOOLEAN NOT NULL DEFAULT FALSE,
    pinned_at TIMESTAMPTZ NULL,
    message_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Uma mensagem só abre um tópico.
CREATE UNIQUE INDEX IF NOT EXISTS idx_topics_source_message ON topics (source_message_id) WHERE source_message_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_topics_first_message ON topics (first_message_id) WHERE first_message_id IS NOT NULL;
-- As duas ordens da lista, com o id desempatando o cursor.
CREATE INDEX IF NOT EXISTS idx_topics_parent_activity ON topics (parent_id, last_activity_at DESC, channel_id DESC);
CREATE INDEX IF NOT EXISTS idx_topics_parent_created ON topics (parent_id, created_at DESC, channel_id DESC);
CREATE INDEX IF NOT EXISTS idx_topics_pinned ON topics (parent_id, pinned_at) WHERE pinned_at IS NOT NULL;

-- Quem participa do tópico: só essas pessoas recebem não lida e notificação.
CREATE TABLE IF NOT EXISTS topic_members (
    topic_id UUID NOT NULL REFERENCES topics (channel_id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (topic_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_topic_members_user ON topic_members (user_id);
