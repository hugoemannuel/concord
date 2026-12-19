-- Volta só a tabela (vazia), como a 000080 criou: as respostas e os badges
-- apagados não voltam.
CREATE TABLE IF NOT EXISTS escolhas (
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    enquete TEXT NOT NULL,
    opcao TEXT NOT NULL,
    respondido_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, enquete)
);
