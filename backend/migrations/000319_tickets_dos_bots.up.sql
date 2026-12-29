-- Canais de atendimento que um bot abriu a pedido de alguém. Só o que está aqui é
-- ticket: é o que impede "fechar" de apagar um canal comum. Apagar o canal à mão
-- também fecha o ticket.
CREATE TABLE bot_tickets (
    channel_id UUID PRIMARY KEY REFERENCES channels(id) ON DELETE CASCADE,
    bot_id UUID NOT NULL REFERENCES bots(user_id) ON DELETE CASCADE,
    server_id UUID NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
    -- Nulo: a conta de quem abriu foi excluída; a equipe ainda fecha o ticket.
    opener_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Um aberto por pessoa, em cada bot e servidor.
    UNIQUE (bot_id, server_id, opener_id)
);
CREATE INDEX idx_bot_tickets_server ON bot_tickets (server_id);
CREATE INDEX idx_bot_tickets_opener ON bot_tickets (opener_id) WHERE opener_id IS NOT NULL;

-- Bots prontos que o servidor cria uma vez, na conta dona do servidor oficial. Com
-- finished_at, não mexe mais nele: quem é dono edita, tira da vitrine ou apaga.
CREATE TABLE ready_bots (
    key VARCHAR(32) PRIMARY KEY,
    bot_id UUID NULL REFERENCES bots(user_id) ON DELETE SET NULL,
    finished_at TIMESTAMPTZ NULL
);
