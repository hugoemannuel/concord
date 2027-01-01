-- Os exemplos rápidos apagados não voltam (eram só amostras da telemetria).
CREATE INDEX IF NOT EXISTS idx_apm_endpoint_windows_at ON apm_endpoint_windows (window_at DESC);
