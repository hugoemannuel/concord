-- Créditos: o aviso "Você ganhou um presente!" (internal/creditos, gifts.go).
-- Cada presente recebido (presente comprado ou transferência recebida) é
-- anunciado até a pessoa fechar a janela; a linha aqui diz que ela já viu.
-- O razão continua só de inserção: o "visto" mora nesta tabela, uma linha
-- por lançamento (sem corrida entre dois créditos que chegam juntos).
CREATE TABLE IF NOT EXISTS creditos_presentes_vistos (
    lancamento_id BIGINT PRIMARY KEY REFERENCES creditos_lancamentos (id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    visto_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Os presentes que já existiam antes do aviso foram vistos no extrato: não
-- viram janela na primeira abertura depois do deploy.
INSERT INTO creditos_presentes_vistos (lancamento_id, user_id)
SELECT id, user_id FROM creditos_lancamentos
WHERE tipo IN ('presente', 'transferencia_recebida') AND user_id IS NOT NULL
ON CONFLICT (lancamento_id) DO NOTHING;

-- A lista dos não vistos olha só os presentes recebidos da pessoa.
CREATE INDEX IF NOT EXISTS creditos_lancamentos_presentes
    ON creditos_lancamentos (user_id, id DESC) WHERE tipo IN ('presente', 'transferencia_recebida');
