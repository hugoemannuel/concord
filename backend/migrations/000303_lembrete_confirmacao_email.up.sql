-- Controle do lembrete diário de confirmação de e-mail: uma linha por conta
-- garante que o lembrete seja enviado no máximo uma vez por usuário.
CREATE TABLE IF NOT EXISTS email_verification_reminders (
    user_id UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Busca diária de contas recentes com e-mail pendente de confirmação.
CREATE INDEX IF NOT EXISTS idx_users_unverified_created_at
    ON users (created_at)
    WHERE email_verified_at IS NULL;
