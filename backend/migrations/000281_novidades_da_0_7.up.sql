-- O pacote publicado como 0.6.158 em 21/12/2026 é a 0.7.0: as novidades dele vão
-- para ela. O deploy da 0.7.0 regrava a lista com o que entrou depois.
UPDATE changelog_releases SET version = '0.7.0'
WHERE version = '0.6.158' AND NOT EXISTS (SELECT 1 FROM changelog_releases WHERE version = '0.7.0');
