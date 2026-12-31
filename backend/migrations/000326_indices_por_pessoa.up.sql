-- Índices que faltavam (31/12/2026, pg_stat_user_tables da produção).
--
-- server_members só tinha a chave (server_id, user_id): "os servidores desta
-- pessoa" lia a tabela inteira (1,06 milhão de varreduras, 2,7 bilhões de linhas
-- em 9 dias). friendships só ajudava quem pediu a amizade; quem recebeu, não
-- (1,03 milhão de varreduras, 723 milhões de linhas).
--
-- Sem CONCURRENTLY: cada migration roda numa transação (platform/database), e as
-- duas tabelas são pequenas (4.200 e 1.400 linhas): a trava dura milissegundos.
CREATE INDEX IF NOT EXISTS idx_server_members_user ON server_members (user_id, server_id);
CREATE INDEX IF NOT EXISTS idx_friendships_addressee ON friendships (addressee_id, requester_id);

-- O mesmo prefixo da chave primária (window_at, route, response_kind): só
-- custava escrita, 30 linhas por minuto.
DROP INDEX IF EXISTS idx_apm_endpoint_windows_at;
