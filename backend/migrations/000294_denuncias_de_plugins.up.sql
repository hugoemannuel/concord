-- Denúncias de plugins, vistas só pelo time na tela de revisão.
CREATE TABLE plugin_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plugin_id UUID NOT NULL REFERENCES plugins (id) ON DELETE CASCADE,
    reporter_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    version INTEGER NOT NULL,
    reason TEXT NOT NULL CHECK (reason IN ('golpe', 'dados', 'ofensivo', 'quebrado', 'outro')),
    details TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at TIMESTAMPTZ,
    resolved_by UUID REFERENCES users (id) ON DELETE SET NULL
);
-- Uma denúncia em aberto por pessoa e plugin.
CREATE UNIQUE INDEX plugin_reports_open_key ON plugin_reports (plugin_id, reporter_id) WHERE resolved_at IS NULL;
CREATE INDEX plugin_reports_open_idx ON plugin_reports (created_at) WHERE resolved_at IS NULL;
