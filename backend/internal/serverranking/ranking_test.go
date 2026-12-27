package serverranking

import (
	"context"
	"errors"
	"testing"
	"time"

	"gin-quickstart/backend/internal/serverlevel"
	"gin-quickstart/backend/internal/serverprofile"
)

type fakeStore struct {
	top      []Entry
	mine     []Mine
	members  map[string]bool
	banners  map[string]serverprofile.ServerBanner
	topCalls int
	err      error
}

func (f *fakeStore) TopServers(_ context.Context, limit int) ([]Entry, error) {
	f.topCalls++
	if f.err != nil {
		return nil, f.err
	}
	return f.top[:min(limit, len(f.top))], nil
}

func (f *fakeStore) MineOf(_ context.Context, _ string) ([]Mine, error) { return f.mine, nil }

func (f *fakeStore) MembersAmong(_ context.Context, _ string, ids []string) (map[string]bool, error) {
	out := map[string]bool{}
	for _, id := range ids {
		if f.members[id] {
			out[id] = true
		}
	}
	return out, nil
}

func (f *fakeStore) Banners(_ context.Context, _ []string) (map[string]serverprofile.ServerBanner, error) {
	return f.banners, nil
}

var t0 = time.Date(2026, 12, 10, 12, 0, 0, 0, time.UTC)

func newTestService(store *fakeStore) (*Service, *time.Time) {
	now := t0
	s := NewService(store, store)
	s.now = func() time.Time { return now }
	return s, &now
}

func servers(n int) []Entry {
	out := make([]Entry, n)
	for i := range out {
		out[i] = Entry{ServerID: string(rune('a' + i)), Name: "s", XP: int64(1000 - i), show: true}
	}
	return out
}

func TestRankingNumeraPosicoesENivel(t *testing.T) {
	s, _ := newTestService(&fakeStore{top: []Entry{{ServerID: "a", XP: 9000, show: true}, {ServerID: "b", XP: 10, show: true}}})
	got, err := s.Get(context.Background(), "x", 100)
	if err != nil {
		t.Fatal(err)
	}
	if got.Entries[0].Position != 1 || got.Entries[1].Position != 2 {
		t.Fatalf("posições = %+v", got.Entries)
	}
	want, _, _ := serverlevel.FromXP(9000)
	if got.Entries[0].Level != want {
		t.Errorf("nível = %d, quer %d", got.Entries[0].Level, want)
	}
}

// Trocar o banner (ou deixar o perfil privado) vale na hora, mesmo com o top em cache.
func TestRankingTrazOBannerDeAgora(t *testing.T) {
	store := &fakeStore{top: servers(2), banners: map[string]serverprofile.ServerBanner{"a": {Art: serverprofile.Art{Preset: "rosa"}}}}
	s, _ := newTestService(store)
	banners := func() (first, second *serverprofile.Art) {
		got, err := s.Get(context.Background(), "x", 100)
		if err != nil {
			t.Fatal(err)
		}
		return got.Entries[0].Banner, got.Entries[1].Banner
	}
	if a, b := banners(); a == nil || a.Preset != "rosa" || b != nil {
		t.Fatalf("primeira leitura: %+v e %+v", a, b)
	}
	store.banners = map[string]serverprofile.ServerBanner{"a": {Art: serverprofile.Art{Preset: "rosa"}, Private: true}}
	if a, _ := banners(); a != nil || store.topCalls != 1 {
		t.Errorf("perfil privado ainda mostra %+v (consultas do top: %d)", a, store.topCalls)
	}
}

func TestRankingCacheDe60s(t *testing.T) {
	store := &fakeStore{top: servers(3)}
	s, now := newTestService(store)
	ctx := context.Background()
	s.Get(ctx, "x", 100)
	s.Get(ctx, "x", 100)
	if store.topCalls != 1 {
		t.Fatalf("consultas dentro do TTL = %d, quer 1", store.topCalls)
	}
	*now = now.Add(61 * time.Second)
	s.Get(ctx, "x", 100)
	if store.topCalls != 2 {
		t.Errorf("consultas depois do TTL = %d, quer 2", store.topCalls)
	}
}

func TestRankingErroNaoVaiProCache(t *testing.T) {
	store := &fakeStore{top: servers(2), err: errors.New("caiu")}
	s, _ := newTestService(store)
	if _, err := s.Get(context.Background(), "x", 100); err == nil {
		t.Fatal("quer erro")
	}
	store.err = nil
	got, err := s.Get(context.Background(), "x", 100)
	if err != nil || len(got.Entries) != 2 {
		t.Fatalf("depois do erro: %+v, %v", got, err)
	}
}

func TestRankingLimite(t *testing.T) {
	s, _ := newTestService(&fakeStore{top: servers(5)})
	got, _ := s.Get(context.Background(), "x", 3)
	if len(got.Entries) != 3 {
		t.Errorf("limit 3: %d linhas", len(got.Entries))
	}
	got, _ = s.Get(context.Background(), "x", 0)
	if len(got.Entries) != 5 {
		t.Errorf("limit 0 (padrão): %d linhas", len(got.Entries))
	}
}

func TestMineGanhaNivel(t *testing.T) {
	s, _ := newTestService(&fakeStore{mine: []Mine{{ServerID: "a", Position: 7, XP: 9000}}})
	got, _ := s.Get(context.Background(), "x", 100)
	want, _, _ := serverlevel.FromXP(9000)
	if len(got.Mine) != 1 || got.Mine[0].Level != want {
		t.Fatalf("mine = %+v", got.Mine)
	}
}

func TestMineVazioViraListaVazia(t *testing.T) {
	s, _ := newTestService(&fakeStore{})
	got, _ := s.Get(context.Background(), "x", 100)
	if got.Mine == nil || got.Entries == nil {
		t.Fatalf("listas nulas: %+v", got)
	}
}

// Review Focus 5: servidor apagado entre o cache e a página não quebra.
func TestRankingServidorQueSumiuNaoQuebra(t *testing.T) {
	store := &fakeStore{top: []Entry{{ServerID: "sumiu", Name: "X", XP: 5}}, members: map[string]bool{}}
	s, _ := newTestService(store)
	got, err := s.Get(context.Background(), "x", 100)
	if err != nil || len(got.Entries) != 1 || !got.Entries[0].Hidden {
		t.Fatalf("got = %+v, %v (oculto e não membro)", got, err)
	}
}

func TestRankingNaoMexeNoCache(t *testing.T) {
	store := &fakeStore{top: []Entry{{ServerID: "a", Name: "Secreto", XP: 5}}}
	s, _ := newTestService(store)
	s.Get(context.Background(), "x", 100)
	if s.cached[0].Name != "Secreto" || s.cached[0].ServerID != "a" {
		t.Fatalf("cache censurado: %+v", s.cached[0])
	}
}

// Listed: só o servidor do top que mostra o nome recebe pedidos de entrada.
func TestListedSoServidorVisivelDoTop(t *testing.T) {
	store := &fakeStore{top: []Entry{{ServerID: "a", XP: 10, show: true}, {ServerID: "b", XP: 5, show: false}}}
	s := NewService(store, store)
	for id, want := range map[string]bool{"a": true, "b": false, "fora": false} {
		got, err := s.Listed(context.Background(), id)
		if err != nil || got != want {
			t.Errorf("Listed(%s) = %v, %v; quer %v", id, got, err, want)
		}
	}
}

func TestListedPropagaErro(t *testing.T) {
	s := NewService(&fakeStore{err: errors.New("caiu")}, &fakeStore{})
	if _, err := s.Listed(context.Background(), "a"); err == nil {
		t.Fatal("quer o erro do store")
	}
}
