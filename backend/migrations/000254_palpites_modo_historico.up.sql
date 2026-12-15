-- Palpites: modos automáticos por histórico, Dota 2 e CS2 (ADR 0099). Só
-- alarga o CHECK de palpites.modo: o binário antigo nunca grava 'dota' nem
-- 'cs2' e segue funcionando com o banco já migrado.
ALTER TABLE palpites DROP CONSTRAINT IF EXISTS palpites_modo_check;
ALTER TABLE palpites ADD CONSTRAINT palpites_modo_check CHECK (modo IN ('manual', 'lol', 'tft', 'dota', 'cs2'));
