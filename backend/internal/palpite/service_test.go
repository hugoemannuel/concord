package palpite

import (
	"context"
	"encoding/json"
	"errors"
	"reflect"
	"sort"
	"sync"
	"testing"
	"time"
)

type env struct {
	svc   *Service
	st    *fakeStore
	calls *fakeCalls
	pub   *fakePub
	mu    sync.Mutex
	now   time.Time
}

func newEnv(t *testing.T) *env {
	t.Helper()
	e := &env{st: newFakeStore(), calls: newFakeCalls(), pub: &fakePub{}, now: time.Date(2026, 12, 3, 15, 0, 0, 0, time.UTC)}
	e.svc = NewService(e.st, e.calls, e.pub, Options{Now: e.clock})
	return e
}

func (e *env) clock() time.Time {
	e.mu.Lock()
	defer e.mu.Unlock()
	return e.now
}

func (e *env) advance(d time.Duration) {
	e.mu.Lock()
	defer e.mu.Unlock()
	e.now = e.now.Add(d)
}

// real cria contas reais com os 1.000 pontos iniciais.
func (e *env) real(ids ...string) {
	for _, id := range ids {
		e.st.accounts[id] = Account{EmailVerified: true}
		e.st.GrantInitial(context.Background(), id)
	}
}

// live: call-1 com sharer transmitindo e os outros assistindo.
func (e *env) live(sharer string, others ...string) {
	e.calls.join("call-1", append([]string{sharer}, others...)...)
	e.calls.share("call-1", sharer, true)
}

func (e *env) open(t *testing.T, opener string) Palpite {
	t.Helper()
	p, err := e.svc.Open(context.Background(), "call-1", opener, OpenInput{SharerID: "mugis", Question: "Mugis ganha essa?", OptionA: "Ganha", OptionB: "Perde"})
	if err != nil {
		t.Fatal(err)
	}
	e.pub.take()
	return p
}

func eventsOf(evs []sentEvent, typ string) []sentEvent {
	var out []sentEvent
	for _, ev := range evs {
		if ev.typ == typ {
			out = append(out, ev)
		}
	}
	return out
}

func TestPointsDaOsIniciaisSoParaContaRealDoTime(t *testing.T) {
	e := newEnv(t)
	e.svc = NewService(e.st, e.calls, e.pub, Options{Now: e.clock, InitialGrantIDs: []string{"ana", "conv", "bot", "novo"}})
	ctx := context.Background()
	e.st.accounts["ana"] = Account{EmailVerified: true}
	v, err := e.svc.Points(ctx, "ana")
	if err != nil || v.Points != InitialPoints || !v.CanPlay || v.Blocked != "" || v.MinStake != 10 || v.MaxStake != 500 ||
		!reflect.DeepEqual(v.Windows, []int{60, 180, 300, 600}) {
		t.Fatalf("view = %+v, %v", v, err)
	}
	if v, _ := e.svc.Points(ctx, "ana"); v.Points != InitialPoints {
		t.Fatalf("de novo = %+v", v)
	}
	raw, _ := json.Marshal(v)
	var keys map[string]any
	json.Unmarshal(raw, &keys)
	got := make([]string, 0, len(keys))
	for k := range keys {
		got = append(got, k)
	}
	sort.Strings(got)
	if !reflect.DeepEqual(got, []string{"blocked", "can_play", "max_stake", "min_stake", "points", "windows"}) {
		t.Fatalf("chaves = %v", got)
	}

	// Review Focus 5: quem não é conta real não ganha os iniciais.
	for id, acc := range map[string]Account{"conv": {IsGuest: true, EmailVerified: true}, "bot": {IsBot: true}, "novo": {}} {
		e.st.accounts[id] = acc
		v, err := e.svc.Points(ctx, id)
		if err != nil || v.CanPlay || v.Blocked != blockedReason(acc) || v.Points != 0 || e.st.granted[id] {
			t.Fatalf("%s = %+v, %v", id, v, err)
		}
	}
}

// Fora do time, a conta real começa com 0 e sem lançamento; palpitar dá
// insufficient_points. Lista vazia não dá a ninguém.
func TestPointsForaDoTimeComecaComZero(t *testing.T) {
	ctx := context.Background()
	for _, team := range [][]string{nil, {"outra"}} {
		e := newEnv(t)
		e.svc = NewService(e.st, e.calls, e.pub, Options{Now: e.clock, InitialGrantIDs: team})
		e.st.accounts["bia"] = Account{EmailVerified: true}
		v, err := e.svc.Points(ctx, "bia")
		if err != nil || v.Points != 0 || !v.CanPlay || e.st.granted["bia"] {
			t.Fatalf("time %v: %+v, %v", team, v, err)
		}
		e.real("mugis", "ana")
		e.live("mugis", "ana", "bia")
		p := e.open(t, "ana")
		if _, err := e.svc.Stake(ctx, p.ID, "bia", StakeInput{Option: OptionA, Points: 10}); !errors.Is(err, ErrInsufficientPoints) {
			t.Fatalf("sem pontos: %v", err)
		}
	}
}

func TestOpenRegras(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	e.real("mugis", "ana", "fora")
	e.live("mugis", "ana")
	e.calls.join("call-1", "conv", "bot")
	e.st.accounts["conv"] = Account{IsGuest: true}
	e.st.accounts["bot"] = Account{IsBot: true, EmailVerified: true}
	in := OpenInput{SharerID: "mugis", Question: "  Mugis ganha essa? ", OptionA: "Ganha", OptionB: "Perde"}

	if _, err := e.svc.Open(ctx, "call-1", "fora", in); !errors.Is(err, ErrNotParticipant) {
		t.Fatalf("fora da call: %v", err)
	}
	for id, reason := range map[string]string{"conv": BlockedGuest, "bot": BlockedBot} {
		if _, err := e.svc.Open(ctx, "call-1", id, in); !errors.Is(err, ErrNotEligible) || BlockedReason(err) != reason {
			t.Fatalf("%s: %v", id, err)
		}
	}
	bad := []OpenInput{
		{SharerID: "mugis", Question: "", OptionA: "a", OptionB: "b"},
		{SharerID: "mugis", Question: "q", OptionA: "a", OptionB: "b", WindowSeconds: 120},
		{SharerID: "mugis", Question: "q", OptionA: "a", OptionB: "b", Mode: "valorant"},
	}
	for _, b := range bad {
		if _, err := e.svc.Open(ctx, "call-1", "ana", b); !errors.Is(err, ErrInvalid) {
			t.Fatalf("%+v: %v", b, err)
		}
	}
	if _, err := e.svc.Open(ctx, "call-1", "ana", OpenInput{SharerID: "ana", Question: "q", OptionA: "a", OptionB: "b"}); !errors.Is(err, ErrNoLive) {
		t.Fatalf("sem live: %v", err)
	}
	if _, err := e.svc.Open(ctx, "call-1", "ana", OpenInput{SharerID: "mugis", Question: "q", OptionA: "a", OptionB: "b", Mode: ModeLoL}); !errors.Is(err, ErrAutoUnavailable) {
		t.Fatalf("lol sem Riot: %v", err)
	}

	p, err := e.svc.Open(ctx, "call-1", "ana", in)
	if err != nil {
		t.Fatal(err)
	}
	if p.Question != "Mugis ganha essa?" || p.OpenerID != "ana" || p.SharerID != "mugis" || p.Mode != ModeManual ||
		p.Status != StatusOpen || !p.ClosesAt.Equal(e.now.Add(DefaultWindow*time.Second)) || p.Auto != nil || p.My != nil {
		t.Fatalf("aberto = %+v", p)
	}
	evs := eventsOf(e.pub.take(), EventUpdate)
	if len(evs) != 1 || evs[0].room != "call:call-1" || evs[0].payload["palpite"].(map[string]any)["id"] != p.ID {
		t.Fatalf("eventos = %+v", evs)
	}
	if _, err := e.svc.Open(ctx, "call-1", "mugis", in); !errors.Is(err, ErrAlreadyActive) {
		t.Fatalf("segundo ativo: %v", err)
	}
}

func TestStakeRegrasEEventos(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	e.real("mugis", "ana", "bia", "fora")
	e.live("mugis", "ana", "bia", "conv", "novo")
	e.st.accounts["conv"] = Account{IsGuest: true}
	e.st.accounts["novo"] = Account{}
	p := e.open(t, "ana")

	if _, err := e.svc.Stake(ctx, p.ID, "fora", StakeInput{Option: OptionA, Points: 50}); !errors.Is(err, ErrNotParticipant) {
		t.Fatalf("fora: %v", err)
	}
	// Review Focus 5: convidado e e-mail não confirmado não palpitam.
	for id, reason := range map[string]string{"conv": BlockedGuest, "novo": BlockedEmail} {
		if _, err := e.svc.Stake(ctx, p.ID, id, StakeInput{Option: OptionA, Points: 50}); BlockedReason(err) != reason {
			t.Fatalf("%s: %v", id, err)
		}
	}
	if _, err := e.svc.Stake(ctx, p.ID, "bia", StakeInput{Option: "c", Points: 50}); !errors.Is(err, ErrInvalid) {
		t.Fatalf("opção c: %v", err)
	}
	if _, err := e.svc.Stake(ctx, "nao-existe", "bia", StakeInput{Option: OptionA, Points: 50}); !errors.Is(err, ErrNotFound) {
		t.Fatalf("inexistente: %v", err)
	}
	got, err := e.svc.Stake(ctx, p.ID, "bia", StakeInput{Option: OptionA, Points: 50})
	if err != nil || got.TotalA != 50 || got.CountA != 1 || got.My == nil || got.My.Option != OptionA || got.My.Points != 50 {
		t.Fatalf("stake = %+v, %v", got, err)
	}
	evs := e.pub.take()
	pts := eventsOf(evs, EventPoints)
	if len(pts) != 1 || pts[0].room != "user:bia" || pts[0].payload["points"] != float64(950) {
		t.Fatalf("pontos = %+v", pts)
	}
	upd := eventsOf(evs, EventUpdate)
	if len(upd) != 1 || upd[0].room != "call:call-1" || upd[0].payload["palpite"].(map[string]any)["my"] != nil {
		t.Fatalf("update = %+v", upd)
	}
	if _, err := e.svc.Stake(ctx, p.ID, "bia", StakeInput{Option: OptionB, Points: 50}); !errors.Is(err, ErrWrongSide) {
		t.Fatalf("trocar de lado: %v", err)
	}
	e.advance(DefaultWindow * time.Second)
	if _, err := e.svc.Stake(ctx, p.ID, "ana", StakeInput{Option: OptionB, Points: 50}); !errors.Is(err, ErrClosed) {
		t.Fatalf("depois do prazo: %v", err)
	}
}

func TestLockResolveCancelQuemPode(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	e.real("mugis", "ana", "bia", "mod")
	e.live("mugis", "ana", "bia", "mod")
	e.calls.moderators["call-1|mod"] = true
	p := e.open(t, "ana")

	if _, err := e.svc.Lock(ctx, p.ID, "bia"); !errors.Is(err, ErrForbidden) {
		t.Fatalf("bia trava: %v", err)
	}
	if _, err := e.svc.Lock(ctx, p.ID, "mod"); !errors.Is(err, ErrForbidden) {
		t.Fatalf("moderador trava: %v", err)
	}
	if _, err := e.svc.Resolve(ctx, p.ID, "bia", ResolveInput{Winner: OptionA}); !errors.Is(err, ErrForbidden) {
		t.Fatalf("bia resolve: %v", err)
	}
	if _, err := e.svc.Cancel(ctx, p.ID, "bia"); !errors.Is(err, ErrForbidden) {
		t.Fatalf("bia cancela: %v", err)
	}
	got, err := e.svc.Lock(ctx, p.ID, "mugis")
	if err != nil || got.Status != StatusLocked {
		t.Fatalf("quem transmite trava = %+v, %v", got, err)
	}
	if len(eventsOf(e.pub.take(), EventUpdate)) != 1 {
		t.Fatal("travar publica")
	}
	if _, err := e.svc.Lock(ctx, p.ID, "ana"); !errors.Is(err, ErrClosed) {
		t.Fatalf("travar de novo: %v", err)
	}
	got, err = e.svc.Cancel(ctx, p.ID, "mod")
	if err != nil || got.Status != StatusCancelled {
		t.Fatalf("moderador cancela = %+v, %v", got, err)
	}
	if _, err := e.svc.Cancel(ctx, p.ID, "ana"); !errors.Is(err, ErrClosed) {
		t.Fatalf("cancelar de novo: %v", err)
	}
}

func TestResolvePagaUmaVez(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	e.real("mugis", "ana", "bia", "caio")
	e.live("mugis", "ana", "bia", "caio")
	p := e.open(t, "ana")
	e.svc.Stake(ctx, p.ID, "bia", StakeInput{Option: OptionA, Points: 100})
	e.svc.Stake(ctx, p.ID, "caio", StakeInput{Option: OptionB, Points: 300})
	e.pub.take()

	if _, err := e.svc.Resolve(ctx, p.ID, "ana", ResolveInput{Winner: "x"}); !errors.Is(err, ErrInvalid) {
		t.Fatalf("vencedora x: %v", err)
	}
	// Aberto: resolver trava antes.
	got, err := e.svc.Resolve(ctx, p.ID, "ana", ResolveInput{Winner: OptionA})
	if err != nil || got.Status != StatusResolved || got.Winner != OptionA {
		t.Fatalf("resolve = %+v, %v", got, err)
	}
	evs := e.pub.take()
	pts := eventsOf(evs, EventPoints)
	if len(pts) != 1 || pts[0].room != "user:bia" || pts[0].payload["points"] != float64(1300) {
		t.Fatalf("pontos = %+v", pts)
	}
	if upd := eventsOf(evs, EventUpdate); len(upd) == 0 || upd[len(upd)-1].payload["palpite"].(map[string]any)["status"] != "resolved" {
		t.Fatalf("update = %+v", upd)
	}
	// Review Focus 2: dois cliques juntos pagam uma vez.
	var wg sync.WaitGroup
	for i := 0; i < 5; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			if _, err := e.svc.Resolve(ctx, p.ID, "mugis", ResolveInput{Winner: OptionB}); !errors.Is(err, ErrClosed) {
				t.Errorf("resolver de novo: %v", err)
			}
		}()
	}
	wg.Wait()
	if b, _ := e.st.Points(ctx, "bia"); b != 1300 {
		t.Fatalf("bia = %d", b)
	}
	if b, _ := e.st.Points(ctx, "caio"); b != 700 {
		t.Fatalf("caio = %d", b)
	}
	list, err := e.svc.List(ctx, "call-1", "bia")
	if err != nil || len(list) != 1 || list[0].My == nil || list[0].My.Payout != 400 {
		t.Fatalf("lista = %+v, %v", list, err)
	}
}

func TestCancelDevolveEDMSemModerador(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	e.real("mugis", "ana", "bia")
	e.live("mugis", "ana", "bia")
	p := e.open(t, "ana")
	e.svc.Stake(ctx, p.ID, "bia", StakeInput{Option: OptionA, Points: 100})
	e.pub.take()
	got, err := e.svc.Cancel(ctx, p.ID, "mugis")
	if err != nil || got.Status != StatusCancelled {
		t.Fatalf("cancel = %+v, %v", got, err)
	}
	if b, _ := e.st.Points(ctx, "bia"); b != InitialPoints {
		t.Fatalf("bia = %d", b)
	}
	if pts := eventsOf(e.pub.take(), EventPoints); len(pts) != 1 || pts[0].room != "user:bia" {
		t.Fatalf("pontos = %+v", pts)
	}
}

func TestResolveNoModoLoLEhAutomatico(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	e.real("mugis", "ana")
	e.live("mugis", "ana")
	p := e.open(t, "ana")
	e.st.update(p.ID, func(p *Palpite) { p.Mode = ModeLoL })
	if _, err := e.svc.Resolve(ctx, p.ID, "mugis", ResolveInput{Winner: OptionA}); !errors.Is(err, ErrForbidden) {
		t.Fatalf("resolver lol à mão: %v", err)
	}
}

func TestCancelTentaDeNovoQuandoOTickTravaJunto(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	e.real("mugis", "ana")
	e.live("mugis", "ana")
	p := e.open(t, "ana")
	e.st.failSettle = ErrStale
	e.st.Lock(ctx, p.ID, e.now)
	got, err := e.svc.Cancel(ctx, p.ID, "ana")
	if err != nil || got.Status != StatusCancelled {
		t.Fatalf("cancel = %+v, %v", got, err)
	}
}

func TestListSoParticipante(t *testing.T) {
	e := newEnv(t)
	ctx := context.Background()
	e.real("mugis", "ana")
	e.live("mugis", "ana")
	if _, err := e.svc.List(ctx, "call-1", "fora"); !errors.Is(err, ErrNotParticipant) {
		t.Fatalf("fora: %v", err)
	}
	list, err := e.svc.List(ctx, "call-1", "ana")
	if err != nil || list == nil || len(list) != 0 {
		t.Fatalf("vazia = %#v, %v", list, err)
	}
	p := e.open(t, "ana")
	if list, _ := e.svc.List(ctx, "call-1", "ana"); len(list) != 1 || list[0].ID != p.ID || list[0].My != nil {
		t.Fatalf("lista = %+v", list)
	}
}
