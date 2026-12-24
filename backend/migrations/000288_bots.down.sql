-- Os usuários dos bots ficam (is_bot continua TRUE), porque as mensagens apontam para eles.
DELETE FROM roles WHERE bot_id IS NOT NULL;
ALTER TABLE roles DROP COLUMN IF EXISTS bot_id;
DROP TABLE IF EXISTS bot_installs;
DROP TABLE IF EXISTS bots;
ALTER TABLE users DROP COLUMN IF EXISTS bot_kind;
