-- Volta às regras de antes. NOT VALID: os lançamentos de excedente e as
-- apostas que saíram com tudo de volta ficam no razão (apagar mudaria os
-- saldos); só as linhas novas passam a ser conferidas.
DROP TABLE IF EXISTS palpite_cancelamento_respostas;
DROP TABLE IF EXISTS palpite_cancelamentos;
ALTER TABLE palpite_pontos_lancamentos DROP CONSTRAINT IF EXISTS palpite_pontos_lancamentos_tipo_check;
ALTER TABLE palpite_pontos_lancamentos ADD CONSTRAINT palpite_pontos_lancamentos_tipo_check
    CHECK (tipo IN ('inicial', 'aposta', 'premio', 'devolucao')) NOT VALID;
ALTER TABLE palpite_apostas DROP CONSTRAINT IF EXISTS palpite_apostas_pontos_check;
ALTER TABLE palpite_apostas ADD CONSTRAINT palpite_apostas_pontos_check CHECK (pontos > 0) NOT VALID;
ALTER TABLE palpite_apostas DROP COLUMN IF EXISTS devolvido;
ALTER TABLE palpite_apostas DROP COLUMN IF EXISTS manter;
