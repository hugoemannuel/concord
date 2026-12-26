-- A live em 4K saiu em 26/12/2026 num pacote numerado 0.7.11, sozinha nele, mas é a novidade
-- da 0.8.0: o deploy da 0.8.0 a publica com o texto novo. Apaga em vez de renomear porque a
-- 0.7.12 saiu no meio, e a 0.8.0 ficaria abaixo dela na página de Novidades.
DELETE FROM changelog_releases r
WHERE r.version = '0.7.11'
  AND NOT EXISTS (
    SELECT 1 FROM changelog_entries e
    WHERE e.release_id = r.id AND e.source <> '2026-12-25-live-nativa-no-windows.md'
  );
