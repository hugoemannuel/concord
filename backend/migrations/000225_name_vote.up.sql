-- Votação do novo nome da Salinha (internal/namevote): cada pessoa sugere até
-- 2 nomes e tem 1 voto. name_key é o nome sem caixa, acento e espaço (dois
-- nomes iguais viram um só). name_vote_results marca a votação (pela data de
-- fim) cujo resultado o Salinha Bot já mandou ao time tech.
CREATE TABLE IF NOT EXISTS name_vote_suggestions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    name_key TEXT NOT NULL UNIQUE,
    author_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS name_vote_suggestions_author_idx ON name_vote_suggestions (author_id);

CREATE TABLE IF NOT EXISTS name_vote_votes (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    suggestion_id UUID NOT NULL REFERENCES name_vote_suggestions(id) ON DELETE CASCADE,
    voted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS name_vote_votes_suggestion_idx ON name_vote_votes (suggestion_id);

CREATE TABLE IF NOT EXISTS name_vote_results (
    ends_at TIMESTAMPTZ PRIMARY KEY,
    notified_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
