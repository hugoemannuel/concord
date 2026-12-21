-- Ajustes do canal de fórum; sem linha valem os padrões.
CREATE TABLE IF NOT EXISTS forum_settings (
    channel_id UUID PRIMARY KEY REFERENCES channels (id) ON DELETE CASCADE,
    guidelines TEXT NOT NULL DEFAULT '' CHECK (char_length(guidelines) <= 1000),
    default_sort VARCHAR(16) NOT NULL DEFAULT 'activity' CHECK (default_sort IN ('activity', 'created')),
    require_tag BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS forum_tags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    channel_id UUID NOT NULL REFERENCES channels (id) ON DELETE CASCADE,
    name VARCHAR(20) NOT NULL,
    emoji VARCHAR(100) NOT NULL DEFAULT '',
    position INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_forum_tags_channel ON forum_tags (channel_id, position);

-- Etiquetas de cada post.
CREATE TABLE IF NOT EXISTS topic_tags (
    topic_id UUID NOT NULL REFERENCES topics (channel_id) ON DELETE CASCADE,
    tag_id UUID NOT NULL REFERENCES forum_tags (id) ON DELETE CASCADE,
    PRIMARY KEY (topic_id, tag_id)
);

CREATE INDEX IF NOT EXISTS idx_topic_tags_tag ON topic_tags (tag_id, topic_id);
