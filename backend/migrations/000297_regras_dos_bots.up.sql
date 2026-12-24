-- Bot sem código: as regras que o servidor roda. A lista é trocada inteira ao
-- salvar; o id mantém o horário e o estado de cada regra.
CREATE TABLE bot_rules (
    id UUID PRIMARY KEY,
    bot_id UUID NOT NULL REFERENCES bots(user_id) ON DELETE CASCADE,
    position INT NOT NULL,
    name VARCHAR(80) NOT NULL DEFAULT '',
    enabled BOOLEAN NOT NULL,
    trigger JSONB NOT NULL,
    conditions JSONB NOT NULL,
    actions JSONB NOT NULL,
    -- Só na regra de horário ligada: quando ela roda de novo.
    next_run_at TIMESTAMPTZ NULL,
    last_run_at TIMESTAMPTZ NULL,
    -- Por que a última vez parou no meio; nulo se deu certo.
    last_error TEXT NULL,
    last_error_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_bot_rules_bot ON bot_rules (bot_id, position);
-- A agenda procura as vencidas por aqui.
CREATE INDEX idx_bot_rules_due ON bot_rules (next_run_at) WHERE next_run_at IS NOT NULL;

-- {contador:NOME}: um por servidor. server_id nulo: o das conversas no privado.
CREATE TABLE bot_rule_counters (
    bot_id UUID NOT NULL REFERENCES bots(user_id) ON DELETE CASCADE,
    server_id UUID NULL REFERENCES servers(id) ON DELETE CASCADE,
    name VARCHAR(32) NOT NULL,
    value BIGINT NOT NULL,
    UNIQUE NULLS NOT DISTINCT (bot_id, server_id, name)
);
CREATE INDEX idx_bot_rule_counters_server ON bot_rule_counters (server_id) WHERE server_id IS NOT NULL;
