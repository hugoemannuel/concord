DROP INDEX IF EXISTS creditos_recargas_parciais;
ALTER TABLE creditos_recargas DROP CONSTRAINT IF EXISTS creditos_recargas_creditado_check;
ALTER TABLE creditos_recargas DROP COLUMN IF EXISTS creditado_centavos;
