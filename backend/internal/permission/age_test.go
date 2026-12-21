package permission

import (
	"context"
	"errors"
	"testing"
	"time"
)

func adultSnapshot() *Snapshot {
	past, future := time.Now().Add(-time.Hour), time.Now().Add(time.Hour)
	return NewSnapshot("s1", "dono", DefaultEveryone).
		WithRole("admin", 1, Administrator).
		WithMember("dono").WithMember("admin", "admin").WithMember("ana").WithMember("bia").WithMember("caio").
		WithChannel("geral", ChannelText).
		WithChannel("adulto", ChannelText).WithAgeRestricted("adulto").
		WithChannel("adulto-privado", ChannelText, Overwrite{TargetType: TargetRole, TargetID: "everyone", Deny: ViewChannel}).
		WithAgeRestricted("adulto-privado").
		WithAdult("bia", past).
		// Confirmou, mas só vale depois (faz 18 anos, ou acaba a carência da data).
		WithAdult("caio", future)
}

func TestCanal18SoAbreParaQuemConfirmou(t *testing.T) {
	snap := adultSnapshot()
	for user, want := range map[string]bool{"dono": false, "admin": false, "ana": false, "bia": true, "caio": false, "zeca": false} {
		if got := snap.CanView("adulto", user); got != want {
			t.Errorf("%s lê o canal 18+ = %v, quero %v", user, got, want)
		}
		if !want && snap.Channel("adulto", user) != 0 {
			t.Errorf("%s ficou com alguma permissão: %d", user, snap.Channel("adulto", user))
		}
		if member := user != "zeca"; snap.CanList("adulto", user) != member {
			t.Errorf("%s na lista = %v, quero %v", user, !member, member)
		}
	}
	if !snap.CanView("geral", "ana") {
		t.Error("o canal comum não pode pedir idade")
	}
	if visible := snap.VisibleChannels("ana"); visible["adulto"] || !visible["geral"] {
		t.Errorf("visíveis = %v", visible)
	}
}

func TestChannelPermsDizQueFaltaConfirmar(t *testing.T) {
	svc := NewService(&StaticStore{Snapshots: map[string]*Snapshot{"s1": adultSnapshot()}})
	ctx := context.Background()
	if _, err := svc.ChannelPerms(ctx, "adulto", "ana"); !errors.Is(err, ErrAgeRestricted) {
		t.Errorf("ana: %v, quero ErrAgeRestricted", err)
	}
	if err := svc.RequireChannel(ctx, "adulto", "ana", ViewChannel); !errors.Is(err, ErrAgeRestricted) {
		t.Errorf("RequireChannel: %v", err)
	}
	// Canal que a pessoa nem vê: não conta que ele existe (nem que é 18+).
	if perms, err := svc.ChannelPerms(ctx, "adulto-privado", "ana"); err != nil || perms != 0 {
		t.Errorf("privado: %d %v, quero 0 sem erro", perms, err)
	}
	if perms, err := svc.ChannelPerms(ctx, "adulto", "bia"); err != nil || perms&ViewChannel == 0 {
		t.Errorf("bia: %d %v", perms, err)
	}
	if adult, err := svc.ChannelAgeRestricted(ctx, "adulto"); err != nil || !adult {
		t.Errorf("ChannelAgeRestricted = %v %v", adult, err)
	}
	if _, err := svc.ChannelAgeRestricted(ctx, "nao-existe"); err == nil {
		t.Error("canal que não existe deveria dar erro")
	}
	if status, code, ok := HTTPError(ErrAgeRestricted); !ok || status != 403 || code != "age_restricted" {
		t.Errorf("HTTPError = %d %s %v", status, code, ok)
	}
}

// Tópico e post são canais filhos: a trava é a do canal pai.
func TestTopicoDeCanal18SegueOPai(t *testing.T) {
	snap := adultSnapshot().WithTopic("t-adulto", "adulto", false).WithTopic("t-geral", "geral", false).
		WithChannel("forum", ChannelForum).WithAgeRestricted("forum").WithTopic("post", "forum", false)
	for _, id := range []string{"t-adulto", "post"} {
		if snap.CanView(id, "ana") || snap.CanView(id, "dono") || !snap.CanView(id, "bia") {
			t.Errorf("%s: devia abrir só para quem confirmou", id)
		}
		if !snap.IsAgeRestricted(id) || !snap.CanList(id, "ana") {
			t.Errorf("%s: devia ser 18+ como o pai", id)
		}
	}
	if snap.IsAgeRestricted("t-geral") || !snap.CanView("t-geral", "ana") {
		t.Error("tópico de canal comum não pede idade")
	}
	// Criar post usa Granted: também fecha.
	if snap.Granted("forum", "ana") != 0 || snap.Granted("forum", "bia")&SendMessages == 0 {
		t.Error("criar post em fórum 18+ sem confirmar")
	}
	svc := NewService(&StaticStore{Snapshots: map[string]*Snapshot{"s1": snap}})
	if _, err := svc.ChannelPerms(context.Background(), "post", "ana"); !errors.Is(err, ErrAgeRestricted) {
		t.Errorf("ChannelPerms do post: %v", err)
	}
}
