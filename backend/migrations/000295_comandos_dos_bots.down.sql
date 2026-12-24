ALTER TABLE bots DROP COLUMN IF EXISTS interactions_error, DROP COLUMN IF EXISTS interactions_disabled_at;
DROP TABLE IF EXISTS bot_commands;
