-- Salinhas em Jogo: vagas podem ficar restritas ao servidor de origem.
ALTER TABLE sej_matches
    ADD COLUMN audience TEXT NOT NULL DEFAULT 'network',
    ADD CONSTRAINT chk_sej_matches_audience
        CHECK (audience IN ('network', 'server') AND (audience <> 'server' OR kind = 'vagas'));

CREATE INDEX idx_sej_matches_internal
    ON sej_matches (server_id, starts_at)
    WHERE audience = 'server' AND status = 'open';
