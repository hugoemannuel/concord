-- XP de chat: controle do teto diário (fuso America/Sao_Paulo) em user_levels.
ALTER TABLE user_levels
    ADD COLUMN chat_xp_today BIGINT NOT NULL DEFAULT 0 CHECK (chat_xp_today >= 0),
    ADD COLUMN chat_xp_day DATE;
