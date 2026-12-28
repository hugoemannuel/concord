-- Os favoritos dos sons padrão saem junto (cascata).
DELETE FROM soundboard_sounds WHERE server_id IS NULL;
ALTER TABLE soundboard_sounds
    DROP CONSTRAINT soundboard_sounds_origem_check,
    ALTER COLUMN uploader_id SET NOT NULL,
    ALTER COLUMN server_id SET NOT NULL;
