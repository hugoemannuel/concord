-- As mensagens que usaram uma figurinha de pacote ficam com o nome dela
-- (deleted_sticker_name, gatilho da 000193).
DELETE FROM server_stickers WHERE pack IS NOT NULL;
ALTER TABLE server_stickers
    DROP CONSTRAINT server_stickers_origem_check,
    ALTER COLUMN uploader_id SET NOT NULL,
    ALTER COLUMN server_id SET NOT NULL,
    DROP COLUMN pack;
