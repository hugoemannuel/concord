package call

import (
	"context"
	"errors"
	"testing"

	"gin-quickstart/backend/internal/permission"
)

func TestQuemNaoAceitouAsRegrasNaoEntraNaCall(t *testing.T) {
	snap := voiceSnapshot().WithUnaccepted("ana").WithUnaccepted("dono")
	svc, media, _ := newVoiceService(snap)
	svc.SetPermissions(permission.NewService(&permission.StaticStore{Snapshots: map[string]*permission.Snapshot{"srv-1": snap}}))
	ctx := context.Background()

	err := svc.requireConnect(ctx, "geral", "ana")
	if !errors.Is(err, ErrRulesPending) || !errors.Is(err, ErrNoConnect) || err.Error() != permission.ErrRulesPending.Error() {
		t.Fatalf("sem o aceite: err = %v; quer ErrRulesPending (que também é ErrNoConnect)", err)
	}
	if err := svc.requireConnect(ctx, "vip-voz", "mod2"); errors.Is(err, ErrRulesPending) || !errors.Is(err, ErrNoConnect) {
		t.Errorf("sem CONNECT por outro motivo: %v", err)
	}
	if err := svc.requireConnect(ctx, "geral", "dono"); err != nil {
		t.Errorf("o dono entra sempre: %v", err)
	}

	// Pedir novo aceite tira da call quem ainda não aceitou.
	putInCall(svc, "c1", "geral", "ana", "vip")
	svc.RevalidateServer(ctx, "srv-1")
	if svc.IsParticipant("c1", "ana") || !svc.IsParticipant("c1", "vip") || len(media.removed) != 1 {
		t.Errorf("na call ficou ana=%v vip=%v; tirados = %v", svc.IsParticipant("c1", "ana"), svc.IsParticipant("c1", "vip"), media.removed)
	}
}
