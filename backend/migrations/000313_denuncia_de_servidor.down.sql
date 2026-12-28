DROP INDEX reports_one_open_server;
-- A versão anterior não conhece este alvo.
DELETE FROM reports WHERE target_type = 'server';
ALTER TABLE reports DROP CONSTRAINT reports_server_to_salinha;
ALTER TABLE reports DROP CONSTRAINT reports_target_type_check;
ALTER TABLE reports ADD CONSTRAINT reports_target_type_check
    CHECK (target_type IN ('message', 'profile'));
