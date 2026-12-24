-- Comandos com barra de cada bot. A lista é trocada inteira e lida inteira, então
-- vai numa linha só, por origem: 'api' (o código do bot) e 'rules' (bot sem código).
CREATE TABLE bot_commands (
    bot_id UUID NOT NULL REFERENCES bots(user_id) ON DELETE CASCADE,
    source TEXT NOT NULL CHECK (source IN ('api', 'rules')),
    commands JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (bot_id, source)
);

-- O endereço das interações desligado depois de falhar muitas vezes seguidas, e a
-- última falha, para o dono ver na ficha. Salvar o endereço de novo religa.
ALTER TABLE bots
    ADD COLUMN interactions_disabled_at TIMESTAMPTZ NULL,
    ADD COLUMN interactions_error TEXT NULL;
