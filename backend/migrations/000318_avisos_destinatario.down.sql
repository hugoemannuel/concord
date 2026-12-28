DROP INDEX IF EXISTS avisos_alvo_servidor;
DROP INDEX IF EXISTS avisos_alvo_usuario;

ALTER TABLE avisos
    DROP CONSTRAINT IF EXISTS avisos_destinatario_alvo_check,
    DROP CONSTRAINT IF EXISTS avisos_destinatario_tipo_check,
    DROP COLUMN IF EXISTS alvo_servidor_id,
    DROP COLUMN IF EXISTS alvo_usuario_id,
    DROP COLUMN IF EXISTS destinatario_tipo;
