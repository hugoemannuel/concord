-- Comentário do card já levado para a issue do GitHub (no corpo ou como comentário).
-- Os que já existem contam como levados: não reenviar a discussão antiga.
ALTER TABLE proposal_comments ADD COLUMN github_mirrored BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE proposal_comments ALTER COLUMN github_mirrored SET DEFAULT false;
