-- Festas em tela cheia (internal/festa, ADR 0123): quem já viu o dia de Natal
-- e a virada do ano. Uma linha por conta e festa: vista num aparelho, não
-- abre de novo em outro.
CREATE TABLE IF NOT EXISTS festas_vistas (
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    festa_id TEXT NOT NULL,
    vista_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, festa_id)
);
