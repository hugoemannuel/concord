-- Palpites: o excesso só existe no 1 contra 1 e, sem escolha até a trava, a
-- pessoa aceitou a diferença (internal/palpite/excess.go). A aposta passa a
-- nascer em manter; as que já existem ficam com a escolha que tinham.
ALTER TABLE palpite_apostas ALTER COLUMN manter SET DEFAULT TRUE;
