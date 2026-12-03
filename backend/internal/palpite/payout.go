package palpite

// Payouts: quanto cada pessoa recebe quando o palpite termina. Bolo
// dividido: quem acertou recebe total × (seus pontos ÷ pontos do lado
// vencedor), arredondado para baixo (a soma nunca passa do total; o resto do
// arredondamento some). Cancelado (winner vazio) ou ninguém no lado vencedor:
// cada um recebe o que pôs. Só o lado vencedor com apostas: a mesma conta
// devolve a cada um o que pôs. Quem perdeu não aparece no mapa.
func Payouts(bets []Bet, winner string) map[string]int {
	out := make(map[string]int, len(bets))
	var total, side int64
	for _, b := range bets {
		total += int64(b.Points)
		if b.Option == winner {
			side += int64(b.Points)
		}
	}
	if winner == "" || side == 0 {
		for _, b := range bets {
			out[b.UserID] += b.Points
		}
		return out
	}
	for _, b := range bets {
		if b.Option == winner {
			out[b.UserID] += int(total * int64(b.Points) / side)
		}
	}
	return out
}
