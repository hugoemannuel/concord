package retrospectiva

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"
	"testing/synctest"
	"time"

	"gin-quickstart/backend/internal/badge"

	"github.com/gin-gonic/gin"
)

// fakeStore: só o que o caso usa; o resto vale zero.
type fakeStore struct {
	store
	acc      account
	err      error
	accounts int
	dists    int
}

func (f *fakeStore) Account(context.Context, string) (account, error) {
	f.accounts++
	return f.acc, f.err
}
func (f *fakeStore) Messages(context.Context, string, period) (int, *DayCount, error) {
	return 20, nil, nil
}
func (f *fakeStore) TopPlace(context.Context, string, period) (*placeRow, error) { return nil, nil }
func (f *fakeStore) Slots(context.Context, string, period) ([]slot, error)       { return nil, nil }
func (f *fakeStore) Voice(context.Context, string, period) (int64, int64, error) { return 0, 0, nil }
func (f *fakeStore) People(context.Context, string, period) (int, error)         { return 0, nil }
func (f *fakeStore) Companion(context.Context, string, period) (*Companion, error) {
	return nil, nil
}
func (f *fakeStore) RecentLives(context.Context, string, period) (int, error) { return 0, nil }
func (f *fakeStore) ReactionsGiven(context.Context, string, period) (int, *Favorite, error) {
	return 0, nil, nil
}
func (f *fakeStore) ReactionsReceived(context.Context, string, period) (int, error) { return 0, nil }
func (f *fakeStore) Friends(context.Context, string, period) (int, error)           { return 0, nil }
func (f *fakeStore) Distributions(context.Context, period) (map[string]distribution, error) {
	f.dists++
	return map[string]distribution{MetricMessages: newDistribution([]int64{1, 2, 3, 4, 5, 6, 7, 8, 9, 20})}, nil
}

func newFake() *fakeStore {
	return &fakeStore{acc: account{Name: "Ana", Eligible: true, ShowInRankings: true, CreatedAt: at("2026-11-01T10:00:00-03:00")}}
}

func newTestService(f *fakeStore, now *time.Time) *Service {
	s := NewService(f, noBadges{}, nil, []string{" DEV "})
	s.now = func() time.Time { return *now }
	return s
}

func TestReportFechadaNaoConta(t *testing.T) {
	f, now := newFake(), at("2026-12-20T10:00:00-03:00")
	s := newTestService(f, &now)
	r, err := s.Report(context.Background(), "ana")
	if err != nil || r.Open || r.Story != nil || f.accounts != 0 {
		t.Errorf("fechada = %+v, %v, %d consultas", r, err, f.accounts)
	}
	if r, _ := s.Report(context.Background(), "dev"); !r.Open || !r.Preview || r.Story == nil {
		t.Errorf("time antes de abrir = %+v", r)
	}
}

func TestReportGuardaPorDezMinutos(t *testing.T) {
	f, now := newFake(), at("2026-12-29T10:00:00-03:00")
	s := newTestService(f, &now)
	ask := func(user string) {
		t.Helper()
		if _, err := s.Report(context.Background(), user); err != nil {
			t.Fatal(err)
		}
	}
	ask("ana")
	ask("ana")
	ask("bia")
	if f.accounts != 2 || f.dists != 1 {
		t.Errorf("contas = %d, posições = %d; quer 2 e 1", f.accounts, f.dists)
	}
	now = now.Add(cacheTTL)
	ask("ana")
	if f.accounts != 3 || f.dists != 2 {
		t.Errorf("depois do prazo: contas = %d, posições = %d; quer 3 e 2", f.accounts, f.dists)
	}
}

func TestQuemSeOcultouDosRanksNaoRecebePosicao(t *testing.T) {
	now := at("2026-12-29T10:00:00-03:00")
	f := newFake()
	r, _ := newTestService(f, &now).Report(context.Background(), "ana")
	if want := []Rank{{MetricMessages, 10}}; !reflect.DeepEqual(r.Ranks, want) {
		t.Errorf("posições = %+v, quer %+v", r.Ranks, want)
	}
	f.acc.ShowInRankings = false
	if r, _ := newTestService(f, &now).Report(context.Background(), "ana"); len(r.Ranks) != 0 {
		t.Errorf("oculta = %+v, quer nenhuma", r.Ranks)
	}
}

func TestBadgesDoAnoEOMaisRaro(t *testing.T) {
	when := func(s string) *time.Time { v := at(s); return &v }
	list := []badge.Badge{
		{Category: "voz", Tiers: []badge.TierInfo{
			{Tier: 1, Name: "Ouvinte", Rarity: badge.RarityCommon, UnlockedAt: when("2026-11-01T10:00:00-03:00")},
			{Tier: 2, Name: "Presença", Rarity: badge.RarityEpic, UnlockedAt: when("2026-12-01T10:00:00-03:00")},
			{Tier: 3, Name: "Próximo", Rarity: badge.RarityMythic},
		}},
		{Category: "coruja", Tiers: []badge.TierInfo{
			{Tier: 1, Name: "Coruja", Rarity: badge.RarityEpic, UnlockedAt: when("2026-12-05T10:00:00-03:00")},
			{Tier: 2, Name: "De janeiro", Rarity: badge.RarityLegendary, UnlockedAt: when("2027-01-02T10:00:00-03:00")},
		}},
	}
	got := badgesOf(list, periodAt(at("2027-01-05T10:00:00-03:00")))
	want := &Badges{Count: 3, Rarest: Rarest{Category: "coruja", Tier: 1, Name: "Coruja", Rarity: badge.RarityEpic}}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("badges = %+v, quer %+v", got, want)
	}
	if got := badgesOf(nil, periodAt(at("2026-12-30T10:00:00-03:00"))); got != nil {
		t.Errorf("sem badge = %+v, quer nil", got)
	}
}

func TestHoraPreferida(t *testing.T) {
	var slots []slot
	for _, d := range []string{"2026-12-01", "2026-12-02", "2026-12-03"} {
		slots = append(slots, slot{d, 9}, slot{d, 22}, slot{d, 23})
	}
	h := hoursOf(append(slots, slot{"2026-12-04", 22}))
	if h == nil || h.Favorite != 22 || h.Counts[22] != 4 || h.Counts[9] != 3 {
		t.Errorf("horário = %+v, quer 22h com 4 dias", h)
	}
}

func TestFreezerEsperaAViradaETentaDeNovo(t *testing.T) {
	fails := errors.New("banco fora")
	for _, tc := range []struct {
		name  string
		now   string
		err   error
		want  time.Duration
		saved int
	}{
		{"longe da virada", "2026-12-23T10:00:00-03:00", nil, freezeCheck, 0},
		{"a 10 min da virada", "2026-12-31T23:50:00-03:00", nil, 10 * time.Minute, 0},
		{"virou", "2027-01-01T00:00:00-03:00", nil, 0, 1},
		{"virou e o banco falhou", "2027-01-01T00:00:00-03:00", fails, freezeRetry, 1},
		{"a exibição já acabou", "2027-02-01T00:00:00-03:00", nil, 0, 0},
	} {
		t.Run(tc.name, func(t *testing.T) {
			st := &fakeFreeze{err: tc.err}
			f := NewFreezer(st)
			f.now = func() time.Time { return at(tc.now) }
			if got := f.step(context.Background()); got != tc.want || st.n != tc.saved {
				t.Errorf("espera %v e guardou %d; quer %v e %d", got, st.n, tc.want, tc.saved)
			}
		})
	}
}

type fakeFreeze struct {
	err error
	n   int
}

func (f *fakeFreeze) Freeze(context.Context) error { f.n++; return f.err }

func TestRotas(t *testing.T) {
	gin.SetMode(gin.TestMode)
	now := at("2026-12-29T10:00:00-03:00")
	get := func(f *fakeStore, path string, guest bool) (int, string) {
		e := gin.New()
		Routes(e.Group("/api"), NewHandler(newTestService(f, &now)), func(c *gin.Context) {
			c.Set("userID", "ana")
			c.Set("guest", guest)
		})
		w := httptest.NewRecorder()
		e.ServeHTTP(w, httptest.NewRequest(http.MethodGet, path, nil))
		return w.Code, w.Body.String()
	}
	bot, broken := newFake(), newFake()
	bot.acc.Eligible = false
	broken.err = errors.New("detalhe do banco")
	for _, tc := range []struct {
		name  string
		f     *fakeStore
		path  string
		guest bool
		code  int
		body  string
	}{
		{"janela", newFake(), "/api/retrospectiva/janela", false, 200, `{"open":true,"year":2026,"preview":false}`},
		{"números", newFake(), "/api/retrospectiva", false, 200, `"title":{"key":"casa"`},
		{"visitante", newFake(), "/api/retrospectiva", true, 403, `"not_eligible"`},
		{"visitante na janela", newFake(), "/api/retrospectiva/janela", true, 403, `"not_eligible"`},
		{"bot", bot, "/api/retrospectiva", false, 403, `"not_eligible"`},
		{"banco fora não vaza o detalhe", broken, "/api/retrospectiva", false, 500, `{"error":"não foi possível montar a retrospectiva"}`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			code, body := get(tc.f, tc.path, tc.guest)
			if code != tc.code || !strings.Contains(body, tc.body) {
				t.Errorf("%d %s; quer %d com %s", code, body, tc.code, tc.body)
			}
		})
	}
}

// Run dorme até a virada, guarda uma vez e termina; o desligamento o acorda.
func TestFreezerRodaAteAVirada(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		st := &fakeFreeze{}
		f := NewFreezer(st)
		offset := yearEnd.Add(-90 * time.Minute).Sub(time.Now())
		f.now = func() time.Time { return time.Now().Add(offset) }
		start := time.Now()
		f.Run(t.Context())
		if st.n != 1 || time.Since(start) != 90*time.Minute {
			t.Errorf("guardou %d vez(es) depois de %v; quer 1 depois de 1h30", st.n, time.Since(start))
		}

		ctx, cancel := context.WithCancel(t.Context())
		cancel()
		offset = yearEnd.Add(-time.Hour).Sub(time.Now())
		f.Run(ctx)
		if st.n != 1 {
			t.Errorf("desligou antes da virada e guardou mesmo assim")
		}
	})
}
