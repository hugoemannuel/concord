-- Substitui molduras enviadas por upload pelo catálogo fechado de presets (#molduras-preset).
-- Mantém avatar_decoration_url (zerada) nesta entrega para compatibilidade zero-downtime no deploy.
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_decoration_id TEXT;
ALTER TABLE server_member_profiles ADD COLUMN IF NOT EXISTS avatar_decoration_id TEXT;
ALTER TABLE saved_profiles ADD COLUMN IF NOT EXISTS avatar_decoration_id TEXT;

UPDATE users SET avatar_decoration_url = NULL WHERE avatar_decoration_url IS NOT NULL;
UPDATE server_member_profiles SET avatar_decoration_url = NULL WHERE avatar_decoration_url IS NOT NULL;
