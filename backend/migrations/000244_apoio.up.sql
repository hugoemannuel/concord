-- Campanha de apoio por Pix (internal/apoio) e a badge Coração da Salinha
-- (internal/badge, categoria "coracao"). Spec:
-- docs/superpowers/specs/2026-12-02-apoio-coracao-design.md

-- Uma linha por campanha fechada: o fechamento roda uma vez só.
CREATE TABLE IF NOT EXISTS apoio_campanhas (
    campanha TEXT PRIMARY KEY,
    fechada_em TIMESTAMPTZ NOT NULL
);

-- Cada Pix gerado. O id vai como externalId na AbacatePay; payment_id é o
-- id do Pix lá (pix_char_...). A
-- conta excluída fica nula (o dinheiro entrou, mas sai do ranking).
CREATE TABLE IF NOT EXISTS apoio_doacoes (
    id UUID PRIMARY KEY,
    campanha TEXT NOT NULL,
    user_id UUID REFERENCES users (id) ON DELETE SET NULL,
    valor_centavos INT NOT NULL CHECK (valor_centavos BETWEEN 200 AND 100000),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'refunded', 'expired', 'disputed')),
    payment_id TEXT UNIQUE,
    qr_code TEXT NOT NULL DEFAULT '',
    qr_base64 TEXT NOT NULL DEFAULT '',
    expira_em TIMESTAMPTZ NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    pago_em TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS apoio_doacoes_ranking ON apoio_doacoes (campanha, status, user_id);

-- O top 10 da campanha (a badge). Tirar a linha tira a badge; conta
-- excluída deixa a vaga vazia, sem renumerar.
CREATE TABLE IF NOT EXISTS badge_coracao (
    campanha TEXT NOT NULL,
    posicao INT NOT NULL CHECK (posicao BETWEEN 1 AND 10),
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    PRIMARY KEY (campanha, posicao),
    UNIQUE (campanha, user_id)
);
