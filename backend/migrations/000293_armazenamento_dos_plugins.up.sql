-- O que um plugin guarda num servidor: do servidor inteiro (user_id nulo) ou de
-- cada pessoa. Sair do servidor, desinstalar ou apagar a conta limpa.
CREATE TABLE plugin_storage (
    plugin_id UUID NOT NULL REFERENCES plugins (id) ON DELETE CASCADE,
    server_id UUID NOT NULL REFERENCES servers (id) ON DELETE CASCADE,
    user_id UUID,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    size INTEGER NOT NULL,
    version BIGINT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (server_id, user_id) REFERENCES server_members (server_id, user_id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX plugin_storage_server_key ON plugin_storage (plugin_id, server_id, key) WHERE user_id IS NULL;
CREATE UNIQUE INDEX plugin_storage_member_key ON plugin_storage (plugin_id, server_id, user_id, key) WHERE user_id IS NOT NULL;
CREATE INDEX plugin_storage_server_idx ON plugin_storage (server_id);
CREATE INDEX plugin_storage_plugin_idx ON plugin_storage (plugin_id);
CREATE INDEX plugin_storage_member_idx ON plugin_storage (server_id, user_id) WHERE user_id IS NOT NULL;
