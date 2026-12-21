package call

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"gin-quickstart/backend/internal/bot"
	"gin-quickstart/backend/internal/channel"
)

// limitedVoice: o servidor de voiceSnapshot com o canal "geral" limitado.
// O limite devolvido muda o canal com a chamada em andamento.
func limitedVoice(t *testing.T, limit int, members ...string) (*Service, *atomic.Int64) {
	t.Helper()
	snap := voiceSnapshot()
	for _, m := range members {
		snap.WithMember(m)
	}
	svc, _, _ := newVoiceService(snap)
	current := &atomic.Int64{}
	current.Store(int64(limit))
	svc.findChannel = func(ctx context.Context, id string) (*channel.Channel, error) {
		return capacityChannel(int(current.Load()))(ctx, id)
	}
	return svc, current
}

// capacityChannel: todo canal é de voz, com este limite.
func capacityChannel(limit int) func(context.Context, string) (*channel.Channel, error) {
	return func(_ context.Context, id string) (*channel.Channel, error) {
		return &channel.Channel{ID: id, ServerID: "srv-1", Name: id, Type: channel.TypeVoice, UserLimit: limit}, nil
	}
}

func mustEnter(t *testing.T, svc *Service, users ...string) {
	t.Helper()
	for _, u := range users {
		if _, err := svc.StartChannel(context.Background(), u, "geral"); err != nil {
			t.Fatalf("%s devia entrar: %v", u, err)
		}
	}
}

func geralCall(svc *Service) *activeCall {
	svc.mu.RLock()
	defer svc.mu.RUnlock()
	return svc.findActiveByScopeLocked(TypeChannel, "geral")
}

func TestCanalCheioRecusaQuemChega(t *testing.T) {
	svc, _ := limitedVoice(t, 2, "bia", "caio")
	mustEnter(t, svc, "ana", "bia")
	if _, err := svc.StartChannel(context.Background(), "caio", "geral"); !errors.Is(err, ErrChannelFull) {
		t.Fatalf("err = %v, quero ErrChannelFull", err)
	}
	if svc.IsBusy("caio") {
		t.Fatal("quem não entrou ficou ocupado")
	}
	// Quem já está dentro pede de novo (outro aparelho, reconexão): continua.
	mustEnter(t, svc, "ana")
}

func TestSemLimiteEntraTodoMundo(t *testing.T) {
	svc, _ := limitedVoice(t, 0, "bia", "caio")
	mustEnter(t, svc, "ana", "bia", "caio", "vip")
}

// Corrida: muita gente disputando a última vaga (e a abertura da chamada).
func TestUltimaVagaSoUmEntra(t *testing.T) {
	for round := range 30 {
		users := make([]string, 12)
		for i := range users {
			users[i] = fmt.Sprintf("u%d", i)
		}
		svc, _ := limitedVoice(t, 3, users...)
		svc.publisher = &fakePublisher{}
		var entered atomic.Int64
		var wg sync.WaitGroup
		start := make(chan struct{})
		for _, u := range users {
			wg.Go(func() {
				<-start
				_, err := svc.StartChannel(context.Background(), u, "geral")
				if err == nil {
					entered.Add(1)
				} else if !errors.Is(err, ErrChannelFull) {
					t.Errorf("%s: %v", u, err)
				}
			})
		}
		close(start)
		wg.Wait()
		if n := len(geralCall(svc).participants); entered.Load() != 3 || n != 3 || len(svc.calls) != 1 {
			t.Fatalf("rodada %d: entraram %d, dentro %d, chamadas %d; quero 3, 3 e 1", round, entered.Load(), n, len(svc.calls))
		}
	}
}

func TestQuemMoveMembrosPassaDoLimite(t *testing.T) {
	svc, _ := limitedVoice(t, 1)
	mustEnter(t, svc, "ana", "mod", "dono")
}

func TestMovidoPorModeradorPassaDoLimite(t *testing.T) {
	svc, _ := limitedVoice(t, 1, "bia")
	mustEnter(t, svc, "ana")
	if _, err := svc.StartChannel(context.Background(), "bia", "palco"); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.MoveToChannel(context.Background(), "mod", "bia", "geral"); err != nil {
		t.Fatalf("mover para o canal cheio: %v", err)
	}
	if n := len(geralCall(svc).participants); n != 2 {
		t.Fatalf("dentro = %d, quero 2", n)
	}
}

func TestBotNaoOcupaVagaEVisitanteOcupa(t *testing.T) {
	svc, _ := limitedVoice(t, 2, "bia", "caio")
	svc.SetGuests(&fakeGuests{passes: map[string]guestPass{"visita": {serverID: "srv-1", channelID: "geral"}}})
	mustEnter(t, svc, "ana")
	geralCall(svc).participants[bot.UserID] = &participantState{userID: bot.UserID}
	mustEnter(t, svc, "visita")
	if _, err := svc.StartChannel(context.Background(), "caio", "geral"); !errors.Is(err, ErrChannelFull) {
		t.Fatalf("visitante devia ocupar vaga: err = %v", err)
	}
}

func TestDiminuirOLimiteNaoDerrubaNinguemNemQuemCai(t *testing.T) {
	svc, limit := limitedVoice(t, 3, "bia", "caio", "duda")
	mustEnter(t, svc, "ana", "bia", "caio")
	limit.Store(1)
	callID := geralCall(svc).info.ID
	svc.RevalidateServer(context.Background(), "srv-1")
	for _, u := range []string{"ana", "bia", "caio"} {
		if !svc.IsParticipant(callID, u) {
			t.Fatalf("%s caiu quando o limite diminuiu", u)
		}
	}
	// Queda de rede além da tolerância: sai, mas volta mesmo com a sala cheia.
	svc.leaveAfterDisconnect = svc.leaveCall
	svc.leaveAllCalls("bia")
	if svc.IsParticipant(callID, "bia") {
		t.Fatal("bia devia ter saído")
	}
	if _, err := svc.StartChannel(context.Background(), "duda", "geral"); !errors.Is(err, ErrChannelFull) {
		t.Fatalf("duda não estava na sala: err = %v", err)
	}
	mustEnter(t, svc, "bia")
	// O passe da volta vale uma vez: sair por querer e voltar segue o limite.
	if err := svc.leaveCall(context.Background(), callID, "bia"); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.StartChannel(context.Background(), "bia", "geral"); !errors.Is(err, ErrChannelFull) {
		t.Fatalf("o passe valeu duas vezes: err = %v", err)
	}
}

func TestPasseDaVoltaVence(t *testing.T) {
	ac := &activeCall{info: &Call{}, participants: map[string]*participantState{"ana": {userID: "ana"}}}
	now := time.Now()
	letBackLocked(ac, "bia", now.Add(rejoinTTL))
	e := entry{userID: "bia", limit: 1}
	if !hasRoomLocked(ac, e, now) || hasRoomLocked(ac, e, now.Add(rejoinTTL+time.Second)) {
		t.Fatal("o passe da volta devia valer só até rejoinTTL")
	}
}

// O reinício do backend recarrega a chamada do banco, acima do limite ou não.
func TestReinicioNaoDerrubaSalaAcimaDoLimite(t *testing.T) {
	svc, _ := limitedVoice(t, 1, "bia", "caio")
	ch, srv := "geral", "srv-1"
	svc.isOnline = func(string) bool { return true }
	svc.restoreStore = &fakeRestoreStore{
		calls: []*Call{{ID: "c1", Type: TypeChannel, Status: StatusActive, ChannelID: &ch, ServerID: &srv}},
		participants: map[string][]CallParticipant{"c1": {
			{CallID: "c1", UserID: "ana", Role: RoleMember}, {CallID: "c1", UserID: "bia", Role: RoleMember},
		}},
	}
	if err := svc.RestoreActive(context.Background()); err != nil {
		t.Fatal(err)
	}
	mustEnter(t, svc, "ana", "bia")
	if _, err := svc.StartChannel(context.Background(), "caio", "geral"); !errors.Is(err, ErrChannelFull) {
		t.Fatalf("depois do reinício o limite vale: err = %v", err)
	}
}

func TestBaterNaPortaDeSalaCheia(t *testing.T) {
	svc, limit := limitedVoice(t, 3, "bia", "caio")
	mustEnter(t, svc, "ana", "bia")
	ac := geralCall(svc)
	ac.info.Locked = true
	ctx := context.Background()
	if err := svc.RequestJoin(ctx, ac.info.ID, "caio"); err != nil {
		t.Fatalf("com vaga, pode bater: %v", err)
	}
	limit.Store(2)
	if err := svc.RespondJoinRequest(ctx, ac.info.ID, "ana", "caio", true); !errors.Is(err, ErrChannelFull) {
		t.Fatalf("aceitar com a sala cheia: err = %v", err)
	}
	if len(svc.joinRequestsOf(ac.info.ID)) != 1 {
		t.Fatal("o pedido devia continuar na fila (dá para aceitar quando abrir vaga)")
	}
	if err := svc.RespondJoinRequest(ctx, ac.info.ID, "ana", "caio", false); err != nil {
		t.Fatalf("recusar com a sala cheia continua valendo: %v", err)
	}
	if err := svc.RequestJoin(ctx, ac.info.ID, "vip"); !errors.Is(err, ErrChannelFull) {
		t.Fatalf("bater na porta de sala cheia: err = %v", err)
	}
	// Trancada e cheia: quem tenta entrar direto ouve que está cheia.
	if _, err := svc.StartChannel(ctx, "vip", "geral"); !errors.Is(err, ErrChannelFull) {
		t.Fatalf("trancada e cheia: err = %v", err)
	}
}

func TestAbrirConviteDeSalaCheia(t *testing.T) {
	svc, _ := limitedVoice(t, 1, "bia")
	mustEnter(t, svc, "ana")
	ac := geralCall(svc)
	ac.invitesLocked().sent["bia"] = invitation{inviterID: "ana", at: time.Now()}
	rec := callRequest(t, svc, "bia", http.MethodPost, "/api/calls/"+ac.info.ID+"/invites/open", `{}`)
	if rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), `"code":"channel_full"`) {
		t.Fatalf("resposta = %d %s", rec.Code, rec.Body)
	}
	if !svc.InviteValid(ac.info.ID, "bia", false) {
		t.Fatal("o convite foi gasto sem a pessoa entrar")
	}
}

func TestRespostaDeCanalCheio(t *testing.T) {
	svc, _ := limitedVoice(t, 1, "bia")
	mustEnter(t, svc, "ana")
	rec := callRequest(t, svc, "bia", http.MethodPost, "/api/calls", `{"type":"channel","channel_id":"geral"}`)
	if rec.Code != http.StatusBadRequest || !strings.Contains(rec.Body.String(), `"code":"channel_full"`) || !strings.Contains(rec.Body.String(), ErrChannelFull.Error()) {
		t.Fatalf("resposta = %d %s", rec.Code, rec.Body)
	}
}
