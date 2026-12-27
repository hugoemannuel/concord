-- Sons padrão da Salinha na mesa de áudio (docs/adr/0146-sons-padrao-na-mesa.md):
-- o som é de um servidor, com quem o enviou, OU padrão da Salinha, sem os dois.
-- As linhas dos padrão nascem no boot (internal/soundboard/defaults.go); os
-- arquivos vão no binário.
ALTER TABLE soundboard_sounds
    ALTER COLUMN server_id DROP NOT NULL,
    ALTER COLUMN uploader_id DROP NOT NULL,
    ADD CONSTRAINT soundboard_sounds_origem_check CHECK ((server_id IS NULL) = (uploader_id IS NULL));
