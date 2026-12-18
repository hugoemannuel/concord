package palpite

import (
	"context"
	"errors"
	"reflect"
	"testing"
	"time"
)

// newTFTEnv: o serviço com um Resolver para o LoL e outro para o TFT.
func newTFTEnv(t *testing.T) (*env, *fakeResolver, *fakeResolver) {
	e := newEnv(t)
	lol, tft := newFakeResolver(), newFakeResolver()
	e.svc = NewService(e.st, e.calls, e.pub, Options{Now: e.clock, Resolvers: map[Mode]Resolver{ModeLoL: lol, ModeTFT: tft}})
	e.real("mugis", "ana", "bia")
	e.live("mugis", "ana", "bia")
	return e, lol, tft
}

func openTFT(e *env, window int) (Palpite, error) {
	return e.svc.Open(context.Background(), "call-1", "ana", OpenInput{SharerID: "mugis", Question: "Mugis fica no top 4?", OptionA: "Top 4", OptionB: "Fora", Mode: ModeTFT, WindowSeconds: window})
}

// O modo tft é aceito, mas sem o Resolver dele (RIOT_TFT_API_KEY vazia)
// fica indisponível, como o lol sem a chave da Riot.
func TestOpenTFTSemResolverIndisponivel(t *testing.T) {
	e, _ := newAutoEnv(t)
	if _, err := openTFT(e, 180); !errors.Is(err, ErrAutoUnavailable) {
		t.Fatalf("tft sem resolver: %v", err)
	}
}

// Cada modo usa o próprio Resolver: o TFT procura a partida e grava a conta
// que o Resolver do TFT devolve (o PUUID da chave do TFT).
func TestOpenTFTUsaOResolverDoTFT(t *testing.T) {
	e, lol, tft := newTFTEnv(t)
	started := e.now.Add(-time.Minute)
	lol.set(func(r *fakeResolver) { r.labels["mugis"] = "Mugis#BR1" })
	tft.set(func(r *fakeResolver) {
		r.labels["mugis"] = "Mugis#BR1"
		r.puuids["mugis"] = "tft-p1"
		r.match["tft-p1"] = LiveMatch{Ref: "BR1_9", StartedAt: started, LengthSeconds: 60, Queue: 1100}
	})
	p, err := openTFT(e, 600)
	if err != nil {
		t.Fatal(err)
	}
	if p.Mode != ModeTFT || p.RiotMatch != "BR1_9" || p.RiotPUUID != "tft-p1" || p.Auto == nil || p.Auto.State != AutoInGame ||
		!p.ClosesAt.Equal(e.now.Add(10*time.Minute)) {
		t.Fatalf("aberto = %+v auto = %+v", p, p.Auto)
	}
	if lol.finds != 0 || tft.finds != 1 {
		t.Fatalf("procuras lol = %d, tft = %d", lol.finds, tft.finds)
	}
}

// O tick acompanha o palpite tft pelo Resolver do TFT, até o resultado.
func TestAutoTFTResolvePeloResolverDoTFT(t *testing.T) {
	e, lol, tft := newTFTEnv(t)
	ctx := context.Background()
	tft.set(func(r *fakeResolver) {
		r.labels["mugis"] = "Mugis#BR1"
		r.match["mugis"] = LiveMatch{Ref: "BR1_9", StartedAt: e.now}
	})
	p, err := openTFT(e, 60)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := e.svc.Stake(ctx, p.ID, "bia", StakeInput{Option: OptionA, Points: 100}); err != nil {
		t.Fatal(err)
	}
	e.onAir("mugis")
	tft.set(func(r *fakeResolver) { r.outcome["BR1_9"] = OutcomeWin })
	e.advance(MaxGameAge)
	e.svc.tick(ctx)
	if got := e.status(t, p.ID); got.Status != StatusResolved || got.Winner != OptionA {
		t.Fatalf("resultado = %+v", got)
	}
	if lol.results != 0 || tft.results != 1 {
		t.Fatalf("resultados lol = %d, tft = %d", lol.results, tft.results)
	}
}

// Com a partida de TFT achada, quem abriu não cancela (como no LoL).
func TestCancelTFTComPartidaSoQuemModera(t *testing.T) {
	e, _, tft := newTFTEnv(t)
	tft.set(func(r *fakeResolver) {
		r.labels["mugis"] = "Mugis#BR1"
		r.match["mugis"] = LiveMatch{Ref: "BR1_9", StartedAt: e.now}
	})
	p, err := openTFT(e, 180)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := e.svc.Cancel(context.Background(), p.ID, "ana"); !errors.Is(err, ErrForbidden) {
		t.Fatalf("cancelou com a partida achada: %v", err)
	}
}

// Marcar à mão não vale no tft (o resultado vem da Riot).
func TestResolveNoModoTFTEhAutomatico(t *testing.T) {
	e := newEnv(t)
	e.real("mugis", "ana")
	e.live("mugis", "ana")
	p := e.open(t, "ana")
	e.st.update(p.ID, func(p *Palpite) { p.Mode = ModeTFT })
	if _, err := e.svc.Resolve(context.Background(), p.ID, "mugis", ResolveInput{Winner: OptionA}); !errors.Is(err, ErrForbidden) {
		t.Fatalf("resolver tft à mão: %v", err)
	}
}

// A lista traz quem pode ter o tft (tft_sharers) ao lado do lol_sharers,
// cada um pelo seu Resolver.
func TestListDizQuemTemTFT(t *testing.T) {
	e, lol, tft := newTFTEnv(t)
	ctx := context.Background()
	lol.set(func(r *fakeResolver) { r.labels["mugis"] = "Mugis#BR1" })
	tft.set(func(r *fakeResolver) { r.labels["mugis"] = "Mugis#BR1"; r.labels["bia"] = "Bia#BR1" })
	e.calls.share("call-1", "bia", true)
	view, err := e.svc.List(ctx, "call-1", "ana")
	if err != nil || !reflect.DeepEqual(view.LoLSharers, []string{"mugis"}) || !reflect.DeepEqual(view.TFTSharers, []string{"bia", "mugis"}) {
		t.Fatalf("lista = %#v, %v", view, err)
	}
	tft.set(func(r *fakeResolver) { r.linkedErr = errors.New("banco fora") })
	if _, err := e.svc.List(ctx, "call-1", "ana"); err == nil {
		t.Fatal("erro do banco sumiu")
	}
}

// Sem o Resolver do TFT, tft_sharers vem vazio (não nil).
func TestListSemTFTVazia(t *testing.T) {
	e, r := newAutoEnv(t)
	r.set(func(r *fakeResolver) { r.labels["mugis"] = "Mugis#BR1" })
	view, err := e.svc.List(context.Background(), "call-1", "ana")
	if err != nil || view.TFTSharers == nil || len(view.TFTSharers) != 0 || len(view.LoLSharers) != 1 {
		t.Fatalf("lista = %#v, %v", view, err)
	}
}

func TestWithAutoNoTFT(t *testing.T) {
	p := withAuto(Palpite{Mode: ModeTFT, Status: StatusOpen, RiotLabel: "M#BR1"})
	if p.Auto == nil || p.Auto.State != AutoWaiting || p.Auto.RiotID != "M#BR1" {
		t.Fatalf("auto = %+v", p.Auto)
	}
}
