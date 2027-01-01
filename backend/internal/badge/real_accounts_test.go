package badge

import (
	"context"
	"errors"
	"reflect"
	"sort"
	"strconv"
	"sync"
	"testing"
	"time"

	"gin-quickstart/backend/internal/call"
)

type fakeRealAccounts struct {
	real    map[string]bool
	err     error
	queries [][]string
}

func (f *fakeRealAccounts) RealAccounts(_ context.Context, ids []string) (map[string]bool, error) {
	sorted := append([]string(nil), ids...)
	sort.Strings(sorted)
	f.queries = append(f.queries, sorted)
	if f.err != nil {
		return nil, f.err
	}
	out := map[string]bool{}
	for _, id := range ids {
		if f.real[id] {
			out[id] = true
		}
	}
	return out, nil
}

func twoListeners(ids ...string) call.CallSnapshot {
	return call.CallSnapshot{CallID: "c1", Participants: ids, Listeners: ids}
}

func TestRealAccountsCachesAndAsksOnlyForPeakCandidates(t *testing.T) {
	src := &fakeRealAccounts{real: map[string]bool{"ana": true}}
	s := (&Service{}).WithRealAccounts(src)
	ctx := context.Background()
	alone := call.CallSnapshot{CallID: "c2", Participants: []string{"zé"}, Listeners: []string{"zé"}}

	got := s.realAccountsIn(ctx, []call.CallSnapshot{twoListeners("ana", "bia"), alone}, t0)
	if !reflect.DeepEqual(got, map[string]bool{"ana": true, "bia": false}) {
		t.Fatalf("contas reais = %v", got)
	}
	// Dentro dos 10 min: sem consulta nova.
	s.realAccountsIn(ctx, []call.CallSnapshot{twoListeners("ana", "bia")}, t0.Add(realAccountTTL-time.Second))
	// Venceu: consulta de novo; quem chegou agora vai junto.
	s.realAccountsIn(ctx, []call.CallSnapshot{twoListeners("ana", "bia", "caio")}, t0.Add(realAccountTTL))

	want := [][]string{{"ana", "bia"}, {"ana", "bia", "caio"}}
	if !reflect.DeepEqual(src.queries, want) {
		t.Fatalf("consultas = %v, want %v", src.queries, want)
	}
}

func TestRealAccountsForgetsWhoLeftAndSurvivesErrors(t *testing.T) {
	src := &fakeRealAccounts{real: map[string]bool{"ana": true, "bia": true}}
	s := (&Service{}).WithRealAccounts(src)
	ctx := context.Background()

	s.realAccountsIn(ctx, []call.CallSnapshot{twoListeners("ana", "bia")}, t0)
	src.err = errors.New("banco fora")
	got := s.realAccountsIn(ctx, []call.CallSnapshot{twoListeners("ana", "caio")}, t0.Add(time.Second))
	// ana já conferida segue valendo; caio nunca foi conferido: não conta.
	if !reflect.DeepEqual(got, map[string]bool{"ana": true, "caio": false}) {
		t.Fatalf("com o banco fora = %v", got)
	}
	// bia saiu da call: some do cache quando a conferência dela vence.
	s.realAccountsIn(ctx, []call.CallSnapshot{twoListeners("ana", "caio")}, t0.Add(realAccountTTL))
	if _, kept := s.real.checked["bia"]; kept {
		t.Fatal("bia saiu da call há 10 min e continua no cache")
	}
}

// O chat pergunta por uma pessoa de cada vez: perguntar por bia não pode
// esquecer a ana (cada mensagem virava uma consulta).
func TestRealAccountCacheGuardaQuemNaoFoiPerguntadoAgora(t *testing.T) {
	src := &fakeRealAccounts{real: map[string]bool{"ana": true, "bia": true}}
	cache := NewRealAccountCache(src)
	for i, id := range []string{"ana", "bia", "ana", "bia"} {
		if got := cache.Lookup(context.Background(), []string{id}, t0.Add(time.Duration(i)*time.Second)); !got[id] {
			t.Fatalf("%s não valeu", id)
		}
	}
	if len(src.queries) != 2 {
		t.Fatalf("consultas = %v, quer uma por pessoa", src.queries)
	}
}

type constantReal struct{}

func (constantReal) RealAccounts(_ context.Context, ids []string) (map[string]bool, error) {
	return idSet(ids), nil
}

// Uma goroutine por mensagem usa o mesmo cache: sem o mutex, o runtime derruba
// o processo com "concurrent map writes" (aconteceu em produção em 30/12/2026).
func TestRealAccountCacheAceitaMensagensAoMesmoTempo(t *testing.T) {
	cache := NewRealAccountCache(constantReal{})
	var wg sync.WaitGroup
	for g := range 16 {
		wg.Go(func() {
			for i := range 2000 {
				id := strconv.Itoa(g*10_000 + i%40)
				if !cache.Lookup(context.Background(), []string{id}, t0)[id] {
					t.Errorf("%s não valeu", id)
					return
				}
			}
		})
	}
	wg.Wait()
}

func TestRealAccountsOffWithoutSource(t *testing.T) {
	s := &Service{}
	if got := s.realAccountsIn(context.Background(), []call.CallSnapshot{twoListeners("ana", "bia")}, t0); got != nil {
		t.Fatalf("sem fonte = %v, want nil (todos contam)", got)
	}
}

func TestRepositoryRealAccounts(t *testing.T) {
	d := newTestDB(t)
	real, _ := d.user()
	recente, _ := d.user()
	unverified, _ := d.user()
	bot, _ := d.user()
	d.exec(`UPDATE users SET email_verified_at = now(), created_at = now() - interval '30 days' WHERE id = $1`, real)
	d.exec(`UPDATE users SET email_verified_at = now(), created_at = now() - interval '1 minute' WHERE id = $1`, recente)
	d.exec(`UPDATE users SET email_verified_at = NULL, created_at = now() - interval '30 days' WHERE id = $1`, unverified)

	d.exec(`UPDATE users SET email_verified_at = now(), created_at = now() - interval '30 days', is_bot = true WHERE id = $1`, bot)

	got, err := BadgeRepository(d.db).RealAccounts(d.ctx, []string{real, recente, unverified, bot})
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(got, map[string]bool{real: true, recente: true}) { // sem e-mail e bot ficam de fora
		t.Fatalf("contas reais = %v, want as com e-mail confirmado (inclusive a recém-criada)", got)
	}
}
