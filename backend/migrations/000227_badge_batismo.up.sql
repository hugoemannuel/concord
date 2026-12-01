-- Badge Padrinho do Nome (internal/badge, categoria "batismo"): quem sugeriu
-- o nome que venceu a votação do novo nome (internal/namevote). O backend
-- grava sozinho ao fechar a votação, se um nome ficou sozinho no topo; no
-- empate, o time concede à mão (SQL em docs/HOSPEDAGEM.md). Começa vazia;
-- tirar a linha tira o badge, mesmo já gravado em user_badges.
CREATE TABLE IF NOT EXISTS badge_batismo (
    user_id UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
