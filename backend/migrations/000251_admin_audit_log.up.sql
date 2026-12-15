-- Auditoria do painel do time em /admin (internal/admin, ADR 0097): quem do
-- time fez que ação, sobre quem ou o quê, quando, com um detalhe pequeno em
-- JSON (motivo, se o alvo é do time). Só acréscimo: o painel não edita nem
-- apaga. Conta de quem agiu apagada: a linha fica, sem o autor.
CREATE TABLE IF NOT EXISTS admin_audit_log (
    id BIGSERIAL PRIMARY KEY,
    actor_id UUID REFERENCES users (id) ON DELETE SET NULL,
    action TEXT NOT NULL CHECK (char_length(action) BETWEEN 1 AND 64),
    target_type TEXT NOT NULL DEFAULT '' CHECK (char_length(target_type) <= 32),
    target_id TEXT NOT NULL DEFAULT '' CHECK (char_length(target_id) <= 64),
    detail JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (octet_length(detail::text) <= 4096),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- A aba lista da mais nova para a mais antiga, com filtro por pessoa e por ação.
CREATE INDEX IF NOT EXISTS admin_audit_log_actor_idx ON admin_audit_log (actor_id, id DESC);
CREATE INDEX IF NOT EXISTS admin_audit_log_action_idx ON admin_audit_log (action, id DESC);
