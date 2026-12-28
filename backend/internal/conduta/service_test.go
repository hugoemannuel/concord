package conduta

import (
	"context"
	"errors"
	"slices"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/permission"
)

type fakeStore struct {
	created   []NewRecord
	records   map[string]*Record
	owners    map[string]*ProofOwner
	deleted   []string
	hidden    []string
	history   []HistoryEntry
	server    []ServerRecord
	counts    map[string]int
	createErr error
}

func newFakeStore() *fakeStore {
	return &fakeStore{records: map[string]*Record{}, owners: map[string]*ProofOwner{}}
}

func (f *fakeStore) Create(_ context.Context, r NewRecord) (string, error) {
	if f.createErr != nil {
		return "", f.createErr
	}
	f.created = append(f.created, r)
	return "rec-new", nil
}

func (f *fakeStore) ListByServer(_ context.Context, _ string, _ int) ([]ServerRecord, error) {
	return f.server, nil
}

func (f *fakeStore) ListVisibleByUser(_ context.Context, _ string, _ int) ([]HistoryEntry, error) {
	return f.history, nil
}

func (f *fakeStore) CountVisible(_ context.Context, _ []string) (map[string]int, error) {
	return f.counts, nil
}

func (f *fakeStore) Find(_ context.Context, id string) (*Record, error) {
	if r, ok := f.records[id]; ok {
		return r, nil
	}
	return nil, ErrNotFound
}

func (f *fakeStore) Delete(_ context.Context, id string) error {
	f.deleted = append(f.deleted, id)
	return nil
}

func (f *fakeStore) Hide(_ context.Context, id, _ string) (bool, error) {
	if _, ok := f.records[id]; !ok {
		return false, nil
	}
	f.hidden = append(f.hidden, id)
	return true, nil
}

func (f *fakeStore) ProofOwner(_ context.Context, id string) (*ProofOwner, error) {
	if o, ok := f.owners[id]; ok {
		return o, nil
	}
	return nil, ErrNotFound
}

// fakePerms: as permissões de cada pessoa em cada servidor ("servidor/pessoa").
type fakePerms map[string]int64

func (f fakePerms) ServerPerms(_ context.Context, serverID, userID string) (int64, error) {
	p, ok := f[serverID+"/"+userID]
	if !ok {
		return 0, permission.ErrNotMember
	}
	return p, nil
}

type fakeModerator struct {
	bans, kicks []string
	err         error
}

func (f *fakeModerator) Ban(_ context.Context, serverID, actorID, targetID, reason string) error {
	f.bans = append(f.bans, serverID+"/"+actorID+"/"+targetID+"/"+reason)
	return f.err
}

func (f *fakeModerator) Kick(_ context.Context, serverID, actorID, targetID string) error {
	f.kicks = append(f.kicks, serverID+"/"+actorID+"/"+targetID)
	return f.err
}

// fakeRequests: pedidos pendentes ("servidor/pessoa") e o dono de cada pedido.
type fakeRequests struct {
	pending map[string]bool
	byID    map[string]string // requestID → "servidor/pessoa"
}

func (f fakeRequests) PendingRequester(_ context.Context, serverID, requestID string) (string, bool, error) {
	key, ok := f.byID[requestID]
	if !ok || !strings.HasPrefix(key, serverID+"/") || !f.pending[key] {
		return "", false, nil
	}
	return strings.TrimPrefix(key, serverID+"/"), true, nil
}

func (f fakeRequests) HasPending(_ context.Context, serverID, userID string) (bool, error) {
	return f.pending[serverID+"/"+userID], nil
}

type fakeFiles struct{ removed []string }

func (f *fakeFiles) Remove(id string) error {
	f.removed = append(f.removed, id)
	return nil
}

type env struct {
	svc   *Service
	store *fakeStore
	mod   *fakeModerator
	files *fakeFiles
}

func newEnv(perms fakePerms, requests fakeRequests) env {
	e := env{store: newFakeStore(), mod: &fakeModerator{}, files: &fakeFiles{}}
	e.svc = NewService(e.store, perms, e.mod, requests, e.files)
	return e
}

func goodReport(action string) Report {
	return Report{ServerID: "s1", ActorID: "mod", TargetID: "alvo", Action: action, Reason: "  xingou todo mundo  ", ProofIDs: []string{"p1", "p2"}}
}

// comAlvo: "alvo" é membro de s1 (o registro exige que seja, ADR 0100).
var comAlvo = fakePerms{"s1/alvo": permission.SendMessages}

func TestRegisterBaneEGravaORegistro(t *testing.T) {
	e := newEnv(comAlvo, fakeRequests{})
	id, err := e.svc.Register(context.Background(), goodReport(ActionBan))
	if err != nil || id != "rec-new" {
		t.Fatalf("Register = %q, %v", id, err)
	}
	if want := []string{"s1/mod/alvo/xingou todo mundo"}; !slices.Equal(e.mod.bans, want) {
		t.Errorf("bans = %v, quer %v", e.mod.bans, want)
	}
	want := NewRecord{UserID: "alvo", ServerID: "s1", Action: ActionBan, Reason: "xingou todo mundo", CreatedBy: "mod", ProofIDs: []string{"p1", "p2"}}
	if len(e.store.created) != 1 || !equalRecord(e.store.created[0], want) {
		t.Errorf("gravado = %+v, quer %+v", e.store.created, want)
	}
}

func equalRecord(a, b NewRecord) bool {
	return a.UserID == b.UserID && a.ServerID == b.ServerID && a.Action == b.Action &&
		a.Reason == b.Reason && a.CreatedBy == b.CreatedBy && slices.Equal(a.ProofIDs, b.ProofIDs)
}

func TestRegisterExpulsa(t *testing.T) {
	e := newEnv(comAlvo, fakeRequests{})
	if _, err := e.svc.Register(context.Background(), goodReport(ActionKick)); err != nil {
		t.Fatal(err)
	}
	if len(e.mod.kicks) != 1 || len(e.mod.bans) != 0 || len(e.store.created) != 1 {
		t.Errorf("kicks = %v, bans = %v, gravados = %d", e.mod.kicks, e.mod.bans, len(e.store.created))
	}
}

func TestRegisterRecusaPedidoInvalidoSemModerar(t *testing.T) {
	five := []string{"a", "b", "c", "d", "e"}
	cases := []struct {
		name string
		edit func(*Report)
		want error
	}{
		{"ação desconhecida", func(r *Report) { r.Action = "mute" }, ErrInvalidAction},
		{"motivo vazio", func(r *Report) { r.Reason = "   " }, ErrReasonMissing},
		{"motivo longo", func(r *Report) { r.Reason = strings.Repeat("é", MaxReason+1) }, ErrReasonTooLong},
		{"sem prova", func(r *Report) { r.ProofIDs = nil }, ErrNoProof},
		{"provas demais", func(r *Report) { r.ProofIDs = five }, ErrTooManyProofs},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			e := newEnv(comAlvo, fakeRequests{})
			r := goodReport(ActionBan)
			tc.edit(&r)
			if _, err := e.svc.Register(context.Background(), r); !errors.Is(err, tc.want) {
				t.Fatalf("err = %v, quer %v", err, tc.want)
			}
			if len(e.mod.bans)+len(e.mod.kicks)+len(e.store.created) != 0 {
				t.Error("pedido inválido não pode banir, expulsar nem gravar")
			}
		})
	}
}

func TestRegisterMotivoNoLimiteContaCaracteres(t *testing.T) {
	e := newEnv(comAlvo, fakeRequests{})
	r := goodReport(ActionBan)
	r.Reason = strings.Repeat("é", MaxReason)
	if _, err := e.svc.Register(context.Background(), r); err != nil {
		t.Fatalf("512 caracteres (mais bytes) devia passar: %v", err)
	}
}

func TestRegisterModeracaoRecusadaNaoGrava(t *testing.T) {
	e := newEnv(comAlvo, fakeRequests{})
	e.mod.err = errors.New("hierarquia")
	if _, err := e.svc.Register(context.Background(), goodReport(ActionBan)); !errors.Is(err, e.mod.err) {
		t.Fatalf("err = %v", err)
	}
	if len(e.store.created) != 0 {
		t.Error("sem banimento não há registro")
	}
}

// Regressão (revisão): sem isso, qualquer dono de servidor registrava quem nunca
// esteve lá, ou repetia o banimento para multiplicar os registros.
func TestRegisterSoParaQuemEMembroAgora(t *testing.T) {
	e := newEnv(fakePerms{}, fakeRequests{})
	if _, err := e.svc.Register(context.Background(), goodReport(ActionBan)); !errors.Is(err, ErrTargetNotMember) {
		t.Fatalf("err = %v, quer ErrTargetNotMember", err)
	}
	if len(e.mod.bans)+len(e.store.created) != 0 {
		t.Error("quem não é membro não é banido nem registrado por aqui")
	}
}

func TestRegisterGravacaoFalhaDepoisDaModeracao(t *testing.T) {
	e := newEnv(comAlvo, fakeRequests{})
	e.store.createErr = errors.New("banco fora")
	_, err := e.svc.Register(context.Background(), goodReport(ActionBan))
	if !errors.Is(err, ErrRecordNotSaved) || len(e.mod.bans) != 1 {
		t.Fatalf("err = %v, bans = %v; quer ErrRecordNotSaved depois do banimento", err, e.mod.bans)
	}
}

func TestCanReportConfereAPermissaoDaAcao(t *testing.T) {
	perms := fakePerms{"s1/banidor": permission.BanMembers, "s1/expulsador": permission.KickMembers}
	e := newEnv(perms, fakeRequests{})
	ctx := context.Background()
	cases := []struct {
		actor, action string
		want          error
	}{
		{"banidor", ActionBan, nil},
		{"banidor", ActionKick, permission.ErrMissingPermission},
		{"expulsador", ActionKick, nil},
		{"expulsador", ActionBan, permission.ErrMissingPermission},
		{"estranho", ActionBan, permission.ErrNotMember},
		{"banidor", "mute", ErrInvalidAction},
	}
	for _, tc := range cases {
		if err := e.svc.CanReport(ctx, "s1", tc.actor, tc.action); !errors.Is(err, tc.want) {
			t.Errorf("%s/%s: err = %v, quer %v", tc.actor, tc.action, err, tc.want)
		}
	}
}

func TestServerRecordsPedeBanirOuExpulsar(t *testing.T) {
	perms := fakePerms{"s1/expulsador": permission.KickMembers, "s1/membro": permission.SendMessages}
	e := newEnv(perms, fakeRequests{})
	e.store.server = []ServerRecord{{ID: "r1"}}
	got, err := e.svc.ServerRecords(context.Background(), "s1", "expulsador")
	if err != nil || len(got) != 1 {
		t.Fatalf("expulsador: %v, %v", got, err)
	}
	if _, err := e.svc.ServerRecords(context.Background(), "s1", "membro"); !errors.Is(err, permission.ErrMissingPermission) {
		t.Fatalf("membro comum: err = %v", err)
	}
}

func TestWithdrawApagaRegistroEImagens(t *testing.T) {
	perms := fakePerms{"s1/banidor": permission.BanMembers, "s1/expulsador": permission.KickMembers, "s2/banidor": permission.BanMembers}
	e := newEnv(perms, fakeRequests{})
	e.store.records["r1"] = &Record{ID: "r1", ServerID: "s1", Action: ActionBan, ProofIDs: []string{"p1", "p2"}}
	ctx := context.Background()

	if err := e.svc.Withdraw(ctx, "s2", "banidor", "r1"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("registro de outro servidor: err = %v", err)
	}
	perms["s1/membro"] = permission.SendMessages
	if err := e.svc.Withdraw(ctx, "s1", "membro", "r1"); !errors.Is(err, permission.ErrMissingPermission) {
		t.Fatalf("retirar sem moderar: err = %v", err)
	}
	if len(e.store.deleted) != 0 {
		t.Fatal("recusado não apaga")
	}
	// Quem só expulsa também retira (a lista é de quem bane ou expulsa).
	if err := e.svc.Withdraw(ctx, "s1", "expulsador", "r1"); err != nil {
		t.Fatal(err)
	}
	if !slices.Equal(e.store.deleted, []string{"r1"}) || !slices.Equal(e.files.removed, []string{"p1", "p2"}) {
		t.Errorf("apagados = %v, arquivos = %v", e.store.deleted, e.files.removed)
	}
	if err := e.svc.Withdraw(ctx, "s1", "banidor", "nada"); !errors.Is(err, ErrNotFound) {
		t.Errorf("registro inexistente: err = %v", err)
	}
}

func TestRequestHistorySoComPedidoPendente(t *testing.T) {
	perms := fakePerms{"s2/admin": permission.Administrator, "s2/gerente": permission.ManageServer, "s2/mod": permission.BanMembers}
	requests := fakeRequests{
		pending: map[string]bool{"s2/pessoa": true},
		byID:    map[string]string{"req1": "s2/pessoa", "req-velho": "s2/outra", "req-de-s3": "s3/pessoa"},
	}
	e := newEnv(perms, requests)
	e.store.history = []HistoryEntry{{ID: "r1", ServerName: "Turma"}}
	ctx := context.Background()

	got, err := e.svc.RequestHistory(ctx, "s2", "admin", "req1")
	if err != nil || len(got) != 1 {
		t.Fatalf("pedido pendente: %v, %v", got, err)
	}
	for _, actor := range []string{"gerente", "mod"} {
		if _, err := e.svc.RequestHistory(ctx, "s2", actor, "req1"); !errors.Is(err, permission.ErrMissingPermission) {
			t.Errorf("%s sem Administrador: err = %v", actor, err)
		}
	}
	for _, req := range []string{"req-velho", "req-de-s3", "nada"} {
		if _, err := e.svc.RequestHistory(ctx, "s2", "admin", req); !errors.Is(err, ErrNotFound) {
			t.Errorf("%s: err = %v, quer ErrNotFound", req, err)
		}
	}
}

func TestAuthorizeProof(t *testing.T) {
	perms := fakePerms{
		"s1/expulsador": permission.KickMembers, "s1/membro": permission.SendMessages,
		"s2/admin": permission.Administrator, "s2/gerente": permission.ManageServer, "s2/membro": permission.SendMessages,
	}
	requests := fakeRequests{pending: map[string]bool{"s2/pessoa": true}}
	e := newEnv(perms, requests)
	e.store.owners["p1"] = &ProofOwner{RecordID: "r1", UserID: "pessoa", ServerID: "s1"}
	e.store.owners["p-oculta"] = &ProofOwner{RecordID: "r2", UserID: "pessoa", ServerID: "s1", Hidden: true}
	e.store.owners["p-sem-pedido"] = &ProofOwner{RecordID: "r3", UserID: "outra", ServerID: "s1"}
	ctx := context.Background()

	cases := []struct {
		server, viewer, proof string
		ok                    bool
	}{
		{"s1", "expulsador", "p1", true},       // o servidor que registrou
		{"s1", "expulsador", "p-oculta", true}, // oculto continua visível para quem registrou
		{"s1", "membro", "p1", false},          // membro sem moderação
		{"s2", "admin", "p1", true},            // pedido pendente da pessoa
		{"s2", "admin", "p-oculta", false},     // oculto some para os outros
		{"s2", "admin", "p-sem-pedido", false}, // sem pedido pendente
		{"s2", "gerente", "p1", false},         // só Gerenciar servidor, sem Administrador
		{"s2", "membro", "p1", false},          // sem Administrador
		{"s3", "admin", "p1", false},           // nem é membro
		{"s1", "expulsador", "nada", false},
	}
	for _, tc := range cases {
		err := e.svc.AuthorizeProof(ctx, tc.server, tc.viewer, tc.proof)
		if tc.ok != (err == nil) {
			t.Errorf("%s/%s/%s: err = %v, quer ok=%v", tc.server, tc.viewer, tc.proof, err, tc.ok)
		}
		if err != nil && !errors.Is(err, ErrNotFound) {
			t.Errorf("%s/%s/%s: recusa precisa ser ErrNotFound (não diz se existe), veio %v", tc.server, tc.viewer, tc.proof, err)
		}
	}
}

func TestHideECount(t *testing.T) {
	e := newEnv(nil, fakeRequests{})
	e.store.records["r1"] = &Record{ID: "r1"}
	e.store.counts = map[string]int{"a": 2}
	ctx := context.Background()
	if err := e.svc.Hide(ctx, "r1", "time"); err != nil || !slices.Equal(e.store.hidden, []string{"r1"}) {
		t.Fatalf("Hide = %v, ocultos %v", err, e.store.hidden)
	}
	if err := e.svc.Hide(ctx, "nada", "time"); !errors.Is(err, ErrNotFound) {
		t.Errorf("ocultar inexistente: err = %v", err)
	}
	if got, err := e.svc.CountVisible(ctx, []string{"a"}); err != nil || got["a"] != 2 {
		t.Errorf("CountVisible = %v, %v", got, err)
	}
	if got, err := e.svc.CountVisible(ctx, nil); err != nil || len(got) != 0 {
		t.Errorf("CountVisible(nada) = %v, %v", got, err)
	}
}
