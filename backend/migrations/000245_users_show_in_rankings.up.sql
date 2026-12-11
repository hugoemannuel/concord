-- Aparecer nos ranks: desligado, a pessoa continua na posição dela em todo
-- rank que lista pessoas (nível, apoio...), mas aparece como "Pessoa oculta"
-- (internal/rankprivacy).
ALTER TABLE users ADD COLUMN show_in_rankings BOOLEAN NOT NULL DEFAULT TRUE;
