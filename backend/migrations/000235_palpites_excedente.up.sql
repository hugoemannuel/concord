-- Palpites: o lado mais pesado escolhe o que fazer com o excesso
-- (internal/palpite/excess.go). Pontos seguem sem nenhuma ligação com os
-- créditos.

-- manter: a escolha da pessoa se o lado dela terminar com mais pontos que o
-- outro (false = retirar o que sobrar, o padrão). devolvido: o que voltou
-- para ela quando os palpites travaram; pontos passa a ser o que ficou no
-- palpite (0 = saiu com tudo de volta).
ALTER TABLE palpite_apostas ADD COLUMN IF NOT EXISTS manter BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE palpite_apostas ADD COLUMN IF NOT EXISTS devolvido INT NOT NULL DEFAULT 0 CHECK (devolvido >= 0);
ALTER TABLE palpite_apostas DROP CONSTRAINT IF EXISTS palpite_apostas_pontos_check;
ALTER TABLE palpite_apostas ADD CONSTRAINT palpite_apostas_pontos_check CHECK (pontos >= 0);

-- Novo lançamento: excedente:<palpite>:<pessoa>, o que voltou na trava.
ALTER TABLE palpite_pontos_lancamentos DROP CONSTRAINT IF EXISTS palpite_pontos_lancamentos_tipo_check;
ALTER TABLE palpite_pontos_lancamentos ADD CONSTRAINT palpite_pontos_lancamentos_tipo_check
    CHECK (tipo IN ('inicial', 'aposta', 'premio', 'devolucao', 'excedente'));
