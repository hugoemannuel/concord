-- Limite de pessoas no canal de voz (0 = sem limite) e canal 18+. Só de
-- expandir: o binário anterior ignora as colunas e a tabela.
ALTER TABLE channels
    ADD COLUMN IF NOT EXISTS user_limit SMALLINT NOT NULL DEFAULT 0 CHECK (user_limit BETWEEN 0 AND 99),
    ADD COLUMN IF NOT EXISTS age_restricted BOOLEAN NOT NULL DEFAULT FALSE;

-- "Este servidor tem canal 18+?", a cada confirmação desfeita ou data trocada.
CREATE INDEX IF NOT EXISTS idx_channels_age_restricted ON channels (server_id) WHERE age_restricted;

-- O aviso de idade dos canais 18+ (internal/agegate): uma linha por pessoa que
-- já confirmou ter 18 anos ou que tinha uma data de nascimento de menor.
CREATE TABLE IF NOT EXISTS user_age_gate (
    user_id UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    -- Quando a pessoa declarou ter 18 anos ou mais (nulo = não declarou ou desfez).
    confirmed_at TIMESTAMPTZ NULL,
    -- Trocou ou apagou uma data de menor: a mudança só conta depois disto.
    hold_until TIMESTAMPTZ NULL
);

-- (ano, mês, dia) de quem ainda não fez 18 anos. Compara em partes, sem montar
-- a data: 29/02 vira maior em 1º/03 e um valor estranho no banco não dá erro.
CREATE OR REPLACE FUNCTION birthday_is_minor(y INT, m INT, d INT) RETURNS boolean AS $$
    SELECT y IS NOT NULL AND (y + 18, m, d) > (
        EXTRACT(YEAR FROM today)::int, EXTRACT(MONTH FROM today)::int, EXTRACT(DAY FROM today)::int
    ) FROM (SELECT (NOW() AT TIME ZONE 'America/Sao_Paulo')::date AS today) t
$$ LANGUAGE sql STABLE;

-- A mesma carência de 30 dias do badge de aniversário (users_birthday_set_at),
-- para quem tinha data de menor: trocar ou apagar a data não abre o canal 18+ na
-- hora. No trigger, vale para qualquer gravação. Passar a ter data de menor
-- desfaz a declaração anterior.
CREATE OR REPLACE FUNCTION users_birthday_age_gate() RETURNS trigger AS $$
BEGIN
    IF (NEW.birthday_year, NEW.birthday_month, NEW.birthday_day)
        IS NOT DISTINCT FROM (OLD.birthday_year, OLD.birthday_month, OLD.birthday_day) THEN
        RETURN NULL;
    END IF;
    IF birthday_is_minor(OLD.birthday_year, OLD.birthday_month, OLD.birthday_day) THEN
        INSERT INTO user_age_gate (user_id, hold_until) VALUES (NEW.id, NOW() + INTERVAL '30 days')
        ON CONFLICT (user_id) DO UPDATE SET confirmed_at = NULL, hold_until = EXCLUDED.hold_until;
    ELSIF birthday_is_minor(NEW.birthday_year, NEW.birthday_month, NEW.birthday_day) THEN
        UPDATE user_age_gate SET confirmed_at = NULL WHERE user_id = NEW.id;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS users_birthday_age_gate ON users;
CREATE TRIGGER users_birthday_age_gate
AFTER UPDATE OF birthday_day, birthday_month, birthday_year ON users
FOR EACH ROW EXECUTE FUNCTION users_birthday_age_gate();
