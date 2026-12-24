-- OAuth 2.1 dos programas ligados à conta (o MCP). Código e tokens só como SHA-256.

-- Programas que se registraram sozinhos (RFC 7591). Os que têm ficha própria
-- (Client ID Metadata Document) não ficam aqui.
CREATE TABLE oauth_clients (
    id TEXT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    redirect_uris TEXT[] NOT NULL CHECK (cardinality(redirect_uris) BETWEEN 1 AND 20),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Última vez que alguém autorizou (nulo = nunca): a faxina apaga os parados.
    last_used_at TIMESTAMPTZ NULL
);
CREATE INDEX idx_oauth_clients_unused ON oauth_clients (created_at) WHERE last_used_at IS NULL;

-- Uma ligação autorizada: a família de tokens. Apagar derruba tudo dela.
CREATE TABLE oauth_grants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_id TEXT NOT NULL,
    client_name VARCHAR(100) NOT NULL,
    scopes TEXT[] NOT NULL,
    -- Audiência (RFC 8707): o endereço do servidor MCP.
    resource TEXT NOT NULL,
    -- users.token_version do "sim": encerrar todas as sessões encerra a ligação.
    session_version INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_used_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_oauth_grants_user ON oauth_grants (user_id, last_used_at DESC);
CREATE INDEX idx_oauth_grants_client ON oauth_grants (client_id);

CREATE TABLE oauth_codes (
    code_hash BYTEA PRIMARY KEY CHECK (octet_length(code_hash) = 32),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_id TEXT NOT NULL,
    client_name VARCHAR(100) NOT NULL,
    redirect_uri TEXT NOT NULL,
    scopes TEXT[] NOT NULL,
    resource TEXT NOT NULL,
    code_challenge TEXT NOT NULL,
    session_version INTEGER NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    -- Trocado: guarda a ligação que nasceu dele, para derrubá-la se o código voltar.
    used_at TIMESTAMPTZ NULL,
    grant_id UUID NULL REFERENCES oauth_grants(id) ON DELETE SET NULL
);
CREATE INDEX idx_oauth_codes_expires ON oauth_codes (expires_at);

CREATE TABLE oauth_refresh_tokens (
    token_hash BYTEA PRIMARY KEY CHECK (octet_length(token_hash) = 32),
    grant_id UUID NOT NULL REFERENCES oauth_grants(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL,
    -- Já renovado: aparecer de novo é sinal de roubo.
    used_at TIMESTAMPTZ NULL
);
CREATE INDEX idx_oauth_refresh_grant ON oauth_refresh_tokens (grant_id);
CREATE INDEX idx_oauth_refresh_expires ON oauth_refresh_tokens (expires_at);

ALTER TABLE api_credentials ADD COLUMN grant_id UUID NULL REFERENCES oauth_grants(id) ON DELETE CASCADE;
CREATE INDEX idx_api_credentials_grant ON api_credentials (grant_id) WHERE grant_id IS NOT NULL;
