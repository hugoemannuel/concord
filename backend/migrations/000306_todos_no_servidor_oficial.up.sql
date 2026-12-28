-- As contas que já existiam entram no servidor oficial, como as novas (internal/oficial):
-- caladas (sem aviso de entrada), com as boas-vindas por fazer e só avisando menções.
-- Sem servidor oficial (servidor próprio), nada acontece.
WITH entering AS (
    INSERT INTO server_members (server_id, user_id, role)
    SELECT s.id, u.id, 'member'
    FROM servers s
    CROSS JOIN users u
    WHERE s.official AND u.active AND u.suspended_at IS NULL AND NOT u.is_bot AND NOT u.is_guest
      AND NOT EXISTS (SELECT 1 FROM server_bans b WHERE b.server_id = s.id AND b.user_id = u.id)
    ON CONFLICT DO NOTHING
    RETURNING server_id, user_id
), welcome AS (
    INSERT INTO server_boas_vindas_members (server_id, user_id, rules_version)
    SELECT b.server_id, e.user_id, CASE WHEN jsonb_array_length(b.rules) = 0 THEN b.rules_version ELSE 0 END
    FROM entering e
    JOIN server_boas_vindas b ON b.server_id = e.server_id AND b.enabled
    ON CONFLICT DO NOTHING
)
INSERT INTO server_notification_settings (user_id, server_id, level)
SELECT user_id, server_id, 'mentions' FROM entering
ON CONFLICT DO NOTHING;
