-- Sem a ligação, não daria para desligar estes acessos.
DELETE FROM api_credentials WHERE kind = 'oauth';
ALTER TABLE api_credentials DROP COLUMN IF EXISTS grant_id;
DROP TABLE IF EXISTS oauth_refresh_tokens;
DROP TABLE IF EXISTS oauth_codes;
DROP TABLE IF EXISTS oauth_grants;
DROP TABLE IF EXISTS oauth_clients;
