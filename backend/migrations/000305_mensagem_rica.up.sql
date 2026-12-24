-- Mensagem rica de bot e de webhook (embeds, botões, nome e foto próprios).
-- Só expande: o binário anterior segue gravando e lendo sem estas colunas.

-- Que tipo de bot: 'app' (bot da comunidade) ou 'webhook'; nulo em pessoas e nos
-- bots do sistema. A tarefa dos bots usa a mesma coluna.
ALTER TABLE users ADD COLUMN IF NOT EXISTS bot_kind VARCHAR(16);

ALTER TABLE messages
    ADD COLUMN embeds JSONB,
    ADD COLUMN components JSONB,
    -- Nome e foto que o webhook pediu só para esta mensagem.
    ADD COLUMN author_name VARCHAR(80),
    ADD COLUMN author_avatar_url TEXT,
    -- Quem usou qual comando, na resposta de um bot.
    ADD COLUMN interaction JSONB,
    -- content é a reserva tirada do embed (o autor não mandou texto).
    ADD COLUMN content_is_fallback BOOLEAN NOT NULL DEFAULT FALSE,
    -- O "@nick" do texto não avisa ninguém (allowed_mentions sem "users").
    ADD COLUMN suppress_mentions BOOLEAN NOT NULL DEFAULT FALSE;

-- A exclusão de conta acha as respostas a comandos da pessoa.
CREATE INDEX idx_messages_interaction_user ON messages ((interaction -> 'user' ->> 'id')) WHERE interaction IS NOT NULL;

-- Imagens de fora que aparecem nas mensagens (embed, foto do webhook), baixadas
-- pelo servidor. source_hash: SHA-256 do endereço, para não baixar a mesma de novo.
CREATE TABLE external_images (
    id UUID PRIMARY KEY,
    source_hash BYTEA NOT NULL,
    size_bytes BIGINT NOT NULL,
    fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    used_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_external_images_source ON external_images (source_hash, fetched_at DESC);
CREATE INDEX idx_external_images_used ON external_images (used_at);

-- Que mensagem usa que imagem: sem nenhuma, a faxina apaga o arquivo.
CREATE TABLE message_external_images (
    message_id UUID NOT NULL REFERENCES messages (id) ON DELETE CASCADE,
    image_id UUID NOT NULL REFERENCES external_images (id) ON DELETE CASCADE,
    PRIMARY KEY (message_id, image_id)
);
CREATE INDEX idx_message_external_images_image ON message_external_images (image_id);
