package salinhasemjogo

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/guest"
	"gin-quickstart/backend/internal/permission"
)

func TestPublishRules(t *testing.T) {
	w := newWorld()
	ctx := context.Background()
	base := func() PublishInput {
		return PublishInput{Kind: KindVagas, ServerID: "toca", ChannelID: "toca:voz", Game: " Valorant ", StartsAt: w.now.Add(time.Hour), TeamSize: 5, Filled: 2}
	}
	cases := []struct {
		name  string
		actor string
		edit  func(*PublishInput)
		want  error
	}{
		{"válido", "ana", func(*PublishInput) {}, nil},
		{"tipo inválido", "ana", func(p *PublishInput) { p.Kind = "x" }, ErrInvalidKind},
		{"time de 1", "ana", func(p *PublishInput) { p.TeamSize = 1; p.Filled = 0 }, ErrInvalidSize},
		{"time de 11", "ana", func(p *PublishInput) { p.TeamSize = 11 }, ErrInvalidSize},
		{"já temos sem sobrar vaga", "ana", func(p *PublishInput) { p.Filled = 4 }, ErrInvalidSize},
		{"duelo de 6", "ana", func(p *PublishInput) { p.Kind = KindDuelo; p.TeamSize = 6; p.Filled = 0 }, ErrInvalidSize},
		{"duelo com já temos", "ana", func(p *PublishInput) { p.Kind = KindDuelo; p.TeamSize = 3 }, ErrInvalidSize},
		{"sem jogo", "ana", func(p *PublishInput) { p.Game = "  " }, ErrInvalidGame},
		{"jogo de 65", "ana", func(p *PublishInput) { p.Game = strings.Repeat("a", 65) }, ErrInvalidGame},
		{"recado de 201", "ana", func(p *PublishInput) { p.Note = strings.Repeat("a", 201) }, ErrInvalidNote},
		{"daqui a 4 min", "ana", func(p *PublishInput) { p.StartsAt = w.now.Add(4 * time.Minute) }, ErrInvalidTime},
		{"daqui a 8 dias", "ana", func(p *PublishInput) { p.StartsAt = w.now.Add(8 * 24 * time.Hour) }, ErrInvalidTime},
		{"canal de texto", "ana", func(p *PublishInput) { p.ChannelID = "toca:texto" }, ErrInvalidChannel},
		{"canal 18+", "ana", func(p *PublishInput) { p.ChannelID = "toca:adulto" }, ErrAgeRestricted},
		{"canal de outro servidor", "ana", func(p *PublishInput) { p.ChannelID = "cla:voz" }, ErrInvalidChannel},
		{"não membro", "zeca", func(*PublishInput) {}, ErrNotMember},
		{"servidor fora", "edu", func(p *PublishInput) { p.ServerID = "fora"; p.ChannelID = "fora:voz" }, ErrNotParticipating},
	}
	for _, tc := range cases {
		in := base()
		tc.edit(&in)
		_, err := w.svc.Publish(ctx, tc.actor, in)
		if !errors.Is(err, tc.want) {
			t.Errorf("%s: err = %v, want %v", tc.name, err, tc.want)
		}
	}
}

func TestPublishCreatesSeatsAndLimitsOpenMatches(t *testing.T) {
	w := newWorld()
	v := w.publish(KindVagas, 5, 2)
	taken, holders, free := 0, 0, 0
	for _, s := range v.Seats {
		switch {
		case s.UserID != nil:
			holders++
		case s.Placeholder:
			taken++
		default:
			free++
		}
	}
	if holders != 1 || taken != 2 || free != 2 {
		t.Fatalf("ana + 2 já temos + 2 livres; veio %d, %d, %d", holders, taken, free)
	}
	if w.pub.events != 1 {
		t.Fatalf("os apps recebem salinhas:changed: %d", w.pub.events)
	}
	w.publish(KindVagas, 3, 0)
	w.publish(KindDuelo, 2, 0)
	_, err := w.svc.Publish(context.Background(), "ana", PublishInput{Kind: KindVagas, ServerID: "toca", ChannelID: "toca:voz", Game: "LoL", StartsAt: w.now.Add(time.Hour), TeamSize: 5})
	if !errors.Is(err, ErrTooManyOpen) {
		t.Fatalf("4ª aberta: err = %v", err)
	}
}

func TestListAndGet(t *testing.T) {
	w := newWorld()
	ctx := context.Background()
	v := w.publish(KindVagas, 3, 0)
	w.publish(KindDuelo, 2, 0)
	if list, _ := w.svc.List(ctx, "bia", "vagas"); len(list) != 1 {
		t.Fatalf("vagas = %d", len(list))
	}
	if list, _ := w.svc.List(ctx, "bia", "duelo"); len(list) != 1 {
		t.Fatalf("duelos = %d", len(list))
	}
	if list, _ := w.svc.List(ctx, "ana", "mine"); len(list) != 2 {
		t.Fatalf("minhas = %d (as que publicou)", len(list))
	}
	if _, err := w.svc.List(ctx, "bia", "x"); !errors.Is(err, ErrInvalidKind) {
		t.Fatalf("tipo inválido: %v", err)
	}
	if _, err := w.svc.Get(ctx, "mau", v.ID); !errors.Is(err, ErrNotFound) {
		t.Fatalf("banido vê a partida: %v", err)
	}
	if got, err := w.svc.Get(ctx, "bia", v.ID); err != nil || got.ID != v.ID {
		t.Fatalf("get = %+v, %v", got, err)
	}
}

func TestServerOnlyMatchesStayInsideServer(t *testing.T) {
	w := newWorld()
	ctx := context.Background()
	w.store.optIn["toca"] = false
	in := PublishInput{
		Kind: KindVagas, Audience: AudienceServer, ServerID: "toca", ChannelID: "toca:voz",
		PostChannelID: "toca:texto", Game: "Valorant", StartsAt: w.now.Add(time.Hour), TeamSize: 3,
	}
	match, err := w.svc.Publish(ctx, "ana", in)
	if err != nil {
		t.Fatalf("publicar internamente sem participação na rede: %v", err)
	}
	if match.Audience != AudienceServer {
		t.Fatalf("alcance = %q, quer %q", match.Audience, AudienceServer)
	}

	w.store.optIn["toca"] = true
	if list, err := w.svc.List(ctx, "bia", "vagas"); err != nil || len(list) != 0 {
		t.Fatalf("partidas internas na lista entre servidores = %v, %v", list, err)
	}
	if list, err := w.svc.ListServer(ctx, "caio", "toca"); err != nil || len(list) != 1 || list[0].ID != match.ID {
		t.Fatalf("lista interna = %v, %v", list, err)
	}
	if _, err := w.svc.ListServer(ctx, "bia", "toca"); !errors.Is(err, ErrNotMember) {
		t.Fatalf("não membro lista a partida: %v", err)
	}
	if _, err := w.svc.Get(ctx, "bia", match.ID); !errors.Is(err, ErrNotFound) {
		t.Fatalf("não membro vê detalhe interno: %v", err)
	}
	if err := w.seat("bia", match.ID, ""); !errors.Is(err, ErrNotMember) {
		t.Fatalf("não membro pega lugar: %v", err)
	}
	if err := w.seat("caio", match.ID, ""); err != nil {
		t.Fatalf("membro pega lugar: %v", err)
	}
	if len(w.access.issued) != 0 {
		t.Fatalf("membro recebeu passe de visitante: %v", w.access.issued)
	}
	posts := w.poster.in("toca:texto")
	if len(posts) != 1 || posts[0].all {
		t.Fatalf("post interno deve ser local e sem @all: %+v", posts)
	}
	if posts := w.poster.in("cla:texto"); len(posts) != 0 {
		t.Fatalf("post interno vazou a outro servidor: %+v", posts)
	}
}

func TestServerOnlyDoesNotCancelWhenServerLeavesNetwork(t *testing.T) {
	w := newWorld()
	ctx := context.Background()
	internal, err := w.svc.Publish(ctx, "ana", PublishInput{
		Kind: KindVagas, Audience: AudienceServer, ServerID: "toca", ChannelID: "toca:voz",
		PostChannelID: "toca:texto", Game: "Valorant", StartsAt: w.now.Add(time.Hour), TeamSize: 3,
	})
	if err != nil {
		t.Fatal(err)
	}
	external := w.publish(KindVagas, 3, 0)
	if err := w.svc.SetOptIn(ctx, "ana", "toca", false); err != nil {
		t.Fatal(err)
	}
	if match, _, _ := w.store.Get(ctx, internal.ID); match.Status != statusOpen {
		t.Fatalf("partida interna encerrada: %s", match.Status)
	}
	if match, _, _ := w.store.Get(ctx, external.ID); match.Status != statusCancelled {
		t.Fatalf("partida entre servidores não encerrada: %s", match.Status)
	}
}

func TestServerOnlyRejectsDuels(t *testing.T) {
	w := newWorld()
	_, err := w.svc.Publish(context.Background(), "ana", PublishInput{
		Kind: KindDuelo, Audience: AudienceServer, ServerID: "toca", ChannelID: "toca:voz",
		Game: "Valorant", StartsAt: w.now.Add(time.Hour), TeamSize: 2,
	})
	if !errors.Is(err, ErrInvalidAudience) {
		t.Fatalf("duelo interno: %v", err)
	}
}

func TestCancelEndsAccessAndWarns(t *testing.T) {
	w := newWorld()
	ctx := context.Background()
	v := w.publish(KindVagas, 3, 0)
	if err := w.seat("bia", v.ID, ""); err != nil {
		t.Fatal(err)
	}
	if err := w.svc.Cancel(ctx, "bia", v.ID); !errors.Is(err, ErrForbidden) {
		t.Fatalf("quem só pegou vaga não cancela: %v", err)
	}
	if err := w.svc.Cancel(ctx, "ana", v.ID); err != nil {
		t.Fatal(err)
	}
	if len(w.access.ended) != 1 || w.access.ended[0] != "pass-bia" {
		t.Fatalf("acessos encerrados = %v", w.access.ended)
	}
	sent := w.notify.sent["bia"]
	if last := sent[len(sent)-1]; !strings.Contains(last, "foi cancelada pela Toca do Mugis") {
		t.Fatalf("DM de cancelamento: %q", last)
	}
	if len(w.notify.sent["ana"]) != 0 {
		t.Fatal("quem cancelou não recebe a própria DM")
	}
	if err := w.svc.Cancel(ctx, "ana", v.ID); !errors.Is(err, ErrGone) {
		t.Fatalf("cancelar de novo: %v", err)
	}
}

func TestOptOutCancelsOpenMatches(t *testing.T) {
	w := newWorld()
	ctx := context.Background()
	v := w.publish(KindVagas, 3, 0)
	if err := w.seat("bia", v.ID, ""); err != nil {
		t.Fatal(err)
	}
	if err := w.svc.SetOptIn(ctx, "caio", "toca", false); !errors.Is(err, ErrForbidden) {
		t.Fatalf("sem Gerenciar servidor: %v", err)
	}
	if on, err := w.svc.OptIn(ctx, "ana", "toca"); err != nil || !on {
		t.Fatalf("ligada por padrão: %v %v", on, err)
	}
	if err := w.svc.SetOptIn(ctx, "ana", "toca", false); err != nil {
		t.Fatal(err)
	}
	if m, _, _ := w.store.Get(ctx, v.ID); m.Status != statusCancelled {
		t.Fatalf("status = %s", m.Status)
	}
	if len(w.notify.sent["bia"]) != 2 { // confirmação + cancelamento
		t.Fatalf("DMs da bia = %v", w.notify.sent["bia"])
	}
	if _, err := w.svc.Publish(ctx, "ana", PublishInput{Kind: KindVagas, ServerID: "toca", ChannelID: "toca:voz", Game: "LoL", StartsAt: w.now.Add(time.Hour), TeamSize: 3}); !errors.Is(err, ErrNotParticipating) {
		t.Fatalf("publicar fora: %v", err)
	}
}

func TestSweepEndsAfterThreeHours(t *testing.T) {
	w := newWorld()
	v := w.publish(KindVagas, 3, 0)
	w.now = w.now.Add(4*time.Hour - time.Second)
	w.svc.Sweep(context.Background())
	if m, _, _ := w.store.Get(context.Background(), v.ID); m.Status != statusOpen {
		t.Fatal("ainda dentro das 3h depois do horário")
	}
	w.now = w.now.Add(time.Second)
	w.svc.Sweep(context.Background())
	if m, _, _ := w.store.Get(context.Background(), v.ID); m.Status != statusEnded {
		t.Fatalf("status = %s", m.Status)
	}
}

func TestRunSweeperEndsDueAndStopsWithContext(t *testing.T) {
	w := newWorld()
	v := w.publish(KindVagas, 3, 0)
	w.now = w.now.Add(5 * time.Hour)
	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan struct{})
	go func() {
		w.svc.RunSweeper(ctx, time.Millisecond)
		close(done)
	}()
	deadline := time.Now().Add(2 * time.Second)
	for {
		if m, _, _ := w.store.Get(context.Background(), v.ID); m.Status == statusEnded {
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("o varredor não encerrou a partida vencida")
		}
		time.Sleep(time.Millisecond)
	}
	cancel()
	select {
	case <-done:
	case <-time.After(2 * time.Second):
		t.Fatal("o varredor não parou com o contexto")
	}
}

func TestWhenIsInBrasilia(t *testing.T) {
	got := when(time.Date(2026, 12, 19, 0, 0, 0, 0, time.UTC))
	if got != "sexta, 18/12 às 21:00" {
		t.Fatalf("when = %q", got)
	}
}

// O canal virou 18+ depois da partida publicada, ou falta confirmar a idade para
// postar: a recusa tem motivo, não é erro nosso (500).
func TestCanal18TemMotivoProprio(t *testing.T) {
	if err := mapAccessErr(guest.ErrAgeRestricted); !errors.Is(err, ErrAgeRestricted) {
		t.Errorf("acesso: %v", err)
	}
	if err := mapPermErr(permission.ErrAgeRestricted); !errors.Is(err, ErrAgeRestricted) {
		t.Errorf("permissão: %v", err)
	}
}
