-- apm_render_samples são exemplos para o painel ("as mais lentas desta tela"),
-- mas entravam todas: 480 mil linhas por dia, 96% delas de desenhos rápidos
-- (menos de 16 ms), 287 MB em 4 dias. O backend passou a guardar só as lentas;
-- aqui saem as rápidas que já estavam. TRUNCATE + volta das lentas em vez de
-- DELETE: devolve o disco na hora e não deixa 1,5 milhão de linhas mortas.
CREATE TEMP TABLE render_samples_lentas ON COMMIT DROP AS
    SELECT captured_at, screen, phase, actual_ms, base_ms, route_pattern, target, app_version
    FROM apm_render_samples WHERE actual_ms >= 16;
TRUNCATE apm_render_samples;
INSERT INTO apm_render_samples (captured_at, screen, phase, actual_ms, base_ms, route_pattern, target, app_version)
    SELECT captured_at, screen, phase, actual_ms, base_ms, route_pattern, target, app_version
    FROM render_samples_lentas;

-- O mesmo prefixo da chave primária (window_at, route, response_kind): só
-- custava escrita, 30 linhas por minuto.
DROP INDEX IF EXISTS idx_apm_endpoint_windows_at;
