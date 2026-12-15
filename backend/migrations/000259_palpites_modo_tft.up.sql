-- Palpites: modo automático do Teamfight Tactics (internal/riot/tft.go,
-- ADR 0103). Só alarga o CHECK de palpites.modo: o binário antigo nunca
-- grava 'tft' e segue funcionando com o banco já migrado.
ALTER TABLE palpites DROP CONSTRAINT IF EXISTS palpites_modo_check;
ALTER TABLE palpites ADD CONSTRAINT palpites_modo_check CHECK (modo IN ('manual', 'lol', 'tft'));
