-- Plugins com a página guardada pela Salinha: cada edição é uma versão, com a
-- ficha e as permissões dela. O que vale nos servidores é a live_version; o time
-- aprova a review_version. Nos de URL (source = 'url') as versões ficam em 0.
ALTER TABLE plugins
    ADD COLUMN source TEXT NOT NULL DEFAULT 'url' CHECK (source IN ('url', 'hosted')),
    ADD COLUMN version INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN live_version INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN review_version INTEGER,
    ADD COLUMN permissions TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN link_enabled BOOLEAN NOT NULL DEFAULT FALSE;

-- draft: rascunho, ainda sem pedido de vitrine; removed: tirado do ar pelo time.
ALTER TABLE plugins DROP CONSTRAINT plugins_status_check;
ALTER TABLE plugins ADD CONSTRAINT plugins_status_check
    CHECK (status IN ('draft', 'pending', 'approved', 'rejected', 'removed'));

ALTER TABLE plugins DROP CONSTRAINT plugins_icon_check;
ALTER TABLE plugins ADD CONSTRAINT plugins_icon_check
    CHECK (icon IN ('quebra-cabeca', 'bola', 'enquete', 'relogio', 'dado', 'estrela', 'musica', 'jogo', 'calendario', 'grafico'));

CREATE INDEX plugins_author_idx ON plugins (author_id);
CREATE INDEX plugins_review_idx ON plugins (updated_at) WHERE status = 'pending' OR review_version IS NOT NULL;

CREATE TABLE plugin_versions (
    plugin_id UUID NOT NULL REFERENCES plugins (id) ON DELETE CASCADE,
    version INTEGER NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    icon TEXT NOT NULL,
    permissions TEXT[] NOT NULL DEFAULT '{}',
    html TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (plugin_id, version)
);

-- O que o membro aceitou ao ligar.
ALTER TABLE member_plugins ADD COLUMN permissions TEXT[] NOT NULL DEFAULT '{}';
