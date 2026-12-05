-- Créditos: a cripto que chega a menos credita o proporcional ao que chegou
-- (regra de 2026-12-05; internal/creditos/partial.go). creditado_centavos é
-- quanto da recarga entrou no saldo: o valor cheio ou o proporcional. Se o
-- pagamento completar depois, entra só a diferença (chave
-- recarga_complemento:<id>), e o estorno tira o que entrou. O CHECK é a rede
-- de segurança: o crédito de uma recarga nunca passa do valor dela.
ALTER TABLE creditos_recargas ADD COLUMN IF NOT EXISTS creditado_centavos INT NOT NULL DEFAULT 0;

-- As recargas já creditadas: o que entrou de fato, pelo razão (recarga ou
-- presente).
UPDATE creditos_recargas r SET creditado_centavos = LEAST(s.total, r.valor_centavos)
FROM (
    SELECT recarga_id, SUM(valor_centavos) AS total FROM creditos_lancamentos
    WHERE recarga_id IS NOT NULL AND tipo IN ('recarga', 'presente') GROUP BY recarga_id
) s
WHERE s.recarga_id = r.id AND r.creditado_centavos = 0 AND s.total > 0;

ALTER TABLE creditos_recargas DROP CONSTRAINT IF EXISTS creditos_recargas_creditado_check;
ALTER TABLE creditos_recargas ADD CONSTRAINT creditos_recargas_creditado_check
    CHECK (creditado_centavos >= 0 AND creditado_centavos <= valor_centavos);

-- O acerto das parciais que falharam: a reconferência as consulta de novo
-- por 7 dias, a conferida há mais tempo primeiro.
CREATE INDEX IF NOT EXISTS creditos_recargas_parciais
    ON creditos_recargas (conferido_em NULLS FIRST) WHERE status = 'failed' AND motivo = 'partial';
