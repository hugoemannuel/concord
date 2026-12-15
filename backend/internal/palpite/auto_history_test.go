package palpite

import (
	"context"
	"errors"
	"reflect"
	"sync"
	"testing"
	"time"
)

// fakeHistory: resolvedor por histórico (Dota 2, CS2) com a conta e a
// primeira partida terminada de cada pessoa, e erros programáveis.
type fakeHistory struct {
	mu     sync.Mutex
	labels map[string]string
	// match: a primeira partida terminada por conta (PUUID = o id da pessoa).
	match    map[string]FinishedMatch
	err      error
	froms    []time.Time
	watched  chan GameAccount
	linkErr  error
	accounts int
}

func newFakeHistory() *fakeHistory {
	return &fakeHistory{labels: map[string]string{}, match: map[string]FinishedMatch{}, watched: make(chan GameAccount, 4)}
}

func (f *fakeHistory) set(fn func(*fakeHistory)) {
	f.mu.Lock()
	defer f.mu.Unlock()
	fn(f)
}

func (f *fakeHistory) Account(_ context.Context, userID string) (GameAccount, bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.accounts++
	l, ok := f.labels[userID]
	return GameAccount{Label: l, PUUID: userID}, ok, nil
}

func (f *fakeHistory) Linked(_ context.Context, userIDs []string) ([]string, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	var out []string
	for _, id := range userIDs {
		if _, ok := f.labels[id]; ok {
			out = append(out, id)
		}
	}
	return out, f.linkErr
}

// Finished só devolve a partida que começou em from ou depois.
func (f *fakeHistory) Finished(_ context.Context, acc GameAccount, from time.Time) (FinishedMatch, bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.froms = append(f.froms, from)
	m, ok := f.match[acc.PUUID]
	if !ok || m.StartedAt.Before(from) {
		return FinishedMatch{}, false, f.err
	}
	return m, true, f.err
}

func (f *fakeHistory) Watch(_ context.Context, acc GameAccount) { f.watched <- acc }

func (f *fakeHistory) checks() int {
	f.mu.Lock()
	defer f.mu.Unlock()
	return len(f.froms)
}

// newHistoryEnv: o serviço com o LoL ao vivo e o Dota por histórico.
func newHistoryEnv(t *testing.T) (*env, *fakeHistory) {
	e := newEnv(t)
	h := newFakeHistory()
	e.svc = NewService(e.st, e.calls, e.pub, Options{Now: e.clock, Resolvers: map[Mode]Resolver{ModeLoL: newFakeResolver(), ModeDota: h}})
	e.real("mugis", "ana", "bia", "caio")
	e.live("mugis", "ana", "bia", "caio")
	h.set(func(h *fakeHistory) { h.labels["mugis"] = "Mugis" })
	return e, h
}

func openDota(e *env, window int) (Palpite, error) {
	return e.svc.Open(context.Background(), "call-1", "ana", OpenInput{SharerID: "mugis", Question: "Mugis ganha?", OptionA: "Ganha", OptionB: "Perde", Mode: ModeDota, WindowSeconds: window})
}

// openDotaWithBets: palpite dota aberto com bia na opção a e caio na b.
func openDotaWithBets(t *testing.T, e *env, window int) Palpite {
	t.Helper()
	p, err := openDota(e, window)
	if err != nil {
		t.Fatal(err)
	}
	ctx := context.Background()
	if _, err := e.svc.Stake(ctx, p.ID, "bia", StakeInput{Option: OptionA, Points: 100}); err != nil {
		t.Fatal(err)
	}
	if _, err := e.svc.Stake(ctx, p.ID, "caio", StakeInput{Option: OptionB, Points: 100}); err != nil {
		t.Fatal(err)
	}
	e.onAir("mugis")
	return p
}

func TestModosPorHistorico(t *testing.T) {
	for _, m := range []Mode{ModeDota, ModeCS2} {
		if !m.Automatic() || !m.History() || !validMode(m) {
			t.Fatalf("%s: automático %v, histórico %v", m, m.Automatic(), m.History())
		}
	}
	for _, m := range []Mode{ModeManual, ModeLoL, ModeTFT} {
		if m.History() {
			t.Fatalf("%s não é por histórico", m)
		}
	}
	if validMode("valorant") {
		t.Fatal("modo desconhecido aceito")
	}
}

func TestOpenDotaSemResolverOuSemContaIndisponivel(t *testing.T) {
	e, _ := newAutoEnv(t)
	if _, err := openDota(e, 180); !errors.Is(err, ErrAutoUnavailable) {
		t.Fatalf("sem resolver: %v", err)
	}
	e, h := newHistoryEnv(t)
	h.set(func(h *fakeHistory) { delete(h.labels, "mugis") })
	if _, err := openDota(e, 180); !errors.Is(err, ErrAutoUnavailable) {
		t.Fatalf("sem conta: %v", err)
	}
}

// Ao abrir: grava a conta, não procura partida, a janela é a escolhida (não
// fecha no 5º minuto) e avisa o resolvedor (a OpenDota atualiza o histórico).
func TestOpenDotaGravaAContaSemProcurarPartida(t *testing.T) {
	e, h := newHistoryEnv(t)
	p, err := openDota(e, 600)
	if err != nil {
		t.Fatal(err)
	}
	if p.Mode != ModeDota || p.RiotLabel != "Mugis" || p.RiotPUUID != "mugis" || p.RiotMatch != "" ||
		!p.ClosesAt.Equal(e.now.Add(10*time.Minute)) || p.Auto == nil || p.Auto.State != AutoWaiting || p.Auto.RiotID != "Mugis" {
		t.Fatalf("aberto = %+v auto = %+v", p, p.Auto)
	}
	select {
	case acc := <-h.watched:
		if acc.PUUID != "mugis" {
			t.Fatalf("avisou a conta %+v", acc)
		}
	case <-time.After(time.Second):
		t.Fatal("não avisou o resolvedor")
	}
	if h.checks() != 0 {
		t.Fatal("consultou o histórico ao abrir")
	}
}

// O tick só consulta o histórico 10 min depois de abrir, no máximo a cada
// 60 s, desde 5 min antes de abrir.
func TestHistoricoConsultaDepoisDe10MinUmaVezPorMinuto(t *testing.T) {
	e, h := newHistoryEnv(t)
	ctx := context.Background()
	p := openDotaWithBets(t, e, 60)
	created := p.CreatedAt
	e.advance(HistoryFirstCheck - time.Second)
	e.svc.tick(ctx)
	if h.checks() != 0 {
		t.Fatal("consultou antes dos 10 min")
	}
	e.advance(time.Second)
	e.svc.tick(ctx)
	e.advance(HistoryEvery - time.Second)
	e.svc.tick(ctx)
	if h.checks() != 1 || !h.froms[0].Equal(created.Add(-MaxGameAge)) {
		t.Fatalf("consultas = %v", h.froms)
	}
	e.advance(time.Second)
	e.svc.tick(ctx)
	if h.checks() != 2 || e.status(t, p.ID).Status != StatusLocked {
		t.Fatalf("consultas = %d, %+v", h.checks(), e.status(t, p.ID))
	}
}

// Vitória = opção a; derrota = b; anulada (fila que não vale, conta fora
// da partida) cancela. A partida fica gravada no palpite.
func TestHistoricoResultado(t *testing.T) {
	cases := []struct {
		out    Outcome
		status Status
		winner string
		bia    int64
	}{
		{OutcomeWin, StatusResolved, OptionA, 1100},
		{OutcomeLoss, StatusResolved, OptionB, 900},
		{OutcomeVoid, StatusCancelled, "", 1000},
	}
	for _, c := range cases {
		e, h := newHistoryEnv(t)
		ctx := context.Background()
		p := openDotaWithBets(t, e, 60)
		h.set(func(h *fakeHistory) {
			h.match["mugis"] = FinishedMatch{Ref: "8000000001", StartedAt: p.CreatedAt.Add(time.Minute), Outcome: c.out}
		})
		e.advance(HistoryFirstCheck)
		e.svc.tick(ctx)
		got := e.status(t, p.ID)
		bia, _ := e.st.Points(ctx, "bia")
		if got.Status != c.status || got.Winner != c.winner || bia != c.bia || got.RiotMatch != "8000000001" {
			t.Fatalf("%v: %+v, bia = %d", c.out, got, bia)
		}
	}
}

// Partida achada mas ainda sem resultado (não deveria vir, mas vem): espera.
func TestHistoricoPartidaPendenteEspera(t *testing.T) {
	e, h := newHistoryEnv(t)
	p := openDotaWithBets(t, e, 60)
	h.set(func(h *fakeHistory) {
		h.match["mugis"] = FinishedMatch{Ref: "1", StartedAt: p.CreatedAt, Outcome: OutcomePending}
	})
	e.advance(HistoryFirstCheck)
	e.svc.tick(context.Background())
	if got := e.status(t, p.ID); got.Status != StatusLocked {
		t.Fatalf("pendente = %+v", got)
	}
}

// Partida que começou mais de 15 min depois de abrir cancela (a espera do
// LoL), e a que começou 5 min antes de abrir ainda vale.
func TestHistoricoInicioDaPartida(t *testing.T) {
	cases := []struct {
		name    string
		started time.Duration
		status  Status
	}{
		{"começou 5 min antes de abrir", -MaxGameAge + time.Minute, StatusResolved},
		{"começou aos 15 min", MatchWait, StatusResolved},
		{"começou depois dos 15 min", MatchWait + time.Second, StatusCancelled},
	}
	for _, c := range cases {
		e, h := newHistoryEnv(t)
		p := openDotaWithBets(t, e, 60)
		h.set(func(h *fakeHistory) {
			h.match["mugis"] = FinishedMatch{Ref: "1", StartedAt: p.CreatedAt.Add(c.started), Outcome: OutcomeWin}
		})
		e.advance(MatchWait + 40*time.Minute)
		e.svc.tick(context.Background())
		if got := e.status(t, p.ID); got.Status != c.status {
			t.Fatalf("%s: %+v", c.name, got)
		}
	}
}

// Palpites abertos depois do 5º minuto da partida cancelam (alguém pode ter
// palpitado vendo o jogo); travados antes, valem.
func TestHistoricoPalpitesAbertosDepoisDoQuintoMinutoCancela(t *testing.T) {
	e, h := newHistoryEnv(t)
	ctx := context.Background()
	p := openDotaWithBets(t, e, 600) // fecha aos 10 min
	h.set(func(h *fakeHistory) {
		h.match["mugis"] = FinishedMatch{Ref: "1", StartedAt: p.CreatedAt, Outcome: OutcomeWin}
	})
	e.advance(time.Hour)
	e.svc.tick(ctx)
	if got := e.status(t, p.ID); got.Status != StatusCancelled {
		t.Fatalf("abertos até os 10 min = %+v", got)
	}

	e, h = newHistoryEnv(t)
	p = openDotaWithBets(t, e, 600)
	e.advance(2 * time.Minute)
	if _, err := e.svc.Lock(ctx, p.ID, "ana"); err != nil {
		t.Fatal(err)
	}
	h.set(func(h *fakeHistory) {
		h.match["mugis"] = FinishedMatch{Ref: "1", StartedAt: p.CreatedAt, Outcome: OutcomeLoss}
	})
	e.advance(time.Hour)
	e.svc.tick(ctx)
	if got := e.status(t, p.ID); got.Status != StatusResolved || got.Winner != OptionB {
		t.Fatalf("travado aos 2 min = %+v", got)
	}
}

// Partida que termina com os palpites ainda abertos cancela: quem palpitou
// depois do fim já sabia o resultado, mesmo dentro dos 5 min de jogo.
func TestHistoricoPartidaQueTerminouComPalpitesAbertosCancela(t *testing.T) {
	e, h := newHistoryEnv(t)
	p := openDotaWithBets(t, e, 600)
	e.advance(HistoryFirstCheck)
	// Começou 6 min depois de abrir e acabou aos 9; os palpites seguem
	// abertos até os 10 min.
	h.set(func(h *fakeHistory) {
		h.match["mugis"] = FinishedMatch{Ref: "1", StartedAt: p.CreatedAt.Add(6 * time.Minute),
			EndedAt: p.CreatedAt.Add(9 * time.Minute), Outcome: OutcomeWin}
	})
	e.svc.tick(context.Background())
	if got := e.status(t, p.ID); got.Status != StatusCancelled {
		t.Fatalf("terminou com palpites abertos = %+v", got)
	}
}

// A brecha do W.O.: a partida começou 4 min antes de o palpite abrir e
// acabou 1 min antes; quem abre já sabe o resultado. Cancela, mesmo com os
// palpites fechando dentro dos 5 min de jogo. Com o fim depois de os
// palpites fecharem, vale.
func TestHistoricoPartidaQueTerminouAntesDeFecharCancela(t *testing.T) {
	cases := []struct {
		name  string
		ended time.Duration // desde a abertura
		want  Status
	}{
		{"acabou antes de abrir", -time.Minute, StatusCancelled},
		{"acabou com os palpites abertos", 30 * time.Second, StatusCancelled},
		{"acabou depois de os palpites fecharem", 20 * time.Minute, StatusResolved},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			e, h := newHistoryEnv(t)
			p := openDotaWithBets(t, e, 60) // fecha 1 min depois de abrir
			h.set(func(h *fakeHistory) {
				h.match["mugis"] = FinishedMatch{Ref: "1", StartedAt: p.CreatedAt.Add(-4 * time.Minute),
					EndedAt: p.CreatedAt.Add(c.ended), Outcome: OutcomeWin}
			})
			e.advance(time.Hour)
			e.svc.tick(context.Background())
			if got := e.status(t, p.ID); got.Status != c.want {
				t.Fatalf("status = %s, quer %s", got.Status, c.want)
			}
		})
	}
}

// Sem partida nenhuma até 15 min + 3 h depois de abrir, cancela; mesmo com
// o modo desligado depois de abrir.
func TestHistoricoSemPartidaCancelaNoPrazo(t *testing.T) {
	e, h := newHistoryEnv(t)
	ctx := context.Background()
	p := openDotaWithBets(t, e, 60)
	e.advance(MatchWait + AutoGiveUp - time.Second)
	e.svc.tick(ctx)
	if got := e.status(t, p.ID); got.Status != StatusLocked || h.checks() != 1 {
		t.Fatalf("antes do prazo = %+v, consultas = %d", got, h.checks())
	}
	e.svc = NewService(e.st, e.calls, e.pub, Options{Now: e.clock})
	e.advance(time.Second)
	e.svc.tick(ctx)
	bia, _ := e.st.Points(ctx, "bia")
	if got := e.status(t, p.ID); got.Status != StatusCancelled || bia != 1000 {
		t.Fatalf("no prazo = %+v, bia = %d", got, bia)
	}
}

// Erro do serviço só adia; limite de taxa com Retry-After segura as
// consultas desse palpite até lá.
func TestHistoricoErroSoAdia(t *testing.T) {
	e, h := newHistoryEnv(t)
	ctx := context.Background()
	p := openDotaWithBets(t, e, 60)
	h.set(func(h *fakeHistory) {
		h.match["mugis"] = FinishedMatch{Ref: "1", StartedAt: p.CreatedAt, Outcome: OutcomeWin}
		h.err = &RateLimitedError{RetryAfter: 5 * time.Minute, Err: errors.New("429")}
	})
	e.advance(HistoryFirstCheck)
	e.svc.tick(ctx)
	got := e.status(t, p.ID)
	if got.Status != StatusLocked || got.RiotWaitUntil == nil || !got.RiotWaitUntil.Equal(e.now.Add(5*time.Minute)) {
		t.Fatalf("429 = %+v", got)
	}
	h.set(func(h *fakeHistory) { h.err = nil })
	e.advance(4 * time.Minute)
	e.svc.tick(ctx)
	if h.checks() != 1 {
		t.Fatalf("consultou durante a espera: %d", h.checks())
	}
	e.advance(time.Minute)
	e.svc.tick(ctx)
	if got := e.status(t, p.ID); got.Status != StatusResolved {
		t.Fatalf("depois da espera = %+v", got)
	}
}

// Depois da trava, no modo por histórico, quem abriu ou transmite não
// cancela direto (veria a derrota antes do resultado): pede ao outro lado.
// Quem modera sem palpitar cancela. Aberto, quem abriu cancela direto.
func TestHistoricoCancelarDepoisDaTravaSoQuemModera(t *testing.T) {
	e, _ := newHistoryEnv(t)
	ctx := context.Background()
	p := openDotaWithBets(t, e, 60)
	e.advance(time.Minute)
	e.svc.tick(ctx)
	for _, who := range []string{"ana", "mugis"} {
		got, err := e.svc.Cancel(ctx, p.ID, who)
		if err != nil || got.Status != StatusLocked || got.CancelRequest == nil {
			t.Fatalf("%s cancelou travado: %+v, %v", who, got, err)
		}
		e.st.mu.Lock()
		delete(e.st.cancels, p.ID)
		e.st.mu.Unlock()
	}
	e.real("duda")
	e.calls.join("call-1", "duda")
	e.calls.moderators["call-1|duda"] = true
	if got, err := e.svc.Cancel(ctx, p.ID, "duda"); err != nil || got.Status != StatusCancelled {
		t.Fatalf("quem modera = %+v, %v", got, err)
	}

	e, _ = newHistoryEnv(t)
	p = openDotaWithBets(t, e, 600)
	if got, err := e.svc.Cancel(ctx, p.ID, "ana"); err != nil || got.Status != StatusCancelled {
		t.Fatalf("aberto = %+v, %v", got, err)
	}
}

// Marcar à mão não vale nos modos por histórico.
func TestResolveNoModoDotaEhAutomatico(t *testing.T) {
	e, _ := newHistoryEnv(t)
	p := openDotaWithBets(t, e, 60)
	if _, err := e.svc.Resolve(context.Background(), p.ID, "mugis", ResolveInput{Winner: OptionA}); !errors.Is(err, ErrForbidden) {
		t.Fatalf("resolver dota à mão: %v", err)
	}
}

// A lista traz dota_sharers e cs2_sharers, cada um pelo seu resolvedor;
// sem o resolvedor, vazia (não nil).
func TestListDizQuemTemDotaECS2(t *testing.T) {
	e, dota := newHistoryEnv(t)
	cs2 := newFakeHistory()
	e.svc = NewService(e.st, e.calls, e.pub, Options{Now: e.clock, Resolvers: map[Mode]Resolver{ModeDota: dota, ModeCS2: cs2}})
	cs2.set(func(h *fakeHistory) { h.labels["bia"] = "bia-faceit" })
	e.calls.share("call-1", "bia", true)
	view, err := e.svc.List(context.Background(), "call-1", "ana")
	if err != nil || !reflect.DeepEqual(view.DotaSharers, []string{"mugis"}) || !reflect.DeepEqual(view.CS2Sharers, []string{"bia"}) ||
		view.LoLSharers == nil || len(view.LoLSharers) != 0 || view.TFTSharers == nil {
		t.Fatalf("lista = %#v, %v", view, err)
	}
	cs2.set(func(h *fakeHistory) { h.linkErr = errors.New("banco fora") })
	if _, err := e.svc.List(context.Background(), "call-1", "ana"); err == nil {
		t.Fatal("erro do banco sumiu")
	}
}

// No modo por histórico não há "em jogo": aguardando até encerrar.
func TestWithAutoNoHistorico(t *testing.T) {
	p := Palpite{Mode: ModeCS2, Status: StatusLocked, RiotLabel: "s1mple", RiotMatch: "1-abc"}
	if got := withAuto(p).Auto; got == nil || got.State != AutoWaiting || got.RiotID != "s1mple" {
		t.Fatalf("travado = %+v", got)
	}
	p.Status = StatusResolved
	if withAuto(p).Auto.State != AutoFinished {
		t.Fatal("resolvido")
	}
}

// Resolvedor ao vivo num modo por histórico (ligação errada) não abre.
func TestOpenHistoricoComResolverAoVivoIndisponivel(t *testing.T) {
	e := newEnv(t)
	r := newFakeResolver()
	r.labels["mugis"] = "Mugis#BR1"
	e.svc = NewService(e.st, e.calls, e.pub, Options{Now: e.clock, Resolvers: map[Mode]Resolver{ModeDota: r}})
	e.real("mugis", "ana")
	e.live("mugis", "ana")
	if _, err := openDota(e, 60); !errors.Is(err, ErrAutoUnavailable) {
		t.Fatalf("ligação errada: %v", err)
	}
}
