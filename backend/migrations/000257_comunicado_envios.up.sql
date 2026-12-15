-- Histórico dos comunicados do Salinha Bot (ADR 0098): cada envio, pelo painel
-- do time ou pela rota interna da VPS (autor_id nulo), com o resultado. Também
-- guarda o "mandar só para mim" (teste), que libera o envio de verdade.
CREATE TABLE comunicado_envios (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    autor_id      UUID REFERENCES users(id) ON DELETE SET NULL,
    pela_vps      BOOLEAN NOT NULL DEFAULT false,
    teste         BOOLEAN NOT NULL DEFAULT false,
    texto         TEXT NOT NULL,
    para_todos    BOOLEAN NOT NULL,
    destinatarios INT NOT NULL,
    enviados      INT NOT NULL DEFAULT 0,
    falharam      UUID[] NOT NULL DEFAULT '{}',
    iniciado_em   TIMESTAMPTZ NOT NULL DEFAULT now(),
    concluido_em  TIMESTAMPTZ
);

-- A aba lista os últimos envios de verdade; a trava do repetido procura o
-- mesmo texto para todas as contas nos últimos minutos.
CREATE INDEX comunicado_envios_recentes ON comunicado_envios (iniciado_em DESC) WHERE NOT teste;

-- O envio de verdade pede um teste recente do mesmo texto pela mesma pessoa.
CREATE INDEX comunicado_envios_testes ON comunicado_envios (autor_id, iniciado_em DESC) WHERE teste;
