-- Música na nota (issue #1039, ADR 0165): o trecho de até 30 s que a pessoa põe
-- no balão do perfil. {"url", "title", "duration_ms"}; NULL = nota sem música.
ALTER TABLE users ADD COLUMN IF NOT EXISTS note_music JSONB;
ALTER TABLE saved_profiles ADD COLUMN IF NOT EXISTS note_music JSONB;
-- No servidor a música é da nota de lá: só existe com status_text preenchido
-- (vazio vale), e some quando a nota volta a ser a global.
ALTER TABLE server_member_profiles ADD COLUMN IF NOT EXISTS note_music JSONB;

-- A limpeza da mídia pergunta "alguém ainda usa esta URL?" (ADR 0011).
CREATE INDEX IF NOT EXISTS idx_users_note_music ON users ((note_music->>'url')) WHERE note_music IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_saved_profiles_note_music ON saved_profiles ((note_music->>'url')) WHERE note_music IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_smp_note_music ON server_member_profiles ((note_music->>'url')) WHERE note_music IS NOT NULL;

-- O arquivo do servidor sai sempre pela caixa de saída (migration 000192): a
-- linha que some e a música trocada ou tirada.
CREATE OR REPLACE FUNCTION server_member_profile_media_trash() RETURNS trigger AS $$
BEGIN
    INSERT INTO server_member_profile_media_trash (url)
    SELECT u FROM unnest(ARRAY[OLD.avatar_url, OLD.banner_url, OLD.nameplate_url, OLD.avatar_decoration_url, OLD.note_music->>'url']) AS u
    WHERE u IS NOT NULL
    ON CONFLICT (url) DO NOTHING;
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION server_member_note_music_trash() RETURNS trigger AS $$
BEGIN
    INSERT INTO server_member_profile_media_trash (url)
    VALUES (OLD.note_music->>'url')
    ON CONFLICT (url) DO NOTHING;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS server_member_profiles_note_music_trash ON server_member_profiles;
CREATE TRIGGER server_member_profiles_note_music_trash
AFTER UPDATE OF note_music ON server_member_profiles
FOR EACH ROW
WHEN (OLD.note_music->>'url' IS NOT NULL AND OLD.note_music->>'url' IS DISTINCT FROM NEW.note_music->>'url')
EXECUTE FUNCTION server_member_note_music_trash();
