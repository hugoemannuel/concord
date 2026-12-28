-- Aba Desempenho completa (ADR 0149): total por minuto, falhas por status,
-- consultas por rota e render por versão do app.

ALTER TABLE apm_endpoint_windows
    ADD COLUMN IF NOT EXISTS errors_5xx INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS statuses JSONB NOT NULL DEFAULT '{}';

-- Uma linha por minuto medido, com a soma de todas as rotas (também as que não
-- couberam em apm_endpoint_windows). Minuto sem linha = o servidor não mediu;
-- linha com zero pedidos = mediu e não chegou nada.
CREATE TABLE IF NOT EXISTS apm_minutes (
    window_at TIMESTAMPTZ PRIMARY KEY,
    requests INTEGER NOT NULL,
    errors INTEGER NOT NULL DEFAULT 0,
    errors_5xx INTEGER NOT NULL DEFAULT 0,
    total_ms DOUBLE PRECISION NOT NULL DEFAULT 0,
    db_ms DOUBLE PRECISION NOT NULL DEFAULT 0,
    app_ms DOUBLE PRECISION NOT NULL DEFAULT 0,
    other_ms DOUBLE PRECISION NOT NULL DEFAULT 0,
    query_count INTEGER NOT NULL DEFAULT 0,
    n_plus_one_requests INTEGER NOT NULL DEFAULT 0,
    max_ms DOUBLE PRECISION NOT NULL DEFAULT 0,
    buckets BIGINT[] NOT NULL
);

-- O texto de cada consulta, sem nenhum valor. id = hash do SQL normalizado.
CREATE TABLE IF NOT EXISTS apm_queries (
    id BIGINT PRIMARY KEY,
    label TEXT NOT NULL,
    sql TEXT NOT NULL,
    seen_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_apm_queries_seen_at ON apm_queries (seen_at);

-- Consulta x rota, de 5 em 5 minutos (só as que mais gastaram tempo).
CREATE TABLE IF NOT EXISTS apm_query_windows (
    window_at TIMESTAMPTZ NOT NULL,
    query_id BIGINT NOT NULL,
    route TEXT NOT NULL,
    requests INTEGER NOT NULL,
    calls INTEGER NOT NULL,
    errors INTEGER NOT NULL DEFAULT 0,
    repeated_requests INTEGER NOT NULL DEFAULT 0,
    max_per_request INTEGER NOT NULL DEFAULT 0,
    total_ms DOUBLE PRECISION NOT NULL,
    max_ms DOUBLE PRECISION NOT NULL,
    PRIMARY KEY (window_at, query_id, route)
);

CREATE INDEX IF NOT EXISTS idx_apm_query_windows_query ON apm_query_windows (query_id, window_at);
CREATE INDEX IF NOT EXISTS idx_apm_query_windows_route ON apm_query_windows (route, window_at);

-- Render por versão e tipo do app, por hora (o lote do app já traz os dois).
CREATE TABLE IF NOT EXISTS apm_render_versions (
    hour_at TIMESTAMPTZ NOT NULL,
    screen TEXT NOT NULL,
    target TEXT NOT NULL,
    app_version TEXT NOT NULL,
    renders INTEGER NOT NULL,
    slow_renders INTEGER NOT NULL DEFAULT 0,
    total_ms DOUBLE PRECISION NOT NULL,
    max_ms DOUBLE PRECISION NOT NULL,
    buckets BIGINT[] NOT NULL,
    PRIMARY KEY (hour_at, screen, target, app_version)
);
