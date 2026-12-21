ALTER TABLE server_profiles DROP COLUMN IF EXISTS banner_animated;
DROP TRIGGER IF EXISTS trg_retire_invite_code_update ON servers;
DROP TRIGGER IF EXISTS trg_retire_invite_code_delete ON servers;
DROP TABLE IF EXISTS server_invite_links;
DROP FUNCTION IF EXISTS retire_server_invite_code();
DROP FUNCTION IF EXISTS retire_invite_link_code();
DROP TABLE IF EXISTS retired_invite_codes;
DROP TABLE IF EXISTS server_invite_names;
