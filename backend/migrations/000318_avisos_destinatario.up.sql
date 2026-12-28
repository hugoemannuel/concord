-- Destinatário nos avisos do time tech (internal/aviso): todos, um usuário ou
-- um servidor específico. destinatario_tipo garante que apagar uma conta ou um
-- servidor nunca transforma um aviso direcionado em aviso global.
ALTER TABLE avisos
    ADD COLUMN IF NOT EXISTS destinatario_tipo TEXT NOT NULL DEFAULT 'todos',
    ADD COLUMN IF NOT EXISTS alvo_usuario_id UUID REFERENCES users (id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS alvo_servidor_id UUID REFERENCES servers (id) ON DELETE SET NULL;

ALTER TABLE avisos
    DROP CONSTRAINT IF EXISTS avisos_destinatario_tipo_check,
    DROP CONSTRAINT IF EXISTS avisos_destinatario_alvo_check;

ALTER TABLE avisos
    ADD CONSTRAINT avisos_destinatario_tipo_check
        CHECK (destinatario_tipo IN ('todos', 'usuario', 'servidor')),
    ADD CONSTRAINT avisos_destinatario_alvo_check
        CHECK (
            (destinatario_tipo = 'todos' AND alvo_usuario_id IS NULL AND alvo_servidor_id IS NULL)
            OR (destinatario_tipo = 'usuario' AND alvo_servidor_id IS NULL)
            OR (destinatario_tipo = 'servidor' AND alvo_usuario_id IS NULL)
        );

CREATE INDEX IF NOT EXISTS avisos_alvo_usuario ON avisos (alvo_usuario_id) WHERE alvo_usuario_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS avisos_alvo_servidor ON avisos (alvo_servidor_id) WHERE alvo_servidor_id IS NOT NULL;
