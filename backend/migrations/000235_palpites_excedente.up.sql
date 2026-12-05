-- Palpites: o lado mais pesado escolhe o que fazer com o excesso
-- (internal/palpite/excess.go). Pontos seguem sem nenhuma ligação com os
-- créditos.

-- manter: a escolha da pessoa se o lado dela terminar com mais pontos que o
-- outro (false = retirar o que sobrar, o padrão). devolvido: o que voltou
-- para ela quando os palpites travaram; pontos passa a ser o que ficou no
-- palpite (0 = saiu com tudo de volta).
ALTER TABLE palpite_apostas ADD COLUMN IF NOT EXISTS manter BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE palpite_apostas ADD COLUMN IF NOT EXISTS devolvido INT NOT NULL DEFAULT 0 CHECK (devolvido >= 0);
ALTER TABLE palpite_apostas DROP CONSTRAINT IF EXISTS palpite_apostas_pontos_check;
ALTER TABLE palpite_apostas ADD CONSTRAINT palpite_apostas_pontos_check CHECK (pontos >= 0);

-- Novo lançamento: excedente:<palpite>:<pessoa>, o que voltou na trava.
ALTER TABLE palpite_pontos_lancamentos DROP CONSTRAINT IF EXISTS palpite_pontos_lancamentos_tipo_check;
ALTER TABLE palpite_pontos_lancamentos ADD CONSTRAINT palpite_pontos_lancamentos_tipo_check
    CHECK (tipo IN ('inicial', 'aposta', 'premio', 'devolucao', 'excedente'));

-- Cancelar depois da trava só com o outro lado de acordo
-- (internal/palpite/cancel.go). Um pedido pendente por palpite; lado: o de
-- quem pediu ('' = não palpitou: pergunta a todos). Uma recusa encerra o
-- pedido; o resultado ou o cancelamento fecham o pendente.
CREATE TABLE IF NOT EXISTS palpite_cancelamentos (
    id BIGSERIAL PRIMARY KEY,
    palpite_id UUID NOT NULL REFERENCES palpites (id) ON DELETE CASCADE,
    pedido_por UUID REFERENCES users (id) ON DELETE SET NULL,
    lado TEXT NOT NULL DEFAULT '' CHECK (lado IN ('', 'a', 'b')),
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'accepted', 'refused', 'closed')),
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    encerrado_em TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS palpite_cancelamentos_um_pendente
    ON palpite_cancelamentos (palpite_id) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS palpite_cancelamentos_palpite ON palpite_cancelamentos (palpite_id, id DESC);

-- A resposta de cada pessoa perguntada (aceitou ou recusou).
CREATE TABLE IF NOT EXISTS palpite_cancelamento_respostas (
    pedido_id BIGINT NOT NULL REFERENCES palpite_cancelamentos (id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    aceitou BOOLEAN NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (pedido_id, user_id)
);
