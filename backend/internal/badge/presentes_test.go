package badge

import (
	"context"
	"errors"
	"testing"
)

func TestPresentesTiers(t *testing.T) {
	c := category(t, "presentes")
	if c.Name != "Presentes de Natal" || c.Unit != UnitGifts || c.Exclusive {
		t.Fatalf("category = %+v", c)
	}
	want := "Pegue os presentes que caem com o tema de Natal ligado. O raro vale 3 e o dourado, que só o Papai Noel dourado traz, vale 10. Quem chega ao último nível ganha +1x de XP nas salas de voz no dia de Natal, somado ao evento do feriado."
	if c.Description != want {
		t.Fatalf("descrição = %q", c.Description)
	}
	assertTiers(t, "presentes", []Tier{
		{"Abre-Embrulho", 10, RarityCommon},
		{"Ajudante do Noel", 50, RarityCommon},
		{"Duende de Elite", 150, RarityRare},
		{"Rena-Chefe", 400, RarityEpic},
		{"Lenda do Natal", 1000, RarityLegendary},
	})
}

func TestEvaluatePresentesUsesGiftsCaught(t *testing.T) {
	badges, _ := Evaluate(Stats{CreatedAt: FounderCutoff, GiftsCaught: 160}, nil, now)
	if b := find(t, badges, "presentes"); b.Value != 160 || b.Tier != 3 || b.TierName != "Duende de Elite" {
		t.Fatalf("presentes = %+v", b)
	}
}

func TestCategoryByKey(t *testing.T) {
	if c, ok := CategoryByKey("presentes"); !ok || c.Key != "presentes" {
		t.Fatalf("CategoryByKey = %+v, %v", c, ok)
	}
	if _, ok := CategoryByKey("nao-existe"); ok {
		t.Fatal("CategoryByKey achou uma categoria que não existe")
	}
}

// CountTotal devolve o total depois de somar e, ao cruzar um nível, avisa o
// desbloqueio pelo mesmo caminho do Count.
func TestCountTotalReturnsTotalAndUnlocks(t *testing.T) {
	s, st, pub, _, _ := newTestService()
	st.stats["ana"] = Stats{CreatedAt: FounderCutoff, GiftsCaught: 10}
	st.counts["ana"] = map[string]int64{"presentes": 7}

	total, err := s.CountTotal(context.Background(), "ana", "presentes", 3)
	if err != nil || total != 10 {
		t.Fatalf("CountTotal = %d, %v", total, err)
	}
	if len(pub.events) != 1 || pub.events[0].Unlocks[0].Category != "presentes" {
		t.Fatalf("events = %+v", pub.events)
	}
}

func TestCountTotalRefusesWithoutCounter(t *testing.T) {
	s, st, _, _, _ := newTestService()
	for _, tc := range []struct {
		category string
		n        int64
	}{{"mensagens", 1}, {"presentes", 0}, {"nao-existe", 1}} {
		if _, err := s.CountTotal(context.Background(), "ana", tc.category, tc.n); !errors.Is(err, ErrNotCounted) {
			t.Errorf("CountTotal(%s, %d) err = %v", tc.category, tc.n, err)
		}
	}
	if len(st.counts) != 0 {
		t.Fatalf("counts = %v", st.counts)
	}
}

func TestCountTotalReturnsStoreError(t *testing.T) {
	s, st, _, _, _ := newTestService()
	st.failCount = true
	if _, err := s.CountTotal(context.Background(), "ana", "presentes", 1); err == nil {
		t.Fatal("CountTotal engoliu o erro do banco")
	}
	s.Count(context.Background(), "ana", "presentes", 1) // só registra
}

func TestPresentesDB(t *testing.T) {
	d := newTestDB(t)
	ana, _ := d.user()
	bia, _ := d.user()
	caio, _ := d.user()
	repo := BadgeRepository(d.db)

	if got, err := repo.CountOf(d.ctx, ana, "presentes"); err != nil || got != 0 {
		t.Fatalf("CountOf sem linha = %d, %v", got, err)
	}
	if total, err := repo.AddCount(d.ctx, ana, "presentes", 3); err != nil || total != 3 {
		t.Fatalf("AddCount = %d, %v", total, err)
	}
	if got, err := repo.CountOf(d.ctx, ana, "presentes"); err != nil || got != 3 {
		t.Fatalf("CountOf = %d, %v", got, err)
	}
	if s, err := repo.Stats(d.ctx, ana); err != nil || s.GiftsCaught != 3 {
		t.Fatalf("gifts = %d, %v", s.GiftsCaught, err)
	}
	if _, err := repo.CountOf(d.ctx, ana, "mensagens"); err == nil {
		t.Fatal("CountOf aceitou uma categoria sem contador")
	}

	if _, err := repo.AddCount(d.ctx, bia, "presentes", 1000); err != nil {
		t.Fatal(err)
	}
	got, err := repo.CountsAtLeast(d.ctx, "presentes", []string{ana, bia, caio}, 1000)
	if err != nil || len(got) != 1 || !got[bia] {
		t.Fatalf("CountsAtLeast = %v, %v", got, err)
	}
	if _, err := repo.CountsAtLeast(d.ctx, "mensagens", []string{ana}, 1); err == nil {
		t.Fatal("CountsAtLeast aceitou uma categoria sem contador")
	}
}

func TestCounterColumn(t *testing.T) {
	if col, err := counterColumn("presentes"); err != nil || col != "gifts_caught" {
		t.Fatalf("counterColumn = %q, %v", col, err)
	}
	if _, err := counterColumn("mensagens"); err == nil {
		t.Fatal("counterColumn aceitou uma categoria sem contador")
	}
}
