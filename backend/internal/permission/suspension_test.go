package permission

import (
	"context"
	"errors"
	"net/http"
	"testing"
)

func TestSnapshotServidorSuspensoBloqueiaAcesso(t *testing.T) {
	snap := NewSnapshot("s1", "dono", DefaultEveryone).
		WithMember("dono").
		WithMember("ana").
		WithChannel("c1", ChannelText).
		WithSuspended()

	for _, uid := range []string{"dono", "ana", "estranho"} {
		if snap.IsMember(uid) {
			t.Errorf("IsMember(%s) = true, quer false em servidor suspenso", uid)
		}
		if got := snap.Server(uid); got != 0 {
			t.Errorf("Server(%s) = %d, quer 0", uid, got)
		}
		if got := snap.Listed("c1", uid); got != 0 {
			t.Errorf("Listed(c1, %s) = %d, quer 0", uid, got)
		}
		if snap.CanView("c1", uid) {
			t.Errorf("CanView(c1, %s) = true, quer false", uid)
		}
		if visible := snap.VisibleChannels(uid); len(visible) != 0 {
			t.Errorf("VisibleChannels(%s) = %v, quer vazio", uid, visible)
		}
	}
}

func TestServiceServidorSuspensoDevolveErrServerSuspended(t *testing.T) {
	snap := NewSnapshot("s1", "dono", DefaultEveryone).
		WithMember("dono").
		WithMember("ana").
		WithChannel("c1", ChannelText).
		WithChannel("c18", ChannelText).
		WithSuspended()
	ch := snap.Channels["c18"]
	ch.AgeRestricted = true
	snap.Channels["c18"] = ch

	svc := NewService(&StaticStore{Snapshots: map[string]*Snapshot{"s1": snap}})
	ctx := context.Background()

	for _, uid := range []string{"dono", "ana", "estranho"} {
		if _, err := svc.ServerPerms(ctx, "s1", uid); !errors.Is(err, ErrServerSuspended) {
			t.Errorf("ServerPerms(%s) = %v, quer ErrServerSuspended", uid, err)
		}
		if _, err := svc.ChannelPerms(ctx, "c1", uid); !errors.Is(err, ErrServerSuspended) {
			t.Errorf("ChannelPerms(c1, %s) = %v, quer ErrServerSuspended", uid, err)
		}
		if _, err := svc.ChannelPerms(ctx, "c18", uid); !errors.Is(err, ErrServerSuspended) {
			t.Errorf("ChannelPerms(c18, %s) = %v, quer ErrServerSuspended antes de AgeError", uid, err)
		}
		if err := svc.Require(ctx, "s1", uid, ViewChannel); !errors.Is(err, ErrServerSuspended) {
			t.Errorf("Require(%s) = %v, quer ErrServerSuspended", uid, err)
		}
		if err := svc.RequireChannel(ctx, "c1", uid, ViewChannel); !errors.Is(err, ErrServerSuspended) {
			t.Errorf("RequireChannel(c1, %s) = %v, quer ErrServerSuspended", uid, err)
		}
		if err := svc.RequireChannel(ctx, "c18", uid, ViewChannel); !errors.Is(err, ErrServerSuspended) {
			t.Errorf("RequireChannel(c18, %s) = %v, quer ErrServerSuspended antes de AgeError", uid, err)
		}
		if err := svc.ChannelRefusal(ctx, "c1", uid); !errors.Is(err, ErrServerSuspended) {
			t.Errorf("ChannelRefusal(c1, %s) = %v, quer ErrServerSuspended", uid, err)
		}
	}
}

func TestHTTPErrorServidorSuspenso(t *testing.T) {
	if !errors.Is(ErrServerSuspended, ErrMissingPermission) {
		t.Fatal("ErrServerSuspended deve embrulhar ErrMissingPermission")
	}
	if ErrServerSuspended.Error() != "Este servidor foi suspenso pela equipe da Salinha." {
		t.Fatalf("mensagem = %q", ErrServerSuspended.Error())
	}
	status, code, ok := HTTPError(ErrServerSuspended)
	if !ok || status != http.StatusForbidden || code != "server_suspended" {
		t.Fatalf("HTTPError(ErrServerSuspended) = (%d, %q, %v), quer (403, server_suspended, true)", status, code, ok)
	}
}
