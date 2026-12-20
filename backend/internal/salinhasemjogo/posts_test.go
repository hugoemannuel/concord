package salinhasemjogo

import (
	"context"
	"strings"
	"testing"
	"time"
)

func TestPublishPostsToTheTeamWithAllAndInvitesTheOthers(t *testing.T) {
	w := newWorld()
	v := w.publish(KindDuelo, 5, 0)

	own := w.poster.in("toca:texto")
	if len(own) != 1 || !own[0].all {
		t.Fatalf("post no canal da toca = %+v, quero 1 com @all", own)
	}
	if !strings.HasPrefix(own[0].text, "@all ") || !strings.Contains(own[0].text, "https://salinha.app/salinhas/"+v.ID) {
		t.Fatalf("texto do post = %q", own[0].text)
	}
	// O clã participa e não configurou canal: vai no primeiro canal de texto, sem @all.
	other := w.poster.in("cla:texto")
	if len(other) != 1 || other[0].all {
		t.Fatalf("post no clã = %+v, quero 1 sem @all", other)
	}
	if len(w.poster.in("fora:texto")) != 0 {
		t.Fatal("servidor que não participa recebeu o convite")
	}
}

func TestPublishUsesTheConfiguredChannelOfTheOtherServer(t *testing.T) {
	w := newWorld()
	w.store.postChannels["cla"] = "cla:geral"
	w.publish(KindVagas, 5, 0)
	if len(w.poster.in("cla:geral")) != 1 || len(w.poster.in("cla:texto")) != 0 {
		t.Fatalf("posts = %+v", w.poster.posts)
	}
}

func TestPublishRejectsAPostChannelThatIsNotTextOfTheServer(t *testing.T) {
	w := newWorld()
	for _, ch := range []string{"toca:voz", "cla:texto"} {
		_, err := w.svc.Publish(context.Background(), "ana", PublishInput{
			Kind: KindVagas, ServerID: "toca", ChannelID: "toca:voz", PostChannelID: ch, Game: "CS2",
			StartsAt: w.now.Add(time.Hour), TeamSize: 5,
		})
		if err != ErrInvalidPostChannel {
			t.Fatalf("canal %s: err = %v, quero ErrInvalidPostChannel", ch, err)
		}
	}
}

func TestAcceptNeedsManageServerAndCallsTheOtherTeam(t *testing.T) {
	w := newWorld()
	v := w.publish(KindDuelo, 2, 0)
	ctx := context.Background()

	// lia é membro do clã mas não gerencia o servidor.
	if _, err := w.svc.AcceptChallenge(ctx, SeatInput{UserID: "lia", MatchID: v.ID, ServerID: "cla", Origin: "https://salinha.app"}); err != ErrCannotAccept {
		t.Fatalf("aceite sem Gerenciar servidor: err = %v", err)
	}
	before := len(w.poster.in("cla:texto"))
	if _, err := w.svc.AcceptChallenge(ctx, SeatInput{UserID: "duda", MatchID: v.ID, ServerID: "cla", Origin: "https://salinha.app"}); err != nil {
		t.Fatal(err)
	}
	posts := w.poster.in("cla:texto")
	if len(posts) != before+1 || !posts[len(posts)-1].all {
		t.Fatalf("o clã devia receber o chamado com @all: %+v", posts)
	}
	if got := w.pub.noticesTo("ana"); len(got) != 1 || !strings.Contains(got[0], "Clã do Pão aceitou") {
		t.Fatalf("aviso para quem desafiou = %v", got)
	}
}

func TestClaimWarnsTheCaptainOfTheSide(t *testing.T) {
	w := newWorld()
	v := w.publish(KindVagas, 5, 0)
	if err := w.seat("bia", v.ID, ""); err != nil {
		t.Fatal(err)
	}
	if got := w.pub.noticesTo("ana"); len(got) != 1 || !strings.Contains(got[0], "pegou uma vaga") {
		t.Fatalf("aviso para quem publicou = %v", got)
	}
	if len(w.pub.noticesTo("bia")) != 0 {
		t.Fatal("quem pegou não precisa de aviso de si mesmo")
	}
}

func TestPostChannelSetting(t *testing.T) {
	w := newWorld()
	ctx := context.Background()
	if err := w.svc.SetPostChannel(ctx, "caio", "toca", "toca:texto"); err != ErrForbidden {
		t.Fatalf("sem Gerenciar servidor: err = %v", err)
	}
	if err := w.svc.SetPostChannel(ctx, "ana", "toca", "toca:voz"); err != ErrInvalidPostChannel {
		t.Fatalf("canal de voz: err = %v", err)
	}
	if err := w.svc.SetPostChannel(ctx, "ana", "toca", "toca:geral"); err != nil {
		t.Fatal(err)
	}
	s, err := w.svc.Settings(ctx, "ana", "toca")
	if err != nil || s.PostChannelID == nil || *s.PostChannelID != "toca:geral" || !s.Enabled {
		t.Fatalf("configuração = %+v, %v", s, err)
	}
}
