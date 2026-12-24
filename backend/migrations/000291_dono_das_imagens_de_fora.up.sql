-- De quem é o espaço de cada imagem de fora (o servidor ou, na DM, o bot): cada um
-- tem uma cota, e um não apaga as imagens do outro. Sem FK: apagado o dono, as
-- mensagens vão junto e a faxina leva as imagens.
ALTER TABLE external_images ADD COLUMN IF NOT EXISTS owner_id UUID;
CREATE INDEX IF NOT EXISTS idx_external_images_owner ON external_images (owner_id, used_at);
