-- Som de saída: toca para quem continua na call quando a pessoa sai.
-- NULL = o som padrão do app.
ALTER TABLE users ADD COLUMN IF NOT EXISTS exit_sound_url TEXT;
