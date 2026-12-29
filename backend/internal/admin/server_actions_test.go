package admin

import (
	"context"
	"errors"
	"reflect"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/server"
)

type fakeServerTargets struct {
	target    ServerTarget
	usernames map[string]string
	err       error
	memberErr error
}

func (f *fakeServerTargets) ServerTarget(context.Context, string) (ServerTarget, error) {
	return f.target, f.err
}

func (f *fakeServerTargets) MemberUsername(_ context.Context, _, userID string) (string, error) {
	if f.memberErr != nil {
		return "", f.memberErr
	}
	return f.usernames[userID], nil
}

type fakeServerOwners struct {
	calls            []string
	changed          bool
	err              error
	transferErr      error
	cleanErr         error
	linksErr         error
	iconOld          string
	removedMedia     []string
	cleanedItems     []string
	renamedTo        string
	suspendReason    string
	transferredTo    string
	codeCleared      bool
	invitesCancelled int64
	linksDeleted     int64
	nameCleared      bool
}

func (f *fakeServerOwners) Suspend(_ context.Context, _, reason string) (bool, error) {
	f.calls = append(f.calls, "suspender")
	f.suspendReason = reason
	return f.changed, f.err
}
func (f *fakeServerOwners) Reactivate(context.Context, string) (bool, error) {
	f.calls = append(f.calls, "reativar")
	return f.changed, f.err
}
func (f *fakeServerOwners) Delete(context.Context, string) error {
	f.calls = append(f.calls, "apagar")
	return f.err
}
func (f *fakeServerOwners) Update(_ context.Context, _, name string, _ *string) (*server.Server, error) {
	f.calls = append(f.calls, "renomear")
	f.renamedTo = name
	return &server.Server{ID: serverID, Name: name}, f.err
}
func (f *fakeServerOwners) SetIcon(context.Context, string, *string) (*server.Server, *string, error) {
	f.calls = append(f.calls, "set_icon")
	old := f.iconOld
	return &server.Server{ID: serverID}, &old, f.err
}
func (f *fakeServerOwners) RevokeServerInvites(context.Context, string) (bool, int64, error) {
	f.calls = append(f.calls, "revogar_convites")
	return f.codeCleared, f.invitesCancelled, f.err
}
func (f *fakeServerOwners) Transfer(_ context.Context, _, _, toID string) (*server.Server, error) {
	f.calls = append(f.calls, "transferir")
	f.transferredTo = toID
	if f.transferErr != nil {
		return nil, f.transferErr
	}
	return &server.Server{ID: serverID, OwnerID: toID}, f.err
}
func (f *fakeServerOwners) AdminClean(_ context.Context, _ string, items []string) (bool, error) {
	f.calls = append(f.calls, "limpar_perfil")
	f.cleanedItems = append([]string(nil), items...)
	if f.cleanErr != nil {
		return false, f.cleanErr
	}
	return f.changed, f.err
}
func (f *fakeServerOwners) RevokeAll(context.Context, string) (int64, bool, error) {
	f.calls = append(f.calls, "revogar_links")
	if f.linksErr != nil {
		return 0, false, f.linksErr
	}
	return f.linksDeleted, f.nameCleared, nil
}
func (f *fakeServerOwners) RemoveMediaURL(url *string) {
	if url != nil {
		f.removedMedia = append(f.removedMedia, *url)
	}
}

func newServerActionsTest(t ServerTarget) (*ServerActions, *fakeServerOwners, *fakeRecorder, *fakeServerTargets) {
	targets := &fakeServerTargets{
		target:    t,
		usernames: map[string]string{anaID: "ana"},
	}
	owners := &fakeServerOwners{changed: true, iconOld: "/old.png"}
	rec := &fakeRecorder{}
	sa := NewServerActions(targets, ServerActionOwners{
		Servers: owners, Ownership: owners, Profiles: owners, InviteLinks: owners, Media: owners,
	}, rec)
	return sa, owners, rec, targets
}

func defaultServerTarget() ServerTarget {
	return ServerTarget{
		ID:            serverID,
		Name:          "Sala Legal",
		OwnerID:       colegaID,
		OwnerUsername: "dono",
		IconURL:       "/old.png",
	}
}

func TestServerActionsSuspenderEReativar(t *testing.T) {
	ctx := context.Background()
	sa, owners, rec, _ := newServerActionsTest(defaultServerTarget())

	// Motivo vazio ou longo demais.
	if _, err := sa.Suspend(ctx, euID, serverID, "   "); !errors.Is(err, ErrInvalid) {
		t.Fatalf("motivo vazio = %v", err)
	}
	if _, err := sa.Suspend(ctx, euID, serverID, strings.Repeat("a", 201)); !errors.Is(err, ErrInvalid) {
		t.Fatalf("motivo longo = %v", err)
	}

	res, err := sa.Suspend(ctx, euID, serverID, "  spam recorrente  ")
	if err != nil || !res.Changed || owners.suspendReason != "spam recorrente" {
		t.Fatalf("Suspend = %+v, %v, reason=%q", res, err, owners.suspendReason)
	}
	if len(rec.entries) != 1 || rec.entries[0].Action != ActionServerSuspend || rec.entries[0].TargetType != TargetServer || rec.entries[0].Detail["motivo"] != "spam recorrente" {
		t.Fatalf("audit suspender = %+v", rec.entries)
	}

	// Sem mudança não audita.
	owners.changed = false
	if res, err := sa.Suspend(ctx, euID, serverID, "spam"); err != nil || res.Changed || len(rec.entries) != 1 {
		t.Fatalf("idempotente = %+v, %v, audit=%d", res, err, len(rec.entries))
	}

	// Reativar.
	owners.changed = true
	res, err = sa.Reactivate(ctx, euID, serverID)
	if err != nil || !res.Changed || len(rec.entries) != 2 || rec.entries[1].Action != ActionServerReactivate {
		t.Fatalf("Reactivate = %+v, %v, audit=%+v", res, err, rec.entries)
	}

	// Servidor oficial bloqueado para suspensão.
	official := defaultServerTarget()
	official.Official = true
	saOff, _, _, _ := newServerActionsTest(official)
	if _, err := saOff.Suspend(ctx, euID, serverID, "motivo"); !errors.Is(err, ErrOfficialServer) {
		t.Fatalf("oficial suspender = %v", err)
	}
}

func TestServerActionsApagar(t *testing.T) {
	ctx := context.Background()
	sa, _, rec, _ := newServerActionsTest(defaultServerTarget())

	if _, err := sa.Delete(ctx, euID, serverID, "Outro Nome", ""); !errors.Is(err, ErrInvalid) {
		t.Fatalf("confirmação errada = %v", err)
	}
	if _, err := sa.Delete(ctx, euID, serverID, "   ", ""); !errors.Is(err, ErrInvalid) {
		t.Fatalf("confirmação vazia = %v", err)
	}
	if _, err := sa.Delete(ctx, euID, serverID, "Sala Legal", strings.Repeat("a", 201)); !errors.Is(err, ErrInvalid) {
		t.Fatalf("motivo longo = %v", err)
	}

	res, err := sa.Delete(ctx, euID, serverID, "  Sala Legal  ", "encerrado")
	if err != nil || !res.Changed {
		t.Fatalf("Delete = %+v, %v", res, err)
	}
	if len(rec.entries) != 1 || rec.entries[0].Action != ActionServerDelete || rec.entries[0].Detail["nome"] != "Sala Legal" || rec.entries[0].Detail["motivo"] != "encerrado" {
		t.Fatalf("audit delete = %+v", rec.entries)
	}

	official := defaultServerTarget()
	official.Official = true
	saOff, _, _, _ := newServerActionsTest(official)
	if _, err := saOff.Delete(ctx, euID, serverID, "Sala Legal", ""); !errors.Is(err, ErrOfficialServer) {
		t.Fatalf("oficial delete = %v", err)
	}
}

func TestServerActionsRenomearELimpar(t *testing.T) {
	ctx := context.Background()
	sa, owners, rec, _ := newServerActionsTest(defaultServerTarget())

	if _, err := sa.Rename(ctx, euID, serverID, "   ", ""); !errors.Is(err, ErrInvalid) {
		t.Fatalf("nome vazio = %v", err)
	}
	// Mesmo nome: sem mudança.
	if res, err := sa.Rename(ctx, euID, serverID, "Sala Legal", ""); err != nil || res.Changed {
		t.Fatalf("mesmo nome = %+v, %v", res, err)
	}
	res, err := sa.Rename(ctx, euID, serverID, "Nova Sala", "ajuste")
	if err != nil || !res.Changed || owners.renamedTo != "Nova Sala" {
		t.Fatalf("Rename = %+v, %v", res, err)
	}
	if rec.entries[0].Action != ActionServerRename || rec.entries[0].Detail["antes"] != "Sala Legal" || rec.entries[0].Detail["depois"] != "Nova Sala" {
		t.Fatalf("audit rename = %+v", rec.entries[0])
	}

	// Limpar: lista vazia, repetido e inválido.
	for _, bad := range [][]string{{}, {"icone", "icone"}, {"invalido"}} {
		if _, err := sa.Clean(ctx, euID, serverID, bad, ""); !errors.Is(err, ErrInvalid) {
			t.Errorf("Clean(%v) = %v, quer ErrInvalid", bad, err)
		}
	}
	res, err = sa.Clean(ctx, euID, serverID, []string{"icone", "descricao", "tag"}, "conteúdo impróprio")
	if err != nil || !res.Changed {
		t.Fatalf("Clean = %+v, %v", res, err)
	}
	if !reflect.DeepEqual(owners.removedMedia, []string{"/old.png"}) || !reflect.DeepEqual(owners.cleanedItems, []string{"descricao", "tag"}) {
		t.Fatalf("media=%v cleaned=%v", owners.removedMedia, owners.cleanedItems)
	}
	if rec.entries[1].Action != ActionServerClean || rec.entries[1].Detail["motivo"] != "conteúdo impróprio" {
		t.Fatalf("audit clean = %+v", rec.entries[1])
	}
}

func TestServerActionsTransferirPosseERevogarConvites(t *testing.T) {
	ctx := context.Background()
	sa, owners, rec, _ := newServerActionsTest(defaultServerTarget())

	if _, err := sa.TransferOwner(ctx, euID, serverID, "nao-uuid", ""); !errors.Is(err, ErrInvalid) {
		t.Fatalf("uuid inválido = %v", err)
	}
	owners.transferErr = server.ErrInvalidNewOwner
	if _, err := sa.TransferOwner(ctx, euID, serverID, anaID, ""); !errors.Is(err, ErrInvalid) {
		t.Fatalf("ErrInvalidNewOwner = %v", err)
	}
	owners.transferErr = nil

	res, err := sa.TransferOwner(ctx, euID, serverID, anaID, "troca")
	if err != nil || !res.Changed || owners.transferredTo != anaID {
		t.Fatalf("TransferOwner = %+v, %v", res, err)
	}
	if rec.entries[0].Action != ActionServerTransfer || rec.entries[0].Detail["de"] != "dono" || rec.entries[0].Detail["para"] != "ana" {
		t.Fatalf("audit transfer = %+v", rec.entries[0])
	}

	official := defaultServerTarget()
	official.Official = true
	saOff, _, _, _ := newServerActionsTest(official)
	if _, err := saOff.TransferOwner(ctx, euID, serverID, anaID, ""); !errors.Is(err, ErrOfficialServer) {
		t.Fatalf("oficial transfer = %v", err)
	}

	// Revogar convites: nada a revogar → changed=false.
	if res, err := sa.RevokeInvites(ctx, euID, serverID, ""); err != nil || res.Changed {
		t.Fatalf("revogar vazio = %+v, %v", res, err)
	}
	owners.codeCleared = true
	owners.invitesCancelled = 2
	owners.linksDeleted = 3
	owners.nameCleared = true
	res, err = sa.RevokeInvites(ctx, euID, serverID, "vazou")
	if err != nil || !res.Changed {
		t.Fatalf("RevokeInvites = %+v, %v", res, err)
	}
	d := rec.entries[1].Detail
	if rec.entries[1].Action != ActionServerRevokeInvites || d["codigo_limpo"] != true || d["links_revogados"] != int64(4) || d["convites_cancelados"] != int64(2) || d["motivo"] != "vazou" {
		t.Fatalf("audit revoke = %+v", rec.entries[1])
	}
}

func TestTranslateServerErr(t *testing.T) {
	if translateServerErr(nil) != nil {
		t.Fatal("nil deve voltar nil")
	}
	if !errors.Is(translateServerErr(server.ErrOfficialServer), ErrOfficialServer) {
		t.Fatal("ErrOfficialServer")
	}
	if !errors.Is(translateServerErr(server.ErrServerNotFound), ErrNotFound) {
		t.Fatal("ErrServerNotFound")
	}
	if !errors.Is(translateServerErr(server.ErrInvalidNewOwner), ErrInvalid) {
		t.Fatal("ErrInvalidNewOwner")
	}
	if !errors.Is(translateServerErr(errBanco), errBanco) {
		t.Fatal("outro erro")
	}
}
