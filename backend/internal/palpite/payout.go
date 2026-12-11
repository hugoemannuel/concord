package palpite

import (
	"math/bits"
	"sort"
)

// Payouts: quanto cada pessoa recebe quando o palpite termina. Bolo
// dividido: quem acertou recebe total × (seus pontos ÷ pontos do lado
// vencedor), em pontos inteiros; o que sobra do arredondamento vai, um
// ponto por pessoa, para as maiores frações (empate: menor id), e a soma
// paga é sempre o total (os pontos são comprados: nada some no
// arredondamento). Cancelado (winner vazio) ou ninguém no lado vencedor:
// cada um recebe o que pôs. Só o lado vencedor com apostas: a mesma conta
// devolve a cada um o que pôs. Quem perdeu não aparece no mapa. Sem teto
// por palpite: o produto é feito em 128 bits (mulDiv).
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
	type share struct {
		user string
		rem  uint64
	}
	var shares []share
	left := total
	for _, b := range bets {
		if b.Option != winner {
			continue
		}
		q, r := mulDiv(uint64(total), uint64(b.Points), uint64(side))
		out[b.UserID] += int(q)
		left -= int64(q)
		shares = append(shares, share{b.UserID, r})
	}
	sort.Slice(shares, func(i, j int) bool {
		if shares[i].rem != shares[j].rem {
			return shares[i].rem > shares[j].rem
		}
		return shares[i].user < shares[j].user
	})
	for i := 0; left > 0 && i < len(shares); i++ {
		out[shares[i].user]++
		left--
	}
	return out
}

// mulDiv: a × b ÷ c e o resto, sem estourar (produto em 128 bits). O
// quociente cabe em 64 bits porque a ≤ c ou b ≤ c em todo uso aqui.
func mulDiv(a, b, c uint64) (q, r uint64) {
	hi, lo := bits.Mul64(a, b)
	return bits.Div64(hi, lo, c)
}
