package palpite

// O excesso só existe no 1 contra 1 (duas pessoas com pontos, uma de cada
// lado: duel). Com mais gente não há regra nenhuma: a call se equilibra como
// quiser e o bolo inteiro vai para quem acertou (payout.go).
//
// No 1 contra 1, quando os palpites travam, seja H o total do lado com mais
// pontos e L o do outro. Se H > L, quem está no lado pesado aceita a
// diferença (o padrão: sem escolha até a trava, aceitou) ou retira o que
// sobra: fica com L no palpite e recebe o resto de volta na hora. O lado
// leve não muda. Lados iguais: nada muda. A conta do app
// (features/palpites/lib) é a mesma.

// Escolhas para o excesso (ExcessInput.Excess, MyBet.Excess).
const (
	ExcessWithdraw = "withdraw"
	ExcessKeep     = "keep"
)

// parseExcess: "" é sem escolha (nil); withdraw e keep viram o Keep da
// aposta; o resto não vale.
func parseExcess(e string) (*bool, bool) {
	switch e {
	case "":
		return nil, true
	case ExcessWithdraw, ExcessKeep:
		keep := e == ExcessKeep
		return &keep, true
	}
	return nil, false
}

// excessOf: o nome da escolha da aposta.
func excessOf(keep bool) string {
	if keep {
		return ExcessKeep
	}
	return ExcessWithdraw
}

// sideTotals: os totais de a e b.
func sideTotals(bets []Bet) (a, b int64) {
	for _, bet := range bets {
		if bet.Option == OptionA {
			a += int64(bet.Points)
		} else {
			b += int64(bet.Points)
		}
	}
	return a, b
}

// heavierSide: a opção com mais pontos e os totais dela e do outro lado;
// "" com os lados iguais.
func heavierSide(a, b int64) (side string, heavy, light int64) {
	switch {
	case a > b:
		return OptionA, a, b
	case b > a:
		return OptionB, b, a
	}
	return "", a, b
}

// duel: o palpite é um 1 contra 1, duas pessoas com pontos, uma de cada
// lado. Só nele o excesso existe.
func duel(bets []Bet) bool {
	var a, b int
	for _, bet := range bets {
		switch {
		case bet.Points <= 0:
		case bet.Option == OptionA:
			a++
		default:
			b++
		}
	}
	return a == 1 && b == 1
}

// oneOnOne: o mesmo 1 contra 1, pelas pessoas com pontos de cada lado do
// palpite.
func (p Palpite) oneOnOne() bool { return p.CountA == 1 && p.CountB == 1 }

// keptAt: quanto de uma aposta de points do lado pesado fica no palpite.
// Manter tudo (ou sem lado pesado) fica com tudo. Sem teto por palpite: o
// produto é feito em 128 bits.
func keptAt(points int, keep bool, heavy, light int64) int {
	if keep || heavy <= light {
		return points
	}
	q, _ := mulDiv(uint64(points), uint64(light), uint64(heavy))
	return int(q)
}

// Returns: quanto volta para cada pessoa quando o palpite trava (só quem
// recebe algo aparece). Fora do 1 contra 1, ninguém.
func Returns(bets []Bet) map[string]int {
	out := map[string]int{}
	side, heavy, light := heavierSide(sideTotals(bets))
	if side == "" || !duel(bets) {
		return out
	}
	for _, b := range bets {
		if b.Option != side {
			continue
		}
		if back := b.Points - keptAt(b.Points, b.Keep, heavy, light); back > 0 {
			out[b.UserID] += back
		}
	}
	return out
}

// Project: os totais de a e b se o palpite travasse agora.
func Project(bets []Bet) (a, b int) {
	ta, tb := sideTotals(bets)
	back := 0
	for _, pts := range Returns(bets) {
		back += pts
	}
	if ta > tb {
		return int(ta) - back, int(tb)
	}
	return int(ta), int(tb) - back
}
