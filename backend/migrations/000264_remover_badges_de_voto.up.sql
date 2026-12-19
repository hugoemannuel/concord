-- Saem os badges da enquete do segundo turno (l, v22 e nulo) e a própria
-- enquete (internal/enquete foi removido): a Salinha não tem badge de partido
-- nem de voto. Apaga os tiers gravados e as respostas; sem aviso para ninguém.
DELETE FROM user_badges WHERE category IN ('l', 'v22', 'nulo');
DROP TABLE IF EXISTS escolhas;
