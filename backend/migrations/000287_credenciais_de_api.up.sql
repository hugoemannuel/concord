-- Credenciais da API pública: token de bot (sb_), pessoal (sp_) e de programa
-- ligado à conta por OAuth (so_). Só o SHA-256 do token fica no banco.
CREATE TABLE api_credentials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kind TEXT NOT NULL CHECK (kind IN ('bot', 'personal', 'oauth')),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    -- Programa que recebeu o acesso (só OAuth).
    client_id TEXT NULL,
    name VARCHAR(64) NOT NULL DEFAULT '',
    -- Vazio no bot: valem a tabela de rotas e as permissões dele no servidor.
    scopes TEXT[] NOT NULL DEFAULT '{}',
    token_hash BYTEA NOT NULL UNIQUE CHECK (octet_length(token_hash) = 32),
    -- users.token_version de quando nasceu: encerrar todas as sessões da conta
    -- encerra também o token pessoal e o de OAuth (o do bot não usa).
    session_version INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_used_at TIMESTAMPTZ NULL,
    expires_at TIMESTAMPTZ NULL
);

CREATE INDEX idx_api_credentials_user ON api_credentials (user_id, kind, created_at);
-- Um token por bot: trocar é apagar o antigo e gravar o novo juntos.
CREATE UNIQUE INDEX idx_api_credentials_one_bot ON api_credentials (user_id) WHERE kind = 'bot';
CREATE INDEX idx_api_credentials_expires ON api_credentials (expires_at) WHERE expires_at IS NOT NULL;
