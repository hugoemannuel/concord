-- O nível do servidor passa a contar toda pessoa com conta, com ou sem o e-mail
-- confirmado (decisão do dono, 2026-12-27). Bot e visitante seguem de fora. O
-- badge dos outros continua pedindo o e-mail (internal/badge, contaRealSQL).
--
-- Sem retroativo: o que ficou de fora não volta. Só o XP de membro novo, que é
-- uma vez por pessoa, entra para quem já era membro (GrantNewMembers).
CREATE OR REPLACE FUNCTION server_level_real(p_user UUID) RETURNS boolean AS $$
    SELECT EXISTS (
        SELECT 1 FROM users u
        WHERE u.id = p_user
          AND NOT u.is_bot
          AND NOT u.is_guest
    )
$$ LANGUAGE sql STABLE;
