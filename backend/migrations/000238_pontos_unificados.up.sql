-- Pontos: um saldo só (ADR 0086). Quem compra pontos (R$ 1 = 1 ponto) joga
-- palpites com eles. O razão dos créditos (creditos_lancamentos, em
-- centavos: 1 ponto = 100) passa a ser a única fonte da verdade; os palpites
-- lançam nele, na mesma transação da mudança do palpite. As tabelas antigas
-- de pontos (palpite_pontos_saldos e palpite_pontos_lancamentos) ficam no
-- banco, mas ninguém mais lê nem escreve nelas.

-- Os tipos novos: o que vai para um palpite (palpite_aposta), o prêmio, a
-- devolução do cancelado e a sobra devolvida na trava. Os pontos iniciais do
-- time e o saldo antigo dos palpites entram como 'ajuste'.
ALTER TABLE creditos_lancamentos DROP CONSTRAINT IF EXISTS creditos_lancamentos_tipo_check;
ALTER TABLE creditos_lancamentos ADD CONSTRAINT creditos_lancamentos_tipo_check
    CHECK (tipo IN ('recarga', 'estorno', 'estorno_desfeito', 'disputa', 'disputa_ganha', 'gasto', 'ajuste',
        'transferencia_enviada', 'transferencia_recebida', 'presente',
        'palpite_aposta', 'palpite_premio', 'palpite_devolucao', 'palpite_excedente'));

-- Sem teto por palpite (só o saldo): um lançamento e uma aposta grandes não
-- podem estourar o inteiro de 32 bits.
ALTER TABLE creditos_lancamentos ALTER COLUMN valor_centavos TYPE BIGINT;
ALTER TABLE palpite_apostas ALTER COLUMN pontos TYPE BIGINT, ALTER COLUMN devolvido TYPE BIGINT;

-- pago: o que a pessoa recebeu quando o palpite terminou (prêmio ou
-- devolução), antes lido do razão antigo. As apostas já encerradas copiam
-- o que está nele.
ALTER TABLE palpite_apostas ADD COLUMN IF NOT EXISTS pago BIGINT NOT NULL DEFAULT 0;
ALTER TABLE palpite_apostas DROP CONSTRAINT IF EXISTS palpite_apostas_pago_check;
ALTER TABLE palpite_apostas ADD CONSTRAINT palpite_apostas_pago_check CHECK (pago >= 0);
UPDATE palpite_apostas a SET pago = s.total
FROM (
    SELECT palpite_id, user_id, SUM(pontos) AS total FROM palpite_pontos_lancamentos
    WHERE tipo IN ('premio', 'devolucao') AND palpite_id IS NOT NULL AND user_id IS NOT NULL
    GROUP BY palpite_id, user_id
) s
WHERE s.palpite_id = a.palpite_id AND s.user_id = a.user_id AND a.pago = 0 AND s.total > 0;

-- O saldo antigo de pontos de cada pessoa entra no razão único, em dois
-- ajustes com chave por pessoa (rodar de novo não lança outra vez): os
-- pontos iniciais que ela já ganhou (a mesma chave que o servidor usa para
-- dar os iniciais ao time: quem já ganhou não ganha de novo) e o resto do
-- saldo antigo (o que ganhou ou perdeu nos palpites; os pontos que estão em
-- palpites abertos voltam pelo prêmio ou pela devolução, já no razão único).
-- O saldo de créditos de quem tem os dois soma (R$ 112,58 vira 112,58
-- pontos, mais o saldo antigo dos palpites).
WITH antigos AS (
    SELECT s.user_id, s.pontos::bigint AS saldo, COALESCE((
        SELECT SUM(l.pontos) FROM palpite_pontos_lancamentos l
        WHERE l.user_id = s.user_id AND l.tipo = 'inicial'), 0)::bigint AS inicial
    FROM palpite_pontos_saldos s
),
novos AS (
    SELECT user_id, 'ajuste:pontos_iniciais:' || user_id::text AS chave, inicial * 100 AS centavos,
        'Pontos iniciais' AS descricao
    FROM antigos WHERE inicial <> 0
    UNION ALL
    SELECT user_id, 'ajuste:palpites_antigos:' || user_id::text, (saldo - inicial) * 100,
        'Saldo dos palpites antes da mudança'
    FROM antigos WHERE saldo <> inicial
),
inseridos AS (
    INSERT INTO creditos_lancamentos (user_id, tipo, valor_centavos, chave, descricao)
    SELECT user_id, 'ajuste', centavos, chave, descricao FROM novos
    ON CONFLICT (chave) DO NOTHING
    RETURNING user_id, valor_centavos
)
INSERT INTO creditos_saldos (user_id, saldo_centavos)
SELECT user_id, SUM(valor_centavos)::bigint FROM inseridos GROUP BY user_id
ON CONFLICT (user_id) DO UPDATE SET
    saldo_centavos = creditos_saldos.saldo_centavos + EXCLUDED.saldo_centavos, atualizado_em = NOW();
