-- Som da live: toca para quem está na call quando a pessoa abre transmissão.
-- NULL = o som padrão do app.
ALTER TABLE users ADD COLUMN IF NOT EXISTS live_sound_url TEXT;
