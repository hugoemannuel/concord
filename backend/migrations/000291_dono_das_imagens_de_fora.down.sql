DROP INDEX IF EXISTS idx_external_images_owner;
ALTER TABLE external_images DROP COLUMN IF EXISTS owner_id;
