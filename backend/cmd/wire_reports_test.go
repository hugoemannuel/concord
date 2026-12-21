package main

import (
	"context"
	"errors"
	"testing"
	"time"

	"gin-quickstart/backend/internal/memberprofile"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/report"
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
