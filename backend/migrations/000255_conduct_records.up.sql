-- Registro de má conduta (#788, ADR 0100): quem baniu ou expulsou por má conduta
-- registra o motivo e as provas. Outros servidores só veem ao analisar um pedido
-- de entrada pendente da pessoa (internal/conduta). Retirar apaga a linha;
-- ocultar (time tech) só marca hidden_at.
CREATE TABLE conduct_records (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    server_id   UUID NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
    action      TEXT NOT NULL CHECK (action IN ('ban', 'kick')),
    reason      TEXT NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 512),
    created_by  UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    hidden_at   TIMESTAMPTZ,
    hidden_by   UUID REFERENCES users(id) ON DELETE SET NULL
);

-- A análise do pedido de entrada lê os registros visíveis de uma pessoa.
CREATE INDEX conduct_records_visible_by_user
    ON conduct_records (user_id, created_at DESC) WHERE hidden_at IS NULL;

-- A aba Banimentos lista os registros que o servidor fez.
CREATE INDEX conduct_records_by_server ON conduct_records (server_id, created_at DESC);

-- As imagens de prova (o id é o nome do arquivo em UPLOADS_DIR/conduta).
CREATE TABLE conduct_proofs (
    id         UUID PRIMARY KEY,
    record_id  UUID NOT NULL REFERENCES conduct_records(id) ON DELETE CASCADE,
    position   SMALLINT NOT NULL CHECK (position BETWEEN 0 AND 3),
    UNIQUE (record_id, position)
);
