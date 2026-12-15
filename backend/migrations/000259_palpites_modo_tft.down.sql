-- Volta o CHECK de palpites.modo para manual e lol. NOT VALID: os palpites
-- tft já gravados ficam como estão (o histórico não se perde); só as linhas
-- novas são conferidas.
ALTER TABLE palpites DROP CONSTRAINT IF EXISTS palpites_modo_check;
ALTER TABLE palpites ADD CONSTRAINT palpites_modo_check CHECK (modo IN ('manual', 'lol')) NOT VALID;
