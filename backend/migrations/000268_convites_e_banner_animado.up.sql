-- Link próprio do servidor (/convite/turma-da-bia), convites com validade e limite
-- de usos e banner animado. Ver docs/adr/0114-link-proprio-e-convites-com-validade.md.

-- code: o nome sem hífen e em maiúsculas, no mesmo formato do código do convite: é por
-- ele que a busca acha o servidor. Sem nome (nulo), a linha fica para contar as trocas.
CREATE TABLE IF NOT EXISTS server_invite_names (
    server_id UUID PRIMARY KEY REFERENCES servers (id) ON DELETE CASCADE,
    name VARCHAR(25),
    code VARCHAR(25) UNIQUE,
    window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    window_changes INT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK ((name IS NULL) = (code IS NULL))
);

-- max_uses 0 = sem limite; expires_at nulo = não vence.
CREATE TABLE IF NOT EXISTS server_invite_links (
    id UUID PRIMARY KEY,
    code VARCHAR(16) NOT NULL UNIQUE,
    server_id UUID NOT NULL REFERENCES servers (id) ON DELETE CASCADE,
    created_by UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    max_uses INT NOT NULL DEFAULT 0 CHECK (max_uses >= 0),
    uses INT NOT NULL DEFAULT 0 CHECK (uses >= 0),
    expires_at TIMESTAMPTZ,
    last_used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (max_uses = 0 OR uses <= max_uses)
);

CREATE INDEX IF NOT EXISTS idx_server_invite_links_server ON server_invite_links (server_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_server_invite_links_creator ON server_invite_links (created_by);
CREATE INDEX IF NOT EXISTS idx_server_invite_links_expires ON server_invite_links (expires_at) WHERE expires_at IS NOT NULL;

-- Código de convite que já foi link de alguém e não vale mais (trocado, revogado,
-- vencido ou de servidor apagado): não pode virar o link próprio de outro servidor,
-- senão os links antigos já postados passariam a abrir o servidor dele. Por gatilho
-- para valer também na exclusão em cascata e no binário antigo.
CREATE TABLE IF NOT EXISTS retired_invite_codes (
    code VARCHAR(16) PRIMARY KEY,
    retired_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION retire_server_invite_code() RETURNS trigger AS $$
BEGIN
    IF OLD.invite_code IS NOT NULL THEN
        INSERT INTO retired_invite_codes (code) VALUES (OLD.invite_code) ON CONFLICT DO NOTHING;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION retire_invite_link_code() RETURNS trigger AS $$
BEGIN
    INSERT INTO retired_invite_codes (code) VALUES (OLD.code) ON CONFLICT DO NOTHING;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_retire_invite_code_update ON servers;
CREATE TRIGGER trg_retire_invite_code_update AFTER UPDATE OF invite_code ON servers
    FOR EACH ROW WHEN (OLD.invite_code IS DISTINCT FROM NEW.invite_code)
    EXECUTE FUNCTION retire_server_invite_code();
DROP TRIGGER IF EXISTS trg_retire_invite_code_delete ON servers;
CREATE TRIGGER trg_retire_invite_code_delete AFTER DELETE ON servers
    FOR EACH ROW EXECUTE FUNCTION retire_server_invite_code();
DROP TRIGGER IF EXISTS trg_retire_invite_link_code ON server_invite_links;
CREATE TRIGGER trg_retire_invite_link_code AFTER DELETE ON server_invite_links
    FOR EACH ROW EXECUTE FUNCTION retire_invite_link_code();

-- O banner anima: há um quadro parado guardado junto (/static).
ALTER TABLE server_profiles ADD COLUMN IF NOT EXISTS banner_animated BOOLEAN NOT NULL DEFAULT FALSE;
