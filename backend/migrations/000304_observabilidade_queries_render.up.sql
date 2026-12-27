-- Observabilidade de queries SQL e renderização React (ADR 0141).

CREATE TABLE IF NOT EXISTS apm_endpoint_windows (
    window_at TIMESTAMPTZ NOT NULL,
    route TEXT NOT NULL,
    response_kind TEXT NOT NULL DEFAULT 'json',
    requests INTEGER NOT NULL,
    errors INTEGER NOT NULL DEFAULT 0,
    total_ms DOUBLE PRECISION NOT NULL,
    db_ms DOUBLE PRECISION NOT NULL DEFAULT 0,
    app_ms DOUBLE PRECISION NOT NULL DEFAULT 0,
    other_ms DOUBLE PRECISION NOT NULL DEFAULT 0,
    query_count INTEGER NOT NULL DEFAULT 0,
    n_plus_one_requests INTEGER NOT NULL DEFAULT 0,
    p50_ms DOUBLE PRECISION NOT NULL,
    p95_ms DOUBLE PRECISION NOT NULL,
    max_ms DOUBLE PRECISION NOT NULL,
    buckets BIGINT[] NOT NULL,
    PRIMARY KEY (window_at, route, response_kind)
);

CREATE INDEX IF NOT EXISTS idx_apm_endpoint_windows_at
    ON apm_endpoint_windows (window_at DESC);

CREATE INDEX IF NOT EXISTS idx_apm_endpoint_windows_route
    ON apm_endpoint_windows (route, window_at DESC);

CREATE TABLE IF NOT EXISTS apm_traces (
    id BIGSERIAL PRIMARY KEY,
    captured_at TIMESTAMPTZ NOT NULL,
    route TEXT NOT NULL,
    response_kind TEXT NOT NULL DEFAULT 'json',
    status INTEGER NOT NULL,
    bucket TEXT NOT NULL,
    total_ms DOUBLE PRECISION NOT NULL,
    db_ms DOUBLE PRECISION NOT NULL,
    app_ms DOUBLE PRECISION NOT NULL,
    other_ms DOUBLE PRECISION NOT NULL,
    query_count INTEGER NOT NULL,
    has_n_plus_one BOOLEAN NOT NULL DEFAULT FALSE,
    spans JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_apm_traces_route_at
    ON apm_traces (route, captured_at DESC);

CREATE INDEX IF NOT EXISTS idx_apm_traces_at
    ON apm_traces (captured_at);

CREATE TABLE IF NOT EXISTS apm_render_windows (
    window_at TIMESTAMPTZ NOT NULL,
    screen TEXT NOT NULL,
    phase TEXT NOT NULL,
    renders INTEGER NOT NULL,
    slow_renders INTEGER NOT NULL DEFAULT 0,
    total_ms DOUBLE PRECISION NOT NULL,
    base_total_ms DOUBLE PRECISION NOT NULL DEFAULT 0,
    max_ms DOUBLE PRECISION NOT NULL,
    buckets BIGINT[] NOT NULL,
    PRIMARY KEY (window_at, screen, phase)
);

CREATE INDEX IF NOT EXISTS idx_apm_render_windows_at
    ON apm_render_windows (window_at DESC);

CREATE INDEX IF NOT EXISTS idx_apm_render_windows_screen
    ON apm_render_windows (screen, window_at DESC);

CREATE TABLE IF NOT EXISTS apm_render_samples (
    id BIGSERIAL PRIMARY KEY,
    captured_at TIMESTAMPTZ NOT NULL,
    screen TEXT NOT NULL,
    phase TEXT NOT NULL,
    actual_ms DOUBLE PRECISION NOT NULL,
    base_ms DOUBLE PRECISION NOT NULL,
    route_pattern TEXT NOT NULL DEFAULT '',
    target TEXT NOT NULL DEFAULT '',
    app_version TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_apm_render_samples_screen_at
    ON apm_render_samples (screen, captured_at DESC);

CREATE INDEX IF NOT EXISTS idx_apm_render_samples_at
    ON apm_render_samples (captured_at);
