ALTER TABLE saved_profiles DROP COLUMN IF EXISTS avatar_decoration_id;
ALTER TABLE server_member_profiles DROP COLUMN IF EXISTS avatar_decoration_id;
ALTER TABLE users DROP COLUMN IF EXISTS avatar_decoration_id;
