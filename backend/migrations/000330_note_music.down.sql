DROP TRIGGER IF EXISTS server_member_profiles_note_music_trash ON server_member_profiles;
DROP FUNCTION IF EXISTS server_member_note_music_trash();

CREATE OR REPLACE FUNCTION server_member_profile_media_trash() RETURNS trigger AS $$
BEGIN
    INSERT INTO server_member_profile_media_trash (url)
    SELECT u FROM unnest(ARRAY[OLD.avatar_url, OLD.banner_url, OLD.nameplate_url, OLD.avatar_decoration_url]) AS u
    WHERE u IS NOT NULL
    ON CONFLICT (url) DO NOTHING;
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

ALTER TABLE server_member_profiles DROP COLUMN IF EXISTS note_music;
ALTER TABLE saved_profiles DROP COLUMN IF EXISTS note_music;
ALTER TABLE users DROP COLUMN IF EXISTS note_music;
