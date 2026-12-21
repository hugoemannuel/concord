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

-- O banner anima: há um quadro parado guardado junto (/static).
ALTER TABLE server_profiles ADD COLUMN IF NOT EXISTS banner_animated BOOLEAN NOT NULL DEFAULT FALSE;
