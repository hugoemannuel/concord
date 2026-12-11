-- Avisos enviados pelo time tech a qualquer momento (internal/aviso, ADR 0093):
-- o cartão aparece uma vez por aparelho, até expira_em ou encerrado_em.
CREATE TABLE IF NOT EXISTS avisos (
    id UUID PRIMARY KEY,
    titulo TEXT NOT NULL,
    texto TEXT NOT NULL,
    -- Arquivo em UPLOADS_DIR/avisos; nula = sem imagem.
    imagem_id UUID,
    botao_texto TEXT NOT NULL DEFAULT '',
    -- "app:<tela>" ou um endereço https; vazio = sem botão.
    botao_destino TEXT NOT NULL DEFAULT '',
    criado_por UUID REFERENCES users (id) ON DELETE SET NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expira_em TIMESTAMPTZ NOT NULL,
    encerrado_em TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS avisos_criado_em ON avisos (criado_em DESC);
