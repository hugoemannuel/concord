-- Créditos: saldo pré-pago em reais (internal/creditos, ADR 0079 e 0080).
-- Specs: docs/superpowers/specs/2026-12-03-creditos-stripe-design.md e
-- docs/superpowers/specs/2026-12-03-creditos-cripto-design.md

-- Cada recarga. O id vai ao provedor (client_reference_id no Stripe,
-- order_id na NOWPayments); provedor_ref é a cobrança lá (sessão do Checkout
-- ou pagamento em cripto) e pagamento_ref o pagamento que estornos e
-- disputas citam. Conta excluída fica nula: a recarga fica para a
-- contabilidade.
CREATE TABLE IF NOT EXISTS creditos_recargas (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users (id) ON DELETE SET NULL,
    provedor TEXT NOT NULL,
    provedor_ref TEXT UNIQUE,
    pagamento_ref TEXT UNIQUE,
    valor_centavos INT NOT NULL CHECK (valor_centavos >= 500 AND valor_centavos <= 100000),
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'paid', 'expired', 'failed', 'refunded', 'disputed')),
    -- Por que falhou: 'partial' (cripto que chegou a menos) ou ''.
    motivo TEXT NOT NULL DEFAULT '',
    metodo TEXT,
    estornado_centavos INT NOT NULL DEFAULT 0,
    url TEXT NOT NULL DEFAULT '',
    -- Fatura da NOWPayments: quem troca de moeda na página dela gera outro
    -- pagamento na mesma fatura, que vira a cobrança da recarga.
    fatura_ref TEXT,
    pay JSONB,
    expira_em TIMESTAMPTZ NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    pago_em TIMESTAMPTZ,
    conferido_em TIMESTAMPTZ
);
-- A reconferência só olha as pendentes vencidas.
CREATE INDEX IF NOT EXISTS creditos_recargas_pendentes
    ON creditos_recargas (status, expira_em) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS creditos_recargas_user
    ON creditos_recargas (user_id, criado_em DESC);
-- A varredura das pagas (estorno ou disputa cujo aviso se perdeu).
CREATE INDEX IF NOT EXISTS creditos_recargas_pagas
    ON creditos_recargas (conferido_em NULLS FIRST) WHERE status IN ('paid', 'disputed');

-- O razão: só inserção, nada atualiza nem apaga. valor_centavos com sinal,
-- do ponto de vista da pessoa; chave única torna cada lançamento idempotente
-- (recarga:<id>, estorno:<id do estorno>...).
CREATE TABLE IF NOT EXISTS creditos_lancamentos (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID REFERENCES users (id) ON DELETE SET NULL,
    tipo TEXT NOT NULL
        CHECK (tipo IN ('recarga', 'estorno', 'estorno_desfeito', 'disputa', 'disputa_ganha', 'gasto', 'ajuste')),
    valor_centavos INT NOT NULL CHECK (valor_centavos <> 0),
    recarga_id UUID REFERENCES creditos_recargas (id),
    chave TEXT NOT NULL UNIQUE,
    descricao TEXT NOT NULL DEFAULT '',
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS creditos_lancamentos_user
    ON creditos_lancamentos (user_id, id DESC);
-- Toda conferência lê as chaves já lançadas da recarga (EntryKeys).
CREATE INDEX IF NOT EXISTS creditos_lancamentos_recarga
    ON creditos_lancamentos (recarga_id) WHERE recarga_id IS NOT NULL;

-- Saldo materializado: muda na mesma transação dos lançamentos. Pode ficar
-- negativo (estorno ou disputa de crédito já gasto).
CREATE TABLE IF NOT EXISTS creditos_saldos (
    user_id UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    saldo_centavos BIGINT NOT NULL DEFAULT 0,
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
