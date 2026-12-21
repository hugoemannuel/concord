-- Mensagens agendadas (docs/adr/0116-agendar-mensagem-e-lembrete.md): o texto
-- que a pessoa mandou enviar depois. Só ela vê. Saiu: a linha é apagada e a
-- mensagem nasce com o MESMO id (é o que impede enviar duas vezes).
-- channel_id, conversation_id e reply_to_id sem chave estrangeira de propósito:
-- canal, conversa ou mensagem apagada não leva o texto junto; na hora do envio
-- a linha vira 'failed' e a pessoa copia ou reagenda.
CREATE TABLE IF NOT EXISTS scheduled_messages (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    channel_id UUID NULL,
    conversation_id UUID NULL,
    content TEXT NOT NULL CHECK (char_length(content) BETWEEN 1 AND 4000),
    reply_to_id UUID NULL,
    mention_role_ids TEXT[] NOT NULL DEFAULT '{}',
    send_at TIMESTAMPTZ NOT NULL,
    status VARCHAR(10) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sending', 'failed')),
    fail_reason VARCHAR(20) NULL,
    claimed_at TIMESTAMPTZ NULL,
    failed_at TIMESTAMPTZ NULL,
    pushed_at TIMESTAMPTZ NULL,
    seen_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK ((channel_id IS NULL) <> (conversation_id IS NULL))
);

CREATE INDEX IF NOT EXISTS idx_scheduled_messages_user ON scheduled_messages (user_id, send_at);
-- O varredor: as que chegaram na hora, as reservas que ficaram no meio (o
-- servidor caiu) e os avisos de falha que ainda não foram para o celular.
CREATE INDEX IF NOT EXISTS idx_scheduled_messages_due ON scheduled_messages (send_at) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_scheduled_messages_claimed ON scheduled_messages (claimed_at) WHERE status = 'sending';
CREATE INDEX IF NOT EXISTS idx_scheduled_messages_failed ON scheduled_messages (failed_at) WHERE status = 'failed' AND pushed_at IS NULL;
