DROP INDEX IF EXISTS creditos_recargas_beneficiario;
ALTER TABLE creditos_recargas DROP COLUMN IF EXISTS presente, DROP COLUMN IF EXISTS beneficiario_id;
DROP INDEX IF EXISTS creditos_lancamentos_contraparte;
ALTER TABLE creditos_lancamentos DROP COLUMN IF EXISTS mensagem, DROP COLUMN IF EXISTS contraparte_id;
-- O razão é só inserção: os lançamentos dos tipos novos ficam. NOT VALID
-- volta a regra antiga para o que entrar daqui em diante sem apagá-los.
ALTER TABLE creditos_lancamentos DROP CONSTRAINT IF EXISTS creditos_lancamentos_tipo_check;
ALTER TABLE creditos_lancamentos ADD CONSTRAINT creditos_lancamentos_tipo_check
    CHECK (tipo IN ('recarga', 'estorno', 'estorno_desfeito', 'disputa', 'disputa_ganha', 'gasto', 'ajuste')) NOT VALID;
