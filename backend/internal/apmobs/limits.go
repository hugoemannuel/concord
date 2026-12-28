package apmobs

// Os limiares da aba Desempenho, num lugar só: o que vira aviso em "O que
// arrumar primeiro" e quando dá para comparar com o período anterior. Pouca
// amostra nunca vira aviso.
const (
	// Comparação com o período anterior.
	minPreviousCoverage   = 0.5 // metade dos minutos medidos
	minComparableRequests = 20
	minComparableRenders  = 50

	// Rota falhando (5xx).
	failureMinRequests = 20
	failureMinCount    = 3
	failurePct         = 1.0
	failureHighPct     = 5.0

	// Rota que piorou contra o período anterior (p95).
	slowerMinRequests = 50
	slowerMinMs       = 200.0
	slowerMinGainMs   = 100.0
	slowerRatio       = 1.5
	slowerHighRatio   = 3.0

	// Consulta repetida no mesmo pedido (N+1).
	repeatMinRequests = 20
	repeatPct         = 20.0
	repeatHighPct     = 80.0
	repeatMinDBMs     = 20.0 // tempo de banco por pedido: repetição barata não incomoda

	// Rota que sozinha toma boa parte do tempo do servidor.
	hogMinRequests  = 50
	hogMinRoutes    = 5
	hogTimeSharePct = 30.0
	hogMinTotalMs   = 30_000.0

	// Consulta pesada: boa parte do tempo de banco, ou lenta de verdade.
	queryMinCalls   = 20
	queryDBSharePct = 25.0
	queryMinTotalMs = 10_000.0
	querySlowAvgMs  = 100.0
	querySlowHighMs = 500.0

	// Tela que engasga (desenho acima de 16 ms perde um quadro).
	screenMinRenders  = 200
	screenSlowPct     = 15.0
	screenSlowHighPct = 40.0
	screenMinP95Ms    = 33.0

	maxPerKind   = 3
	maxAttention = 8
)
