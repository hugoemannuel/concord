-- Webhooks: um endereço por canal que escreve sem login. O autor das mensagens é
-- um usuário escondido (users.bot_kind = 'webhook') com o mesmo id; o nome e a
-- foto do webhook são os dele. Só expande.
CREATE TABLE IF NOT EXISTS webhooks (
    id UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    channel_id UUID NOT NULL REFERENCES channels (id) ON DELETE CASCADE,
    -- Em texto: quem gerencia o servidor vê o endereço completo.
    token TEXT NOT NULL,
    created_by UUID REFERENCES users (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_used_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_webhooks_channel ON webhooks (channel_id, created_at);
CREATE INDEX IF NOT EXISTS idx_webhooks_created_by ON webhooks (created_by);

-- A faxina acha os usuários de webhooks que já foram apagados.
CREATE INDEX IF NOT EXISTS idx_users_webhook ON users (id) WHERE bot_kind = 'webhook';
