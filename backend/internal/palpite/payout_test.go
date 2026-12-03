package palpite

import "testing"

func sumPaid(m map[string]int) int {
	total := 0
	for _, v := range m {
		total += v
	}
	return total
}

// Bolo dividido: quem acertou divide o total na proporção do que pôs,
// arredondado para baixo; a soma paga nunca passa do total.
func TestPayoutsBoloProporcional(t *testing.T) {
	bets := []Bet{
		{UserID: "u1", Option: OptionA, Points: 100},
		{UserID: "u2", Option: OptionA, Points: 200},
		{UserID: "u3", Option: OptionB, Points: 101},
	}
	got := Payouts(bets, OptionA)
	// total 401; u1: 401*100/300 = 133,66 → 133; u2: 401*200/300 = 267,33 → 267.
	if got["u1"] != 133 || got["u2"] != 267 || got["u3"] != 0 {
		t.Fatalf("payouts = %v", got)
	}
	if sumPaid(got) > 401 {
		t.Fatalf("pagou %d de 401", sumPaid(got))
	}
}

func TestPayoutsArredondamentoNuncaPassaDoTotal(t *testing.T) {
	bets := []Bet{
		{UserID: "u1", Option: OptionB, Points: 10},
		{UserID: "u2", Option: OptionB, Points: 10},
		{UserID: "u3", Option: OptionB, Points: 10},
		{UserID: "u4", Option: OptionA, Points: 11},
	}
	got := Payouts(bets, OptionB)
	if sumPaid(got) > 41 {
		t.Fatalf("pagou %d de 41: %v", sumPaid(got), got)
	}
	if got["u1"] != 13 || got["u2"] != 13 || got["u3"] != 13 {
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
