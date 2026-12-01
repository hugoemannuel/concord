-- Convite da votação do nome (internal/namevote): quem já recebeu do Salinha
-- Bot a DM chamando para votar ou sugerir (uma vez por pessoa).
CREATE TABLE IF NOT EXISTS name_vote_invites (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
