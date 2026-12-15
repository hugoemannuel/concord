package palpite

import (
	"reflect"
	"testing"
)

// 1 contra 1 (uma pessoa de cada lado): o lado mais pesado aceita a diferença
// (o padrão) ou retira o que sobra. O exemplo do dono: 300 contra 50.
func TestReturnsUmContraUm(t *testing.T) {
	cases := []struct {
		name string
		bets []Bet
		want map[string]int
		a, b int
	}{
		{"pesado aceita (padrão)", []Bet{{UserID: "eu", Option: OptionA, Points: 50, Keep: true}, {UserID: "ela", Option: OptionB, Points: 300, Keep: true}},
			map[string]int{}, 50, 300},
		{"pesado retira", []Bet{{UserID: "eu", Option: OptionA, Points: 50, Keep: true}, {UserID: "ela", Option: OptionB, Points: 300}},
			map[string]int{"ela": 250}, 50, 50},
		{"ao contrário: o pesado é o a", []Bet{{UserID: "eu", Option: OptionA, Points: 500}, {UserID: "ela", Option: OptionB, Points: 100, Keep: true}},
			map[string]int{"eu": 400}, 100, 100},
		{"o leve nunca muda, mesmo retirando", []Bet{{UserID: "eu", Option: OptionA, Points: 100}, {UserID: "ela", Option: OptionB, Points: 500, Keep: true}},
			map[string]int{}, 100, 500},
		{"lados iguais", []Bet{{UserID: "eu", Option: OptionA, Points: 150}, {UserID: "ela", Option: OptionB, Points: 150}},
			map[string]int{}, 150, 150},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			if got := Returns(c.bets); !reflect.DeepEqual(got, c.want) {
				t.Fatalf("Returns = %v, quer %v", got, c.want)
			}
			if a, b := Project(c.bets); a != c.a || b != c.b {
				t.Fatalf("Project = %d, %d; quer %d, %d", a, b, c.a, c.b)
			}
		})
	}
}

// Com mais de duas pessoas não há regra nenhuma: ninguém recebe nada de
// volta na trava, mesmo quem tinha escolhido retirar. O exemplo do dono: 2
// pessoas põem 100 em Ganha e 3 põem 1.000 em Perde.
func TestReturnsComMaisDeDuasPessoasNaoMexe(t *testing.T) {
	cases := map[string][]Bet{
		"2 contra 3": {
			{UserID: "g1", Option: OptionA, Points: 60}, {UserID: "g2", Option: OptionA, Points: 40},
			{UserID: "p1", Option: OptionB, Points: 500}, {UserID: "p2", Option: OptionB, Points: 300}, {UserID: "p3", Option: OptionB, Points: 200},
		},
		"1 contra 2": {
			{UserID: "g1", Option: OptionA, Points: 55},
			{UserID: "p1", Option: OptionB, Points: 150}, {UserID: "p2", Option: OptionB, Points: 50},
		},
		"2 contra 1, o sozinho é o pesado": {
			{UserID: "g1", Option: OptionA, Points: 50}, {UserID: "g2", Option: OptionA, Points: 5},
			{UserID: "p1", Option: OptionB, Points: 200},
		},
		"duas pessoas do mesmo lado": {
			{UserID: "g1", Option: OptionA, Points: 120}, {UserID: "g2", Option: OptionA, Points: 80},
		},
		"uma pessoa sozinha": {{UserID: "g1", Option: OptionA, Points: 120}},
	}
	for name, bets := range cases {
		t.Run(name, func(t *testing.T) {
			if got := Returns(bets); len(got) != 0 {
				t.Fatalf("Returns = %v, quer nada", got)
			}
			ta, tb := sideTotals(bets)
			if a, b := Project(bets); int64(a) != ta || int64(b) != tb {
				t.Fatalf("Project = %d, %d; quer os totais %d, %d", a, b, ta, tb)
			}
		})
	}
	if got := Returns(nil); len(got) != 0 {
		t.Fatalf("sem apostas = %v", got)
	}
}

// Quem já saiu do palpite (0 pontos) não conta como pessoa.
func TestDuelSoContaQuemTemPontos(t *testing.T) {
	bets := []Bet{{UserID: "eu", Option: OptionA, Points: 300}, {UserID: "ela", Option: OptionB, Points: 50}, {UserID: "saiu", Option: OptionB, Points: 0}}
	if !duel(bets) {
		t.Fatal("duas pessoas com pontos, uma de cada lado, é 1 contra 1")
	}
	if got := Returns(bets); !reflect.DeepEqual(got, map[string]int{"eu": 250}) {
		t.Fatalf("Returns = %v", got)
	}
}

func TestKeptAt(t *testing.T) {
	cases := []struct {
		points       int
		keep         bool
		heavy, light int64
		want         int
	}{
		{500, false, 500, 100, 100},
		{500, true, 500, 100, 500},
		{200, false, 533, 100, 37},
		{10, false, 510, 10, 0},
		{100, false, 0, 0, 100},
	}
	for _, c := range cases {
		if got := keptAt(c.points, c.keep, c.heavy, c.light); got != c.want {
			t.Fatalf("keptAt(%+v) = %d", c, got)
		}
	}
}

func TestParseExcess(t *testing.T) {
	cases := []struct {
		in   string
		keep *bool
		ok   bool
	}{
		{"", nil, true},
		{ExcessWithdraw, ptr(false), true},
		{ExcessKeep, ptr(true), true},
		{"tudo", nil, false},
	}
	for _, c := range cases {
		keep, ok := parseExcess(c.in)
		if ok != c.ok || !reflect.DeepEqual(keep, c.keep) {
			t.Fatalf("parseExcess(%q) = %v, %v", c.in, keep, ok)
		}
	}
	if excessOf(true) != ExcessKeep || excessOf(false) != ExcessWithdraw {
		t.Fatal("excessOf")
	}
}

func ptr[T any](v T) *T { return &v }

// Sem teto por palpite: o excesso de apostas enormes (pontos × L passa de
// 64 bits) sai certo e conserva o total.
func TestReturnsApostaEnormeSemEstouro(t *testing.T) {
	const heavy, light = 4_000_000_000_000_000, 3_000_000_000_000_000
	bets := []Bet{{UserID: "eu", Option: OptionA, Points: heavy}, {UserID: "ela", Option: OptionB, Points: light}}
	got := Returns(bets)
	if got["eu"] != heavy-light {
		t.Fatalf("Returns = %v", got)
	}
	if a, b := Project(bets); a != light || b != light {
		t.Fatalf("Project = %d, %d", a, b)
	}
}
