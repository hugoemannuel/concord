-- Créditos: presente e transferência entre amigos (internal/creditos).
-- Spec: docs/superpowers/specs/2026-12-03-creditos-presente-e-transferencia-design.md

-- Os tipos novos do razão: transferência enviada e recebida e o presente (a
-- recarga paga por um amigo, lançada em quem ganhou).
ALTER TABLE creditos_lancamentos DROP CONSTRAINT IF EXISTS creditos_lancamentos_tipo_check;
ALTER TABLE creditos_lancamentos ADD CONSTRAINT creditos_lancamentos_tipo_check
    CHECK (tipo IN ('recarga', 'estorno', 'estorno_desfeito', 'disputa', 'disputa_ganha', 'gasto', 'ajuste',
        'transferencia_enviada', 'transferencia_recebida', 'presente'));

-- A outra pessoa do lançamento (quem enviou, quem recebeu, quem deu o
-- presente) e a mensagem da transferência. Conta excluída fica nula: o
-- lançamento continua no extrato de quem ficou.
ALTER TABLE creditos_lancamentos
    ADD COLUMN IF NOT EXISTS contraparte_id UUID REFERENCES users (id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS mensagem TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS creditos_lancamentos_contraparte
    ON creditos_lancamentos (contraparte_id) WHERE contraparte_id IS NOT NULL;

-- Recarga de presente: quem paga é o user_id (limites e pendências contam
-- para ele); os lançamentos entram em beneficiario_id. presente guarda que
-- era presente mesmo depois que a conta de quem ganhou for excluída (aí os
-- lançamentos seguintes entram sem dono, como numa recarga de conta
-- excluída). Se a conta saiu antes do crédito, a recarga deixa de ser
-- presente (presente = FALSE) e o crédito vai para quem pagou.
ALTER TABLE creditos_recargas
    ADD COLUMN IF NOT EXISTS beneficiario_id UUID REFERENCES users (id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS presente BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS creditos_recargas_beneficiario
    ON creditos_recargas (beneficiario_id) WHERE beneficiario_id IS NOT NULL;
