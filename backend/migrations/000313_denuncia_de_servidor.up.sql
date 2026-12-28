-- Denúncia de servidor (#939, ADR 0147): o terceiro alvo, que vai só para a
-- equipe da Salinha. reported_user_id é o dono, quem responde pelo servidor.
ALTER TABLE reports DROP CONSTRAINT reports_target_type_check;
ALTER TABLE reports ADD CONSTRAINT reports_target_type_check
    CHECK (target_type IN ('message', 'profile', 'server'));
ALTER TABLE reports ADD CONSTRAINT reports_server_to_salinha
    CHECK (target_type <> 'server' OR destination = 'salinha');

-- Uma denúncia aberta por pessoa e servidor, seja qual for o motivo.
CREATE UNIQUE INDEX reports_one_open_server
    ON reports (reporter_id, server_id)
    WHERE status = 'open' AND target_type = 'server' AND server_id IS NOT NULL;
