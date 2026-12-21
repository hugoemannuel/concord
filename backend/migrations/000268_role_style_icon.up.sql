-- Cor em degradê e ícone do cargo (ADR 0112). A coluna color continua sendo a
-- primeira cor (app antigo mostra a cor lisa). O ícone é uma imagem
-- (/api/role-icons/<uuid>) ou um emoji, nunca os dois.
ALTER TABLE roles ADD COLUMN IF NOT EXISTS color_style TEXT NOT NULL DEFAULT 'solid';
ALTER TABLE roles ADD COLUMN IF NOT EXISTS color_secondary INTEGER;
ALTER TABLE roles ADD COLUMN IF NOT EXISTS icon_url TEXT;
ALTER TABLE roles ADD COLUMN IF NOT EXISTS icon_emoji TEXT;
