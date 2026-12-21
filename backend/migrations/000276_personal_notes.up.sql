-- Apelido (só de amigo) e nota que uma pessoa guarda sobre outra. Só o dono
-- (owner_id) lê. Fica fora de friendships: desfazer a amizade apaga aquela
-- linha, e o apelido volta se a amizade voltar. Excluir a conta de um dos dois
-- lados apaga a linha.
CREATE TABLE IF NOT EXISTS personal_notes (
    owner_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    target_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    nickname   TEXT CHECK (char_length(nickname) BETWEEN 1 AND 32),
    note       TEXT CHECK (char_length(note) BETWEEN 1 AND 500),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (owner_id, target_id),
    CHECK (owner_id <> target_id)
);

-- A exclusão de conta procura por target_id.
CREATE INDEX IF NOT EXISTS idx_personal_notes_target ON personal_notes (target_id);
