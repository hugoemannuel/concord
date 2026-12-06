package palpite

import (
	"reflect"
	"testing"
)

// O exemplo do dono: 500 de um lado, 100 do outro.
func TestReturnsQuinhentosContraCem(t *testing.T) {
	cases := []struct {
		name string
		bets []Bet
		want map[string]int
		a, b int
	}{
		{"pesado retira (padrão)", []Bet{{UserID: "eu", Option: OptionA, Points: 500}, {UserID: "ela", Option: OptionB, Points: 100}},
			map[string]int{"eu": 400}, 100, 100},
		{"pesado mantém", []Bet{{UserID: "eu", Option: OptionA, Points: 500, Keep: true}, {UserID: "ela", Option: OptionB, Points: 100}},
			map[string]int{}, 500, 100},
		{"ao contrário: o pesado é o b", []Bet{{UserID: "eu", Option: OptionA, Points: 100}, {UserID: "ela", Option: OptionB, Points: 500}},
			map[string]int{"ela": 400}, 100, 100},
		{"o leve nunca muda, mesmo com manter", []Bet{{UserID: "eu", Option: OptionA, Points: 100, Keep: true}, {UserID: "ela", Option: OptionB, Points: 500, Keep: true}},
			map[string]int{}, 100, 500},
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

// Vários no lado pesado com escolhas misturadas: quem retira fica com
// floor(pontos × L ÷ H) (H e L de antes do ajuste); quem mantém não muda.
func TestReturnsEscolhasMisturadasEArredondamento(t *testing.T) {
	bets := []Bet{
		{UserID: "a1", Option: OptionA, Points: 300, Keep: true},
		{UserID: "a2", Option: OptionA, Points: 200},
		{UserID: "a3", Option: OptionA, Points: 33},
		{UserID: "b1", Option: OptionB, Points: 70},
		{UserID: "b2", Option: OptionB, Points: 30},
	}
	// H = 533, L = 100: a2 fica 200×100/533 = 37,5… → 37; a3 33×100/533 = 6,19… → 6.
	want := map[string]int{"a2": 163, "a3": 27}
	if got := Returns(bets); !reflect.DeepEqual(got, want) {
		t.Fatalf("Returns = %v, quer %v", got, want)
	}
	if a, b := Project(bets); a != 300+37+6 || b != 100 {
		t.Fatalf("Project = %d, %d", a, b)
	}
}

func TestReturnsLadosIguaisNaoMexe(t *testing.T) {
	bets := []Bet{{UserID: "a", Option: OptionA, Points: 150}, {UserID: "b1", Option: OptionB, Points: 100}, {UserID: "b2", Option: OptionB, Points: 50}}
	if got := Returns(bets); len(got) != 0 {
		t.Fatalf("Returns = %v", got)
	}
	if a, b := Project(bets); a != 150 || b != 150 {
		t.Fatalf("Project = %d, %d", a, b)
	}
}

// Ninguém do outro lado: quem retira recebe tudo de volta (fica com 0 e sai
// do palpite); quem mantém fica.
func TestReturnsOutroLadoVazio(t *testing.T) {
	bets := []Bet{{UserID: "a1", Option: OptionA, Points: 120}, {UserID: "a2", Option: OptionA, Points: 80, Keep: true}}
	if got := Returns(bets); !reflect.DeepEqual(got, map[string]int{"a1": 120}) {
		t.Fatalf("Returns = %v", got)
	}
	if a, b := Project(bets); a != 80 || b != 0 {
		t.Fatalf("Project = %d, %d", a, b)
	}
	if got := Returns(nil); len(got) != 0 {
		t.Fatalf("sem apostas = %v", got)
	}
}

// Quem fica com 0 pelo arredondamento também sai com tudo de volta.
func TestReturnsArredondaParaZero(t *testing.T) {
	bets := []Bet{{UserID: "a1", Option: OptionA, Points: 10}, {UserID: "a2", Option: OptionA, Points: 500}, {UserID: "b", Option: OptionB, Points: 10}}
	// H = 510, L = 10: a1 fica 10×10/510 = 0,19… → 0; a2 500×10/510 = 9,8… → 9.
	if got := Returns(bets); !reflect.DeepEqual(got, map[string]int{"a1": 10, "a2": 491}) {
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
