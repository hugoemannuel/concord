-- ADR 0167: percentil certo, memória e conexões do banco.
--
-- buckets: quantos pedidos caíram em cada faixa de latência (as 15 faixas de
-- platform/httpmetrics). Com eles o p50/p95 de qualquer período sai da soma das
-- faixas; antes o painel tirava média de p50 e mostrava o maior p95. Nulo nas
-- linhas de antes desta migration.
ALTER TABLE api_metrics ADD COLUMN IF NOT EXISTS buckets BIGINT[];
ALTER TABLE api_route_metrics ADD COLUMN IF NOT EXISTS buckets BIGINT[];

-- oom_kills: processos que o kernel matou por falta de memória no minuto
-- (/proc/vmstat). db_max_connections: o max_connections do Postgres.
ALTER TABLE host_metrics
    ADD COLUMN IF NOT EXISTS oom_kills BIGINT,
    ADD COLUMN IF NOT EXISTS db_max_connections INT;
