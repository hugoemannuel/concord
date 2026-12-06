package palpite

import "testing"

func sumPaid(m map[string]int) int {
	total := 0
	for _, v := range m {
		total += v
	}
	return total
}

// Bolo dividido: quem acertou divide o total na proporção do que pôs, em
// pontos inteiros; o que sobra do arredondamento vai, ponto a ponto, para
// as maiores frações (empate: menor id). A soma paga é sempre o total: os
// pontos comprados não somem no arredondamento.
func TestPayoutsBoloProporcional(t *testing.T) {
	bets := []Bet{
		{UserID: "u1", Option: OptionA, Points: 100},
		{UserID: "u2", Option: OptionA, Points: 200},
		{UserID: "u3", Option: OptionB, Points: 101},
	}
	got := Payouts(bets, OptionA)
	// total 401; u1: 401*100/300 = 133,67 → 134; u2: 401*200/300 = 267,33 → 267.
	if got["u1"] != 134 || got["u2"] != 267 || got["u3"] != 0 {
		t.Fatalf("payouts = %v", got)
	}
	if sumPaid(got) != 401 {
		t.Fatalf("pagou %d de 401", sumPaid(got))
	}
}

func TestPayoutsArredondamentoPagaOTotalExato(t *testing.T) {
	bets := []Bet{
		{UserID: "u1", Option: OptionB, Points: 10},
		{UserID: "u2", Option: OptionB, Points: 10},
		{UserID: "u3", Option: OptionB, Points: 10},
		{UserID: "u4", Option: OptionA, Points: 11},
	}
	got := Payouts(bets, OptionB)
	if sumPaid(got) != 41 {
		t.Fatalf("pagou %d de 41: %v", sumPaid(got), got)
	}
	// 41 ÷ 3 = 13,67 cada: os 2 que sobram vão para os menores ids.
	if got["u1"] != 14 || got["u2"] != 14 || got["u3"] != 13 {
		t.Fatalf("payouts = %v", got)
	}
}

func TestPayoutsNinguemNoLadoVencedorDevolve(t *testing.T) {
	bets := []Bet{
		{UserID: "u1", Option: OptionA, Points: 50},
		{UserID: "u2", Option: OptionA, Points: 70},
	}
	got := Payouts(bets, OptionB)
	if got["u1"] != 50 || got["u2"] != 70 {
		t.Fatalf("payouts = %v", got)
	}
}

func TestPayoutsSoUmLadoDevolveOQuePos(t *testing.T) {
	bets := []Bet{
		{UserID: "u1", Option: OptionA, Points: 50},
		{UserID: "u2", Option: OptionA, Points: 33},
	}
	got := Payouts(bets, OptionA)
	if got["u1"] != 50 || got["u2"] != 33 {
		t.Fatalf("payouts = %v", got)
	}
}

func TestPayoutsCanceladoDevolveTudo(t *testing.T) {
	bets := []Bet{
		{UserID: "u1", Option: OptionA, Points: 50},
		{UserID: "u2", Option: OptionB, Points: 70},
	}
	got := Payouts(bets, "")
	if got["u1"] != 50 || got["u2"] != 70 {
		t.Fatalf("payouts = %v", got)
	}
}

func TestPayoutsSemApostas(t *testing.T) {
	if got := Payouts(nil, OptionA); len(got) != 0 {
		t.Fatalf("payouts = %v", got)
	}
}

// Sem teto por palpite: apostas enormes não estouram a conta (o produto
// total × pontos passa de 64 bits e a divisão é feita em 128).
func TestPayoutsApostaEnormeSemEstouro(t *testing.T) {
	const big = 3_000_000_000_000_000_000 / 1000 // 3e15 pontos
	bets := []Bet{
		{UserID: "u1", Option: OptionA, Points: big * 2},
		{UserID: "u2", Option: OptionA, Points: big},
		{UserID: "u3", Option: OptionB, Points: big*1000 + 1},
	}
	got := Payouts(bets, OptionA)
	total := big*3 + big*1000 + 1
	if sumPaid(got) != total {
		t.Fatalf("pagou %d de %d", sumPaid(got), total)
	}
	if got["u1"] <= got["u2"] || got["u1"]-2*got["u2"] > 2 || got["u1"] < 0 || got["u2"] < 0 {
		t.Fatalf("payouts = %v", got)
	}
}
