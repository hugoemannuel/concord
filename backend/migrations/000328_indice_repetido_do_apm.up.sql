-- O mesmo prefixo da chave primária (window_at, route, response_kind): só
-- custava escrita, 30 linhas por minuto.
--
-- Os exemplos rápidos que já estão em apm_render_samples (o backend passou a
-- guardar só os de 16 ms ou mais) ficam: a limpeza de 14 dias os leva.
DROP INDEX IF EXISTS idx_apm_endpoint_windows_at;
