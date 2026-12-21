DROP TRIGGER IF EXISTS users_birthday_age_gate ON users;
DROP FUNCTION IF EXISTS users_birthday_age_gate();
DROP FUNCTION IF EXISTS birthday_is_minor(INT, INT, INT);
DROP TABLE IF EXISTS user_age_gate;
DROP INDEX IF EXISTS idx_channels_age_restricted;
ALTER TABLE channels
    DROP COLUMN IF EXISTS age_restricted,
    DROP COLUMN IF EXISTS user_limit;
