package creditos

// ValidAmount: valor de uma recarga dentro da faixa (R$ 5 a R$ 1.000) e em
// reais inteiros: pontos se compram inteiros (R$ 1 = 1 ponto, ADR 0086). A
// fração no saldo só vem da cripto que chega a menos (partial.go).
func ValidAmount(cents int) bool {
	return cents >= MinCents && cents <= MaxCents && cents%centsPerReal == 0
}

// centsPerReal: um real (= 1 ponto) em centavos.
const centsPerReal = 100

// moves: para onde cada status pode ir. Fora o pagamento que chega tarde
// (expired/failed → paid) e o que volta depois de estorno falho ou disputa
// ganha, o status só avança.
var moves = map[Status][]Status{
	StatusPending:  {StatusPaid, StatusExpired, StatusFailed},
	StatusExpired:  {StatusPaid},
	StatusFailed:   {StatusPaid},
	StatusPaid:     {StatusRefunded, StatusDisputed},
	StatusDisputed: {StatusPaid, StatusRefunded},
	StatusRefunded: {StatusPaid},
}

// CanMove: a recarga pode passar de from para to. Mesmo status é false.
func CanMove(from, to Status) bool {
	for _, s := range moves[from] {
		if s == to {
			return true
		}
	}
	return false
}

// settled: o pagamento já entrou (o que vem depois são estorno e disputa).
func settled(s Status) bool {
	return s == StatusPaid || s == StatusRefunded || s == StatusDisputed
}
