-- Lembretes de mensagem (docs/adr/0116-agendar-mensagem-e-lembrete.md): um por
-- mensagem e pessoa, só ela vê. Mensagem apagada não leva o lembrete: ele fica
-- sem message_id e o aviso diz que ela foi apagada.
CREATE TABLE IF NOT EXISTS message_reminders (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    message_id UUID NULL REFERENCES messages (id) ON DELETE SET NULL,
    remind_at TIMESTAMPTZ NOT NULL,
    fired_at TIMESTAMPTZ NULL,
    pushed_at TIMESTAMPTZ NULL,
    seen_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, message_id)
);

CREATE INDEX IF NOT EXISTS idx_message_reminders_user ON message_reminders (user_id, remind_at);
-- O DELETE de messages acha os lembretes pela mensagem.
CREATE INDEX IF NOT EXISTS idx_message_reminders_message ON message_reminders (message_id);
CREATE INDEX IF NOT EXISTS idx_message_reminders_due ON message_reminders (remind_at) WHERE fired_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_message_reminders_fired ON message_reminders (fired_at) WHERE fired_at IS NOT NULL AND pushed_at IS NULL;
