package badge

import (
	"context"
	"reflect"
	"sort"
	"testing"
)

// ReplaceCoracao do fakeStore: grava a posição em stats, como badge_coracao.
func (f *fakeStore) ReplaceCoracao(_ context.Context, _ string, ranked []string) ([]string, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	var before []string
	for id, s := range f.stats {
		if s.CoracaoRank > 0 {
			before = append(before, id)
			s.CoracaoRank = 0
			f.stats[id] = s
		}
	}
	for i, id := range ranked {
		s := f.stats[id]
		s.CoracaoRank = int64(i + 1)
		f.stats[id] = s
	}
	return before, nil
}

func TestCoracaoNoCatalogo(t *testing.T) {
	c := category(t, "coracao")
	if c.Name != "Coração da Salinha" || c.Unit != UnitSupportRank || !c.Exclusive ||
		c.Description != "Esteve entre os 10 que mais apoiaram a Salinha. Sem gente assim, ela não existiria." {
		t.Fatalf("category = %+v", c)
	}
	assertTiers(t, "coracao", []Tier{{"Coração da Salinha", 1, RarityMythic}})
	if Catalog[2].Key != "coracao" {
		t.Fatalf("terceiro do catálogo = %q, want coracao (logo depois do batismo)", Catalog[2].Key)
	}
}

func TestCoracaoValorEhPosicao(t *testing.T) {
	badges, _ := Evaluate(Stats{CreatedAt: FounderCutoff}, nil, now)
	if hasCategory(badges, "coracao") {
		t.Fatal("quem não está no top 10 ganhou o badge")
	}
	badges, fresh := Evaluate(Stats{CreatedAt: FounderCutoff, CoracaoRank: 3}, nil, now)
	if b := find(t, badges, "coracao"); b.Tier != 1 || b.Rarity != RarityMythic || b.Value != 3 {
		t.Fatalf("coracao = %+v", b)
	}
	if !hasUnlock(fresh, "coracao") {
		t.Fatal("sem aviso de badge nova")
	}
}

func TestCoracaoPosicaoPublica(t *testing.T) {
	if got := publicValue(Badge{Unit: UnitSupportRank, Value: 3}); got != 3 {
		t.Fatalf("publicValue = %d, want 3", got)
	}
}

func TestCoracaoNaoContaNosOcultos(t *testing.T) {
	if !closedFor("coracao", Stats{CreatedAt: FounderCutoff}) {
		t.Fatal("a Coração da Salinha contou como ainda possível para todos")
	}
}

func TestSetCoracaoTrocaGanhaPerde(t *testing.T) {
	s, st, pub, _, _ := newTestService()
	for _, id := range []string{"a", "b", "c"} {
		st.stats[id] = Stats{CreatedAt: FounderCutoff}
	}
	ctx := context.Background()
	if _, _, err := s.SetCoracao(ctx, "coracao-2026", []string{"a", "b"}); err != nil {
		t.Fatal(err)
	}
	gained, lost, err := s.SetCoracao(ctx, "coracao-2026", []string{"a", "c"})
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(gained, []string{"c"}) || !reflect.DeepEqual(lost, []string{"b"}) {
		t.Fatalf("gained = %v, lost = %v", gained, lost)
	}
	if st.stats["b"].CoracaoRank != 0 || st.stats["c"].CoracaoRank != 2 {
		t.Fatalf("stats = %+v", st.stats)
	}
	var avisados []string
	for _, e := range pub.events {
		avisados = append(avisados, e.UserID)
	}
	sort.Strings(avisados)
	if !reflect.DeepEqual(avisados, []string{"a", "b", "c"}) {
		t.Fatalf("avisos = %v, want um para a, b e c (tiers novos)", avisados)
	}
}

func TestSetCoracaoCortaEm10(t *testing.T) {
	s, st, _, _, _ := newTestService()
	ids := make([]string, 12)
	for i := range ids {
		ids[i] = string(rune('a' + i))
		st.stats[ids[i]] = Stats{CreatedAt: FounderCutoff}
	}
	if _, _, err := s.SetCoracao(context.Background(), "coracao-2026", ids); err != nil {
		t.Fatal(err)
	}
	if st.stats["k"].CoracaoRank != 0 || st.stats["j"].CoracaoRank != 10 {
		t.Fatalf("11º = %d, 10º = %d", st.stats["k"].CoracaoRank, st.stats["j"].CoracaoRank)
	}
}

// Num Postgres de verdade: grava o top 10, troca a lista devolvendo quem
// estava, o Stats lê a posição e conta excluída deixa a vaga vazia.
func TestCoracaoDB(t *testing.T) {
	d := newTestDB(t)
	ana, _ := d.user()
	bia, _ := d.user()
	repo := BadgeRepository(d.db)
	camp := "teste-" + ana
	if _, err := repo.ReplaceCoracao(d.ctx, camp, []string{ana, bia}); err != nil {
		t.Fatal(err)
	}
	if s, err := repo.Stats(d.ctx, bia); err != nil || s.CoracaoRank != 2 {
		t.Fatalf("bia: rank = %d, %v", s.CoracaoRank, err)
	}
	before, err := repo.ReplaceCoracao(d.ctx, camp, []string{bia})
	sort.Strings(before)
	want := []string{ana, bia}
	sort.Strings(want)
	if err != nil || !reflect.DeepEqual(before, want) {
		t.Fatalf("before = %v, %v", before, err)
	}
	if s, _ := repo.Stats(d.ctx, ana); s.CoracaoRank != 0 {
		t.Fatalf("ana ainda tem rank %d", s.CoracaoRank)
	}
	d.exec(`DELETE FROM users WHERE id = $1`, bia)
	var n int
	if err := d.db.QueryRow(d.ctx, `SELECT COUNT(*) FROM badge_coracao WHERE campanha = $1`, camp).Scan(&n); err != nil || n != 0 {
		t.Fatalf("linhas depois de excluir a conta = %d, %v", n, err)
	}
}
