package main

import (
	"context"
	"errors"
	"testing"
	"time"

	"gin-quickstart/backend/internal/memberprofile"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/report"
	"gin-quickstart/backend/internal/richmessage"
	"gin-quickstart/backend/internal/user"

	"github.com/jackc/pgx/v5"
)

func TestWireReportsMappers(t *testing.T) {
	if !errors.Is(notFoundOrErr(pgx.ErrNoRows), report.ErrNotFound) {
		t.Fatal("pgx.ErrNoRows deveria virar ErrNotFound")
	}
	if other := errors.New("boom"); !errors.Is(notFoundOrErr(other), other) {
		t.Fatal("outro erro deveria propagar")
	}
	if ignoreNotMember(memberprofile.ErrNotMember) != nil {
		t.Fatal("ErrNotMember deveria ser ignorado")
	}
	if other := errors.New("db"); !errors.Is(ignoreNotMember(other), other) {
		t.Fatal("erro diferente deveria propagar")
	}

	nick := "Apelido"
	bio := "Bio srv"
	av := "/api/profile-media/a.png"
	gif := "https://gif.example/x.gif"
	msg := &message.Message{
		ID:            "m1",
		AuthorID:      "u1",
		Content:       "oi",
		GifURL:        &gif,
		ForwardedFrom: &message.ForwardedFrom{},
		Author:        &message.Author{Username: "ana", DisplayName: "Ana", AvatarURL: &av},
		Sticker:       &message.StickerPreview{Name: "legal"},
		Poll:          &message.Poll{Question: "Qual?"},
		CreatedAt:     time.Now(),
	}
	md := toMessageData(msg, []report.AttachmentSnapshot{{ID: "att1", Kind: "image"}})
	if md.AuthorName != "Ana" || !md.Forwarded || *md.StickerName != "legal" || *md.PollQuestion != "Qual?" || len(md.Attachments) != 1 {
		t.Fatalf("toMessageData inesperado: %+v", md)
	}

	if _, err := activeUserData(&user.User{ID: "u0", Active: false}); !errors.Is(err, report.ErrNotFound) {
		t.Fatalf("usuário inativo deveria dar ErrNotFound, veio %v", err)
	}
	ud, err := activeUserData(&user.User{
		ID:          "u1",
		Username:    "ana",
		DisplayName: "Ana",
		Active:      true,
		Links:       []user.ProfileLink{{URL: "https://ex.com"}},
	})
	if err != nil || len(ud.Links) != 1 || ud.Links[0] != "https://ex.com" {
		t.Fatalf("activeUserData inesperado: %+v, %v", ud, err)
	}

	ovLinks := []user.ProfileLink{{URL: "https://srv.com"}}
	ms := toMemberSnapshot("s1", &nick, memberprofile.Overrides{Bio: &bio, Links: &ovLinks})
	if *ms.Nickname != "Apelido" || *ms.Bio != "Bio srv" || len(ms.Links) != 1 {
		t.Fatalf("toMemberSnapshot inesperado: %+v", ms)
	}
}

type fakePhrases struct {
	text string
	err  error
}

func (f fakePhrases) Phrase(context.Context, string) (string, error) { return f.text, f.err }

func TestEvidenceLevaAFraseEAFalhaNaoImpedeADenuncia(t *testing.T) {
	ctx := context.Background()
	if got := evidencePhrase(ctx, fakePhrases{text: "frase ruim"}, "u1"); got != "frase ruim" {
		t.Fatalf("frase = %q", got)
	}
	if got := evidencePhrase(ctx, fakePhrases{text: "x", err: errors.New("banco caiu")}, "u1"); got != "" {
		t.Fatalf("na falha segue sem a frase: %q", got)
	}
}

// Canal 18+ sem a idade confirmada: não denuncia (não lê a mensagem) nem vê a
// evidência; sem conseguir ler as permissões, a evidência fica escondida.
func TestReportPermsNoCanal18(t *testing.T) {
	snap := permission.NewSnapshot("s1", "dono", permission.DefaultEveryone).WithMember("ana").WithMember("bia").
		WithChannel("noite", permission.ChannelText).WithAgeRestricted("noite").WithAdult("bia", time.Now().Add(-time.Hour))
	p := reportPerms{svc: permission.NewService(&permission.StaticStore{Snapshots: map[string]*permission.Snapshot{"s1": snap}})}
	ctx := context.Background()
	for who, want := range map[string]bool{"ana": false, "bia": true, "estranho": false} {
		if ok, err := p.CanInChannel(ctx, "s1", "noite", who, permission.ViewChannel); err != nil || ok != want {
			t.Errorf("%s: %v %v, quero %v", who, ok, err, want)
		}
	}
	if _, err := p.CanInChannel(ctx, "s1", "sumiu", "ana", permission.ViewChannel); err == nil {
		t.Error("canal que não existe deveria dar erro")
	}
	if !p.AgeBlocked(ctx, "noite", "ana") || p.AgeBlocked(ctx, "noite", "bia") || p.AgeBlocked(ctx, "sumiu", "ana") {
		t.Error("AgeBlocked: só quem não confirmou; canal apagado não tem mais marca")
	}
	if ok, err := p.HasServerPerm(ctx, "s1", "ana", permission.ViewChannel); err != nil || !ok {
		t.Errorf("HasServerPerm: %v %v", ok, err)
	}
}

// A denúncia guarda também o que o embed de um bot dizia.
func TestReportedText(t *testing.T) {
	embeds := message.Rich{Embeds: []richmessage.Embed{{Title: "Ganhe", Fields: []richmessage.Field{{Name: "a", Value: "b"}}}}}
	fallback := embeds
	fallback.ContentIsFallback = true
	cases := []struct {
		msg  message.Message
		want string
	}{
		{message.Message{Content: "oi"}, "oi"},
		{message.Message{Content: "oi", Rich: embeds}, "oi\nGanhe\na\nb"},
		{message.Message{Content: "Ganhe", Rich: fallback}, "Ganhe\na\nb"},
	}
	for _, c := range cases {
		if got := reportedText(&c.msg); got != c.want {
			t.Errorf("reportedText = %q, quer %q", got, c.want)
		}
	}
}
