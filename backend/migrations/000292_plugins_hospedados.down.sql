ALTER TABLE member_plugins DROP COLUMN permissions;
DROP TABLE plugin_versions;
-- Sem a página guardada, a ficha hospedada não abre nada.
DELETE FROM plugins WHERE source = 'hosted';
UPDATE plugins SET status = 'rejected' WHERE status = 'removed';
UPDATE plugins SET status = 'pending' WHERE status = 'draft';
UPDATE plugins SET icon = 'quebra-cabeca' WHERE icon NOT IN ('quebra-cabeca', 'bola');
DROP INDEX plugins_review_idx;
DROP INDEX plugins_author_idx;
ALTER TABLE plugins DROP CONSTRAINT plugins_icon_check;
ALTER TABLE plugins ADD CONSTRAINT plugins_icon_check CHECK (icon IN ('quebra-cabeca', 'bola'));
ALTER TABLE plugins DROP CONSTRAINT plugins_status_check;
ALTER TABLE plugins ADD CONSTRAINT plugins_status_check CHECK (status IN ('pending', 'approved', 'rejected'));
ALTER TABLE plugins
    DROP COLUMN link_enabled,
    DROP COLUMN permissions,
    DROP COLUMN review_version,
    DROP COLUMN live_version,
    DROP COLUMN version,
    DROP COLUMN source;
