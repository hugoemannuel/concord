-- Volta o esquema de antes. Os lançamentos dos palpites e os ajustes do saldo
-- antigo ficam no razão (apagar mudaria os saldos), e os pontos não voltam
-- para as tabelas antigas: NOT VALID só confere as linhas novas.
ALTER TABLE palpite_apostas DROP CONSTRAINT IF EXISTS palpite_apostas_pago_check;
ALTER TABLE palpite_apostas DROP COLUMN IF EXISTS pago;
ALTER TABLE creditos_lancamentos DROP CONSTRAINT IF EXISTS creditos_lancamentos_tipo_check;
ALTER TABLE creditos_lancamentos ADD CONSTRAINT creditos_lancamentos_tipo_check
    CHECK (tipo IN ('recarga', 'estorno', 'estorno_desfeito', 'disputa', 'disputa_ganha', 'gasto', 'ajuste',
        'transferencia_enviada', 'transferencia_recebida', 'presente')) NOT VALID;
