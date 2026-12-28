-- Título opcional para eventos manuais de XP (ex.: Lançamento do Salinha Oficial).
ALTER TABLE xp_events ADD COLUMN IF NOT EXISTS title TEXT NOT NULL DEFAULT '';
