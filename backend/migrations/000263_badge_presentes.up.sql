-- Badge "Presentes de Natal" (internal/badge, categoria "presentes"): pontos
-- dos presentes de Natal pegos (internal/natal): comum 1, raro 3, dourado 10.
-- Nada disso ficava gravado (os presentes eram só enfeite), então todo mundo
-- começa do zero; o backend soma a cada presente pego.
ALTER TABLE user_badge_stats
    ADD COLUMN IF NOT EXISTS gifts_caught BIGINT NOT NULL DEFAULT 0 CHECK (gifts_caught >= 0);
