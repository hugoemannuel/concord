-- Bots da comunidade. O bot é um usuário (users.is_bot) mais uma linha em bots.
-- bot_kind separa o bot de alguém ('app') e o webhook dos bots do sistema (nulo).
ALTER TABLE users ADD COLUMN IF NOT EXISTS bot_kind TEXT NULL CHECK (bot_kind IN ('app', 'webhook'));

CREATE TABLE bots (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    -- Nulo só entre a exclusão da conta do dono e a do bot (o token já não vale).
    owner_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    description VARCHAR(400) NOT NULL DEFAULT '',
    visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'public')),
    listing TEXT NOT NULL DEFAULT 'none' CHECK (listing IN ('none', 'pending', 'approved', 'rejected')),
    listing_note TEXT NULL,
    listing_reviewed_by UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    reads_messages BOOLEAN NOT NULL DEFAULT FALSE,
    default_permissions BIGINT NOT NULL DEFAULT 0,
    interactions_url TEXT NULL,
    -- Ed25519 das chamadas HTTP; a privada nunca sai do servidor.
    public_key BYTEA NOT NULL CHECK (octet_length(public_key) = 32),
    private_key BYTEA NOT NULL CHECK (octet_length(private_key) = 64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_bots_owner ON bots (owner_id, created_at);
CREATE INDEX idx_bots_orphans ON bots (user_id) WHERE owner_id IS NULL;
CREATE INDEX idx_bots_listing ON bots (listing, updated_at DESC) WHERE listing IN ('pending', 'approved');

-- O que quem instalou aceitou. Sai junto com o membro. reads_messages é o aceite
-- deste servidor: o dono do bot ligar a leitura depois não vale aqui sem novo aceite.
CREATE TABLE bot_installs (
    server_id UUID NOT NULL,
    bot_id UUID NOT NULL REFERENCES bots(user_id) ON DELETE CASCADE,
    installed_by UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    reads_messages BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (server_id, bot_id),
    FOREIGN KEY (server_id, bot_id) REFERENCES server_members(server_id, user_id) ON DELETE CASCADE
);
CREATE INDEX idx_bot_installs_bot ON bot_installs (bot_id);

-- Cargo próprio do bot: ninguém mais o recebe e ele sai com o bot.
ALTER TABLE roles ADD COLUMN bot_id UUID NULL REFERENCES users(id) ON DELETE CASCADE;
CREATE UNIQUE INDEX idx_roles_one_per_bot ON roles (server_id, bot_id) WHERE bot_id IS NOT NULL;
CREATE INDEX idx_roles_bot ON roles (bot_id) WHERE bot_id IS NOT NULL;
