package badge

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/google/uuid"
)

// GrantBatismo do fakeStore: marca a pessoa em stats, como a linha em
// badge_batismo; quem não existe dá ErrUserNotFound.
func (f *fakeStore) GrantBatismo(_ context.Context, userID string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	s, ok := f.stats[userID]
	if !ok {
		return ErrUserNotFound
	}
	s.Batismo = true
	f.stats[userID] = s
	return nil
}

func TestBatismoEhExclusivoELendario(t *testing.T) {
	c := category(t, "batismo")
	if c.Name != "Padrinho do Nome" || c.Unit != UnitNameVote || !c.Exclusive || c.Description == "" {
		t.Fatalf("category = %+v", c)
	}
	assertTiers(t, "batismo", []Tier{{"Padrinho do Nome", 1, RarityLegendary}})
}

func TestBatismoVemLogoDepoisDoTop10(t *testing.T) {
	if Catalog[1].Key != "batismo" {
		t.Fatalf("segundo do catálogo = %q, want batismo", Catalog[1].Key)
	}
}

func TestEvaluateBatismoSoParaQuemTem(t *testing.T) {
	badges, _ := Evaluate(Stats{CreatedAt: FounderCutoff}, nil, now)
	if hasCategory(badges, "batismo") {
		t.Fatal("quem não sugeriu o nome vencedor ganhou o badge")
	}
	badges, fresh := Evaluate(Stats{CreatedAt: FounderCutoff, Batismo: true}, nil, now)
	if b := find(t, badges, "batismo"); b.Tier != 1 || b.Rarity != RarityLegendary || b.Value != 1 {
		t.Fatalf("batismo = %+v", b)
	}
	if !hasUnlock(fresh, "batismo") {
		t.Fatalf("fresh = %+v, want o tier 1 do batismo", fresh)
	}
}

func TestBatismoNaoContaNosOcultos(t *testing.T) {
	if !closedFor("batismo", Stats{CreatedAt: FounderCutoff}) {
		t.Fatal("o badge do nome vencedor contou como ainda possível para todos")
	}
}

func TestGrantBatismoAvisaNaHora(t *testing.T) {
	s, st, pub, _, _ := newTestService()
	st.stats["ana"] = Stats{CreatedAt: FounderCutoff}
	if err := s.GrantBatismo(context.Background(), "ana"); err != nil {
		t.Fatal(err)
	}
	if len(pub.events) != 1 || len(pub.events[0].Unlocks) != 1 || pub.events[0].Unlocks[0].Category != "batismo" || pub.events[0].Unlocks[0].Rarity != RarityLegendary {
		t.Fatalf("eventos = %+v, want o aviso do batismo", pub.events)
	}
	// Rodar de novo não duplica o aviso nem falha.
	if err := s.GrantBatismo(context.Background(), "ana"); err != nil || len(pub.events) != 1 {
		t.Fatalf("de novo: err = %v, eventos = %+v", err, pub.events)
	}
}

func TestGrantBatismoDeQuemNaoExisteDevolveErro(t *testing.T) {
	s, _, pub, _, _ := newTestService()
	if err := s.GrantBatismo(context.Background(), "sumiu"); !errors.Is(err, ErrUserNotFound) {
		t.Fatalf("err = %v, want ErrUserNotFound", err)
	}
	if len(pub.events) != 0 {
		t.Fatalf("avisou sem conceder: %+v", pub.events)
	}
}

// Num Postgres de verdade: conceder aparece no Stats, de novo não falha nem
// troca a data, e conta que não existe dá ErrUserNotFound.
func TestBatismoDB(t *testing.T) {
	d := newTestDB(t)
	ana, _ := d.user()
	repo := BadgeRepository(d.db)
	if s, err := repo.Stats(d.ctx, ana); err != nil || s.Batismo {
		t.Fatalf("antes: batismo = %v, %v", s.Batismo, err)
	}
	if err := repo.GrantBatismo(d.ctx, ana); err != nil {
		t.Fatal(err)
	}
	d.exec(`UPDATE badge_batismo SET granted_at = '2026-12-16T00:00:00Z' WHERE user_id = $1`, ana)
	if err := repo.GrantBatismo(d.ctx, ana); err != nil {
		t.Fatalf("de novo: %v", err)
	}
	var granted time.Time
	if err := d.db.QueryRow(d.ctx, `SELECT granted_at FROM badge_batismo WHERE user_id = $1`, ana).Scan(&granted); err != nil || granted.Year() != 2026 || granted.Month() != 12 {
		t.Fatalf("granted_at = %v, %v (want a data de antes)", granted, err)
	}
	if s, err := repo.Stats(d.ctx, ana); err != nil || !s.Batismo {
		t.Fatalf("depois: batismo = %v, %v", s.Batismo, err)
	}
	if err := repo.GrantBatismo(d.ctx, uuid.NewString()); !errors.Is(err, ErrUserNotFound) {
		t.Fatalf("conta inexistente: err = %v", err)
	}
}

func hasUnlock(unlocks []Unlock, key string) bool {
	for _, u := range unlocks {
		if u.Category == key {
			return true
		}
	}
	return false
}
