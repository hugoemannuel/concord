DROP INDEX IF EXISTS idx_sej_matches_remind;
ALTER TABLE sej_matches DROP COLUMN IF EXISTS reminded_at;
ALTER TABLE sej_matches DROP COLUMN IF EXISTS origin;
ALTER TABLE servers DROP COLUMN IF EXISTS salinhas_post_channel_id;
