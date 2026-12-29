-- Não transforme convites internos em partidas públicas ao reverter o código.
DELETE FROM sej_matches WHERE audience = 'server';

DROP INDEX IF EXISTS idx_sej_matches_internal;
ALTER TABLE sej_matches
    DROP CONSTRAINT IF EXISTS chk_sej_matches_audience,
    DROP COLUMN IF EXISTS audience;
