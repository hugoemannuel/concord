-- Pacotes de figurinhas do app (docs/adr/0124-pacote-de-figurinhas-de-natal.md):
-- a figurinha é de um servidor (com quem a enviou) OU de um pacote oficial, que
-- não tem servidor nem dono. As linhas dos pacotes nascem no boot
-- (internal/stickerpack); os arquivos vão no binário.
ALTER TABLE server_stickers
    ADD COLUMN pack TEXT NULL,
    ALTER COLUMN server_id DROP NOT NULL,
    ALTER COLUMN uploader_id DROP NOT NULL,
    ADD CONSTRAINT server_stickers_origem_check CHECK (
        (pack IS NULL AND server_id IS NOT NULL AND uploader_id IS NOT NULL)
        OR (pack IS NOT NULL AND server_id IS NULL AND uploader_id IS NULL)
    );
