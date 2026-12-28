package server

import (
	"context"
	"errors"
	"reflect"
	"testing"
	"time"

	"gin-quickstart/backend/internal/permission"

	"github.com/jackc/pgx/v5"
)

type fakeSuspensionStore struct {
	servers   map[string]*Server
	memberIDs map[string][]string
	fail      map[string]error
	events    *[]string
}

func (f *fakeSuspensionStore) FindByID(_ context.Context, id string) (*Server, error) {
	if err := f.fail["FindByID"]; err != nil {
		return nil, err
	}
	srv, ok := f.servers[id]
	if !ok {
		return nil, pgx.ErrNoRows
	}
	cp := *srv
	return &cp, nil
}

func (f *fakeSuspensionStore) Delete(_ context.Context, id string) error {
	if f.events != nil {
		*f.events = append(*f.events, "db:delete")
	}
	if err := f.fail["Delete"]; err != nil {
		return err
	}
	delete(f.servers, id)
	return nil
}

func (f *fakeSuspensionStore) SetSuspended(_ context.Context, serverID, reason string) error {
	if f.events != nil {
		*f.events = append(*f.events, "db:suspend")
	}
	if err := f.fail["SetSuspended"]; err != nil {
		return err
	}
	srv := f.servers[serverID]
	if srv.SuspendedAt == nil {
		now := time.Now().UTC()
		srv.SuspendedAt = &now
	}
	srv.SuspendedReason = reason
	return nil
}

func (f *fakeSuspensionStore) ClearSuspended(_ context.Context, serverID string) error {
	if f.events != nil {
		*f.events = append(*f.events, "db:reactivate")
	}
	if err := f.fail["ClearSuspended"]; err != nil {
		return err
	}
	srv := f.servers[serverID]
	srv.SuspendedAt = nil
	srv.SuspendedReason = ""
	return nil
}

func (f *fakeSuspensionStore) ListMemberIDs(_ context.Context, serverID string) ([]string, error) {
	if err := f.fail["ListMemberIDs"]; err != nil {
		return nil, err
	}
	return f.memberIDs[serverID], nil
}

type fakeUserPub struct {
	events      *[]string
	updates     []UpdateEvent
	userUpdates []UpdateEvent
	updateUsers []string
	deletes     []DeleteEvent
	userDeletes []DeleteEvent
	deleteUsers []string
}

func (p *fakeUserPub) PublishServerUpdate(e UpdateEvent) {
	if p.events != nil {
		*p.events = append(*p.events, "pub:server:update")
	}
	p.updates = append(p.updates, e)
}
func (p *fakeUserPub) PublishServerDelete(e DeleteEvent) {
	if p.events != nil {
		*p.events = append(*p.events, "pub:server:delete")
	}
	p.deletes = append(p.deletes, e)
}
func (p *fakeUserPub) PublishMemberJoin(MemberJoinEvent)    {}
func (p *fakeUserPub) PublishMemberArrived(MemberJoinEvent) {}
func (p *fakeUserPub) PublishMemberLeave(MemberLeaveEvent)  {}
func (p *fakeUserPub) PublishMemberUpdate(MemberJoinEvent)  {}
func (p *fakeUserPub) PublishServerUpdateToUsers(e UpdateEvent, userIDs []string) {
	if p.events != nil {
		*p.events = append(*p.events, "pub:users:update")
	}
	p.userUpdates = append(p.userUpdates, e)
	p.updateUsers = append(p.updateUsers, userIDs...)
}
func (p *fakeUserPub) PublishServerDeleteToUsers(e DeleteEvent, userIDs []string) {
	if p.events != nil {
		*p.events = append(*p.events, "pub:users:delete")
	}
	p.userDeletes = append(p.userDeletes, e)
	p.deleteUsers = append(p.deleteUsers, userIDs...)
}

type fakePermCache struct {
	events *[]string
	ids    []string
}

func (c *fakePermCache) InvalidateServer(id string) {
	if c.events != nil {
		*c.events = append(*c.events, "perms:invalidate")
	}
	c.ids = append(c.ids, id)
}

func TestSuspenderEReativarServidorOrdemEmTempoReal(t *testing.T) {
	ctx := context.Background()
	var events []string
	store := &fakeSuspensionStore{
		servers: map[string]*Server{
			"s1":      {ID: "s1", Name: "Sala", OwnerID: "dono"},
			"oficial": {ID: "oficial", Name: "Salinha", OwnerID: "dono", Official: true},
		},
		memberIDs: map[string][]string{"s1": {"dono", "ana"}},
		fail:      map[string]error{},
		events:    &events,
	}
	pub := &fakeUserPub{events: &events}
	perms := &fakePermCache{events: &events}
	svc := ServerService(nil, pub, nil)
	svc.suspensions = store
	svc.SetSuspensionHooks(perms, func(serverID string) {
		events = append(events, "ws:revalidate:"+serverID)
	})

	// Servidor oficial recusado.
	if _, err := svc.Suspend(ctx, "oficial", "teste"); !errors.Is(err, ErrOfficialServer) {
		t.Fatalf("oficial: %v, quer ErrOfficialServer", err)
	}
	// Servidor inexistente.
	if _, err := svc.Suspend(ctx, "nao-existe", "teste"); !errors.Is(err, ErrServerNotFound) {
		t.Fatalf("inexistente: %v, quer ErrServerNotFound", err)
	}

	// Suspensão respeita a ordem: banco → server:update → invalidar permissões → revalidar WS.
	changed, err := svc.Suspend(ctx, "s1", "conteúdo irregular")
	if err != nil || !changed {
		t.Fatalf("Suspend = %v, %v", changed, err)
	}
	wantOrder := []string{"db:suspend", "pub:server:update", "perms:invalidate", "ws:revalidate:s1"}
	if !reflect.DeepEqual(events, wantOrder) {
		t.Fatalf("ordem = %v, quer %v", events, wantOrder)
	}
	if len(pub.updates) != 1 || pub.updates[0].Server.SuspendedAt == nil || pub.updates[0].Server.SuspendedReason != "conteúdo irregular" {
		t.Fatalf("evento update = %+v", pub.updates)
	}

	// Mesmo motivo: idempotente.
	if changed, err := svc.Suspend(ctx, "s1", "conteúdo irregular"); err != nil || changed {
		t.Fatalf("Suspend repetido = %v, %v", changed, err)
	}

	// Reativar: banco → invalidar permissões → server:update via user:<uid>.
	events = nil
	changed, err = svc.Reactivate(ctx, "s1")
	if err != nil || !changed {
		t.Fatalf("Reactivate = %v, %v", changed, err)
	}
	wantReactivate := []string{"db:reactivate", "perms:invalidate", "pub:users:update"}
	if !reflect.DeepEqual(events, wantReactivate) {
		t.Fatalf("ordem reativar = %v, quer %v", events, wantReactivate)
	}
	if len(pub.userUpdates) != 1 || pub.userUpdates[0].Server.SuspendedAt != nil || pub.userUpdates[0].Server.SuspendedReason != "" {
		t.Fatalf("update reativação = %+v", pub.userUpdates)
	}
	if !reflect.DeepEqual(pub.updateUsers, []string{"dono", "ana"}) {
		t.Fatalf("usuários notificados = %v", pub.updateUsers)
	}

	// Reativar já ativo: idempotente.
	if changed, err := svc.Reactivate(ctx, "s1"); err != nil || changed {
		t.Fatalf("Reactivate já ativo = %v, %v", changed, err)
	}
	if _, err := svc.Reactivate(ctx, "nao-existe"); !errors.Is(err, ErrServerNotFound) {
		t.Fatalf("Reactivate inexistente = %v", err)
	}
}

func TestDeleteServidorSuspensoAvisaMembrosPorUsuario(t *testing.T) {
	ctx := context.Background()
	now := time.Now().UTC()
	store := &fakeSuspensionStore{
		servers: map[string]*Server{
			"susp": {ID: "susp", Name: "Suspenso", OwnerID: "dono", SuspendedAt: &now, SuspendedReason: "motivo"},
			"norm": {ID: "norm", Name: "Normal", OwnerID: "dono"},
		},
		memberIDs: map[string][]string{"susp": {"dono", "ana"}},
		fail:      map[string]error{},
	}
	pub := &fakeUserPub{}
	svc := ServerService(nil, pub, nil)
	svc.suspensions = store

	if err := svc.Delete(ctx, "susp"); err != nil {
		t.Fatalf("Delete suspenso: %v", err)
	}
	if len(pub.deletes) != 1 || len(pub.userDeletes) != 1 || !reflect.DeepEqual(pub.deleteUsers, []string{"dono", "ana"}) {
		t.Fatalf("deletes=%+v userDeletes=%+v users=%v", pub.deletes, pub.userDeletes, pub.deleteUsers)
	}

	if err := svc.Delete(ctx, "norm"); err != nil {
		t.Fatalf("Delete normal: %v", err)
	}
	if len(pub.userDeletes) != 1 {
		t.Fatalf("servidor normal não deveria enviar userDeletes: %+v", pub.userDeletes)
	}
	if err := svc.Delete(ctx, "nao-existe"); err == nil {
		t.Fatal("esperava erro ao apagar inexistente")
	}
}

type fakeEnterStore struct {
	suspended bool
	member    bool
	banned    bool
	err       error
}

func (f fakeEnterStore) IsSuspended(context.Context, string) (bool, error) { return f.suspended, f.err }
func (f fakeEnterStore) IsMember(context.Context, string, string) (bool, error) {
	return f.member, f.err
}
func (f fakeEnterStore) IsBanned(context.Context, string, string) (bool, error) {
	return f.banned, f.err
}

func TestCanEnterECanInviteBloqueiamServidorSuspenso(t *testing.T) {
	ctx := context.Background()
	svc := ServerService(nil, nil, nil)

	svc.enterChecks = fakeEnterStore{suspended: true}
	if err := svc.canEnter(ctx, "s1", "ana"); !errors.Is(err, ErrServerSuspended) {
		t.Fatalf("canEnter suspenso = %v", err)
	}
	if err := svc.checkCanInvite(ctx, "s1", "ana"); !errors.Is(err, ErrServerSuspended) {
		t.Fatalf("checkCanInvite suspenso = %v", err)
	}

	svc.enterChecks = fakeEnterStore{member: true}
	if err := svc.canEnter(ctx, "s1", "ana"); !errors.Is(err, ErrAlreadyMember) {
		t.Fatalf("canEnter membro = %v", err)
	}
	svc.enterChecks = fakeEnterStore{banned: true}
	if err := svc.canEnter(ctx, "s1", "ana"); !errors.Is(err, ErrBanned) {
		t.Fatalf("canEnter banido = %v", err)
	}
	if err := svc.checkCanInvite(ctx, "s1", "ana"); !errors.Is(err, ErrBanned) {
		t.Fatalf("checkCanInvite banido = %v", err)
	}
	svc.enterChecks = fakeEnterStore{}
	if err := svc.canEnter(ctx, "s1", "ana"); err != nil {
		t.Fatalf("canEnter livre = %v", err)
	}
	if err := svc.checkCanInvite(ctx, "s1", "ana"); err != nil {
		t.Fatalf("checkCanInvite livre = %v", err)
	}
	svc.enterChecks = fakeEnterStore{err: errBanco}
	if err := svc.canEnter(ctx, "s1", "ana"); !errors.Is(err, errBanco) {
		t.Fatalf("canEnter erro = %v", err)
	}
	if err := svc.checkCanInvite(ctx, "s1", "ana"); !errors.Is(err, errBanco) {
		t.Fatalf("checkCanInvite erro = %v", err)
	}
}

type fakeInviteRevokeStore struct {
	cleared   bool
	cancelled int64
	clearErr  error
	cancelErr error
}

func (f fakeInviteRevokeStore) ClearInviteCode(context.Context, string) (bool, error) {
	return f.cleared, f.clearErr
}
func (f fakeInviteRevokeStore) CancelPendingInvites(context.Context, string) (int64, error) {
	return f.cancelled, f.cancelErr
}

func TestRevokeServerInvites(t *testing.T) {
	ctx := context.Background()
	svc := ServerService(nil, nil, nil)
	svc.previews.put("CODE1", &InvitePreview{ServerID: "s1"}, nil)
	svc.inviteRevoke = fakeInviteRevokeStore{cleared: true, cancelled: 3}

	cleared, cancelled, err := svc.RevokeServerInvites(ctx, "s1")
	if err != nil || !cleared || cancelled != 3 {
		t.Fatalf("RevokeServerInvites = %v, %d, %v", cleared, cancelled, err)
	}
	if svc.previews.get("CODE1") != nil {
		t.Fatal("cache de prévia deveria ter sido limpo")
	}

	svc.inviteRevoke = fakeInviteRevokeStore{clearErr: errBanco}
	if _, _, err := svc.RevokeServerInvites(ctx, "s1"); !errors.Is(err, errBanco) {
		t.Fatalf("erro em ClearInviteCode: %v", err)
	}
	svc.inviteRevoke = fakeInviteRevokeStore{cancelErr: errBanco}
	if _, _, err := svc.RevokeServerInvites(ctx, "s1"); !errors.Is(err, errBanco) {
		t.Fatalf("erro em CancelPendingInvites: %v", err)
	}
}

type fakeModStore struct{ removed []string }

func (f *fakeModStore) RemoveMember(_ context.Context, _, userID string) error {
	f.removed = append(f.removed, userID)
	return nil
}
func (f *fakeModStore) BanMember(context.Context, string, string, string, *string) error { return nil }
func (f *fakeModStore) Unban(context.Context, string, string) (bool, error)              { return true, nil }
func (f *fakeModStore) ListBans(context.Context, string) ([]Ban, error)                  { return nil, nil }

func TestLeaveContinuaFuncionandoEmServidorSuspenso(t *testing.T) {
	ctx := context.Background()
	snap := permission.NewSnapshot("s1", "dono", permission.DefaultEveryone).
		WithMember("dono").
		WithMember("ana").
		WithSuspended()
	perms := permission.NewService(&permission.StaticStore{Snapshots: map[string]*permission.Snapshot{"s1": snap}})
	store := &fakeModStore{}
	mod := newModeration(store, perms, nil)

	// Membro comum consegue sair do servidor suspenso.
	if err := mod.Leave(ctx, "s1", "ana"); err != nil {
		t.Fatalf("Leave de membro comum em servidor suspenso: %v", err)
	}
	if !reflect.DeepEqual(store.removed, []string{"ana"}) {
		t.Fatalf("removed = %v", store.removed)
	}
	// Dono continua não podendo sair.
	if err := mod.Leave(ctx, "s1", "dono"); !errors.Is(err, ErrOwnerCannotLeave) {
		t.Fatalf("Leave do dono: %v, quer ErrOwnerCannotLeave", err)
	}
	// Não-membro continua levando ErrNotMember.
	if err := mod.Leave(ctx, "s1", "estranho"); !errors.Is(err, permission.ErrNotMember) {
		t.Fatalf("Leave de estranho: %v", err)
	}
	// Kick e Unban bloqueados com ErrServerSuspended.
	if err := mod.Kick(ctx, "s1", "dono", "ana"); !errors.Is(err, permission.ErrServerSuspended) {
		t.Fatalf("Kick em servidor suspenso = %v, quer ErrServerSuspended", err)
	}
	if err := mod.Unban(ctx, "s1", "dono", "ana"); !errors.Is(err, permission.ErrServerSuspended) {
		t.Fatalf("Unban em servidor suspenso = %v, quer ErrServerSuspended", err)
	}
}
