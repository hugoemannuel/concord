package joinrequest

import (
	"context"
	"errors"
	"testing"
	"time"

	"gin-quickstart/backend/internal/server"
)

// fakeStore guarda os pedidos em memória, com as mesmas regras do Repository.
type fakeStore struct {
	reqs       map[string]*Request
	declinedAt map[string]time.Time // serverID+userID
	next       int
}

func newFakeStore() *fakeStore {
	return &fakeStore{reqs: map[string]*Request{}, declinedAt: map[string]time.Time{}}
}

func (f *fakeStore) FindPending(_ context.Context, serverID, userID string) (*Request, error) {
	for _, r := range f.reqs {
		if r.ServerID == serverID && r.UserID == userID && r.Status == statusPending {
			return r, nil
		}
	}
	return nil, nil
}

func (f *fakeStore) LastDeclinedAt(_ context.Context, serverID, userID string) (*time.Time, error) {
	if at, ok := f.declinedAt[serverID+userID]; ok {
		return &at, nil
	}
	return nil, nil
}

func (f *fakeStore) Create(ctx context.Context, serverID, userID string) (*Request, error) {
	if r, _ := f.FindPending(ctx, serverID, userID); r != nil {
		return r, nil
	}
	f.next++
	r := &Request{ID: string(rune('0' + f.next)), ServerID: serverID, UserID: userID, Status: statusPending}
	f.reqs[r.ID] = r
	return r, nil
}

func (f *fakeStore) Cancel(ctx context.Context, serverID, userID string) (bool, error) {
	r, _ := f.FindPending(ctx, serverID, userID)
	if r == nil {
		return false, nil
	}
	r.Status = statusCancelled
	return true, nil
}

func (f *fakeStore) ListPending(_ context.Context, serverID string) ([]Pending, error) {
	var out []Pending // nil quando vazio, como o pgx
	for _, r := range f.reqs {
		if r.ServerID == serverID && r.Status == statusPending {
			out = append(out, Pending{ID: r.ID, UserID: r.UserID})
		}
	}
	return out, nil
}

func (f *fakeStore) FindByID(_ context.Context, id string) (*Request, error) {
	if r, ok := f.reqs[id]; ok {
		return r, nil
	}
	return nil, ErrNotFound
}

func (f *fakeStore) Resolve(_ context.Context, id, status, _ string) (bool, error) {
	r, ok := f.reqs[id]
	if !ok || r.Status != statusPending {
		return false, nil
	}
	r.Status = status
	return true, nil
}

func (f *fakeStore) Reopen(_ context.Context, id string) error {
	if r := f.reqs[id]; r.Status == statusApproved {
		r.Status = statusPending
	}
	return nil
}

func (f *fakeStore) Decline(_ context.Context, id, _ string) error {
	f.reqs[id].Status = statusDeclined
	return nil
}

type fakeServers struct {
	members  map[string]bool // userID
	banned   map[string]bool
	admitErr error
	admitted []string
}

func (f *fakeServers) IsMember(_ context.Context, _, userID string) (bool, error) {
	return f.members[userID], nil
}

func (f *fakeServers) IsBanned(_ context.Context, _, userID string) (bool, error) {
	return f.banned[userID], nil
}

func (f *fakeServers) Admit(_ context.Context, _, userID string) error {
	if f.admitErr != nil {
		return f.admitErr
	}
	f.admitted = append(f.admitted, userID)
	return nil
}

type fakeListing struct{ listed map[string]bool }

func (f *fakeListing) Listed(_ context.Context, serverID string) (bool, error) {
	return f.listed[serverID], nil
}

type resolved struct {
	userID, serverID string
	approved         bool
}

type fakePub struct {
	changed  []string
	resolved []resolved
}

func (f *fakePub) PublishJoinRequestsChanged(serverID string) {
	f.changed = append(f.changed, serverID)
}
func (f *fakePub) PublishJoinRequestResolved(userID, serverID string, approved bool) {
	f.resolved = append(f.resolved, resolved{userID, serverID, approved})
}

var now0 = time.Date(2026, 12, 13, 12, 0, 0, 0, time.UTC)

type fixture struct {
	svc     *Service
	store   *fakeStore
	servers *fakeServers
	listing *fakeListing
	pub     *fakePub
}

func setup() fixture {
	f := fixture{
		store:   newFakeStore(),
		servers: &fakeServers{members: map[string]bool{}, banned: map[string]bool{}},
		listing: &fakeListing{listed: map[string]bool{"srv": true, srvID: true}},
		pub:     &fakePub{},
	}
	f.svc = NewService(f.store, f.servers, f.servers, f.listing, f.pub)
	f.svc.now = func() time.Time { return now0 }
	return f
}

var ctx = context.Background()

func TestStatus(t *testing.T) {
	f := setup()
	f.servers.members["membro"] = true
	f.servers.banned["banido"] = true
	f.store.Create(ctx, "srv", "pendente")
	f.store.declinedAt["srv"+"recusado"] = now0.Add(-time.Hour)
	f.store.declinedAt["srv"+"antigo"] = now0.Add(-25 * time.Hour)

	cases := []struct {
		server, user string
		want         State
	}{
		{"srv", "membro", StateMember},
		{"srv", "banido", StateBanned},
		{"srv", "pendente", StatePending},
		{"srv", "recusado", StateDeclined},
		{"srv", "antigo", StateNone},
		{"srv", "novo", StateNone},
		{"oculto", "novo", StateUnavailable},
	}
	for _, c := range cases {
		got, err := f.svc.Status(ctx, c.server, c.user)
		if err != nil || got.State != c.want {
			t.Errorf("Status(%s, %s) = %+v, %v; quer %s", c.server, c.user, got, err, c.want)
		}
	}
	got, _ := f.svc.Status(ctx, "srv", "recusado")
	if want := now0.Add(23 * time.Hour); got.RetryAt == nil || !got.RetryAt.Equal(want) {
		t.Errorf("RetryAt = %v, quer %v", got.RetryAt, want)
	}
}

func TestRequestAbrePedidoEAvisa(t *testing.T) {
	f := setup()
	got, err := f.svc.Request(ctx, "srv", "novo")
	if err != nil || got.State != StatePending {
		t.Fatalf("Request = %+v, %v", got, err)
	}
	if len(f.pub.changed) != 1 || f.pub.changed[0] != "srv" {
		t.Fatalf("avisos = %v, quer [srv]", f.pub.changed)
	}
	// Pedir de novo devolve o mesmo pendente, sem novo aviso.
	if got, err := f.svc.Request(ctx, "srv", "novo"); err != nil || got.State != StatePending || len(f.pub.changed) != 1 {
		t.Fatalf("pedir de novo = %+v, %v, avisos %d", got, err, len(f.pub.changed))
	}
}

func TestRequestRecusas(t *testing.T) {
	f := setup()
	f.servers.members["membro"] = true
	f.servers.banned["banido"] = true
	f.store.declinedAt["srv"+"recusado"] = now0.Add(-time.Hour)
	cases := []struct {
		server, user string
		want         error
	}{
		{"srv", "membro", ErrAlreadyMember},
		{"srv", "banido", ErrBanned},
		{"srv", "recusado", ErrCooldown},
		{"oculto", "novo", ErrNotListed},
	}
	for _, c := range cases {
		if _, err := f.svc.Request(ctx, c.server, c.user); !errors.Is(err, c.want) {
			t.Errorf("Request(%s, %s) err = %v, quer %v", c.server, c.user, err, c.want)
		}
	}
	if len(f.pub.changed) != 0 {
		t.Fatalf("recusa não avisa: %v", f.pub.changed)
	}
}

func TestCancel(t *testing.T) {
	f := setup()
	f.svc.Request(ctx, "srv", "novo")
	if err := f.svc.Cancel(ctx, "srv", "novo"); err != nil {
		t.Fatal(err)
	}
	if st, _ := f.svc.Status(ctx, "srv", "novo"); st.State != StateNone {
		t.Fatalf("depois de cancelar: %s", st.State)
	}
	if len(f.pub.changed) != 2 {
		t.Fatalf("cancelar avisa a administração: %v", f.pub.changed)
	}
	if err := f.svc.Cancel(ctx, "srv", "novo"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("cancelar sem pedido: err = %v", err)
	}
}

func TestApprove(t *testing.T) {
	f := setup()
	f.svc.Request(ctx, "srv", "novo")
	id := f.store.next
	reqID := string(rune('0' + id))
	if err := f.svc.Approve(ctx, "srv", reqID, "admin"); err != nil {
		t.Fatal(err)
	}
	if len(f.servers.admitted) != 1 || f.servers.admitted[0] != "novo" {
		t.Fatalf("admitidos = %v", f.servers.admitted)
	}
	if len(f.pub.resolved) != 1 || f.pub.resolved[0] != (resolved{"novo", "srv", true}) {
		t.Fatalf("aviso a quem pediu = %+v", f.pub.resolved)
	}
	// Segundo admin aprovando o mesmo pedido: não entra de novo.
	if err := f.svc.Approve(ctx, "srv", reqID, "outro"); !errors.Is(err, ErrNotPending) {
		t.Fatalf("aprovar de novo: err = %v", err)
	}
	if len(f.servers.admitted) != 1 {
		t.Fatalf("admitiu duas vezes: %v", f.servers.admitted)
	}
}

func TestApprovePedidoDeOutroServidor(t *testing.T) {
	f := setup()
	f.svc.Request(ctx, "srv", "novo")
	if err := f.svc.Approve(ctx, "outro", "1", "admin"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("err = %v, quer ErrNotFound", err)
	}
	if err := f.svc.Approve(ctx, "srv", "9", "admin"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("inexistente: err = %v, quer ErrNotFound", err)
	}
}

func TestApproveBanidoDepoisDePedir(t *testing.T) {
	f := setup()
	f.svc.Request(ctx, "srv", "novo")
	f.servers.admitErr = server.ErrBanned
	if err := f.svc.Approve(ctx, "srv", "1", "admin"); !errors.Is(err, ErrBanned) {
		t.Fatalf("err = %v, quer ErrBanned", err)
	}
	if got := f.store.reqs["1"].Status; got != statusDeclined {
		t.Fatalf("pedido = %s, quer declined", got)
	}
}

func TestApproveQueFalhaVoltaParaPendente(t *testing.T) {
	f := setup()
	f.svc.Request(ctx, "srv", "novo")
	f.pub.changed = nil
	f.servers.admitErr = errors.New("banco caiu")
	if err := f.svc.Approve(ctx, "srv", "1", "admin"); err == nil {
		t.Fatal("quer o erro do Admit")
	}
	// A pessoa não entrou: o pedido volta para a lista, e os admins sabem.
	if got := f.store.reqs["1"].Status; got != statusPending {
		t.Fatalf("pedido = %s, quer pending", got)
	}
	if len(f.pub.changed) != 1 || len(f.pub.resolved) != 0 {
		t.Fatalf("avisos = %v / %v, quer só a lista", f.pub.changed, f.pub.resolved)
	}
}

func TestApproveQuemJaEntrouPorConvite(t *testing.T) {
	f := setup()
	f.svc.Request(ctx, "srv", "novo")
	f.servers.admitErr = server.ErrAlreadyMember
	if err := f.svc.Approve(ctx, "srv", "1", "admin"); err != nil {
		t.Fatalf("err = %v, quer nil", err)
	}
	if got := f.store.reqs["1"].Status; got != statusApproved {
		t.Fatalf("pedido = %s, quer approved", got)
	}
}

func TestApproveServidorQueSaiuDoRank(t *testing.T) {
	f := setup()
	f.svc.Request(ctx, "srv", "novo")
	f.listing.listed["srv"] = false
	if err := f.svc.Approve(ctx, "srv", "1", "admin"); err != nil {
		t.Fatalf("pendente continua aprovável: %v", err)
	}
	if _, err := f.svc.Request(ctx, "srv", "outra"); !errors.Is(err, ErrNotListed) {
		t.Fatalf("pedido novo: err = %v, quer ErrNotListed", err)
	}
}

func TestDecline(t *testing.T) {
	f := setup()
	f.svc.Request(ctx, "srv", "novo")
	if err := f.svc.Decline(ctx, "srv", "1", "admin"); err != nil {
		t.Fatal(err)
	}
	if len(f.servers.admitted) != 0 || f.pub.resolved[0] != (resolved{"novo", "srv", false}) {
		t.Fatalf("admitidos %v, avisos %+v", f.servers.admitted, f.pub.resolved)
	}
	if err := f.svc.Decline(ctx, "srv", "1", "admin"); !errors.Is(err, ErrNotPending) {
		t.Fatalf("recusar de novo: err = %v", err)
	}
}

func TestListPending(t *testing.T) {
	f := setup()
	f.svc.Request(ctx, "srv", "a")
	f.svc.Request(ctx, "srv", "b")
	got, err := f.svc.ListPending(ctx, "srv")
	if err != nil || len(got) != 2 {
		t.Fatalf("pendentes = %+v, %v", got, err)
	}
}
