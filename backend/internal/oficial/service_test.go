package oficial

import (
	"context"
	"errors"
	"slices"
	"testing"

	"gin-quickstart/backend/internal/server"
)

// world é o servidor oficial em memória; done conta o que aconteceu, em ordem.
type world struct {
	id     string
	member bool
	seen   bool
	fail   map[string]error
	done   []string
}

func (w *world) step(name string) error {
	if err := w.fail[name]; err != nil {
		return err
	}
	w.done = append(w.done, name)
	return nil
}

func (w *world) ServerID(context.Context) (string, error) { return w.id, w.fail["id"] }

func (w *world) View(context.Context, string) (*View, error) {
	if w.id == "" {
		return nil, nil
	}
	return &View{ServerID: w.id, IsMember: w.member, IntroPending: w.member && !w.seen}, w.fail["ver"]
}

func (w *world) MarkSeen(context.Context, string) (bool, error) {
	first := !w.seen
	w.seen = true
	return first, w.fail["marcar"]
}

func (w *world) OnlyMentions(context.Context, string, string) error { return w.step("só menções") }

func (w *world) join(name string) error {
	if w.member {
		return server.ErrAlreadyMember
	}
	if err := w.step(name); err != nil {
		return err
	}
	w.member = true
	return nil
}

func (w *world) Admit(context.Context, string, string) error        { return w.join("entrar") }
func (w *world) AdmitQuietly(context.Context, string, string) error { return w.join("entrar calada") }
func (w *world) Announce(context.Context, string, string) error     { return w.step("anunciar") }
func (w *world) MarkArrived(context.Context, string, string) error  { return w.step("chegar") }

func (w *world) Leave(context.Context, string, string) error {
	if err := w.step("sair"); err != nil {
		return err
	}
	w.member = false
	return nil
}

func (w *world) check(t *testing.T, want ...string) {
	t.Helper()
	if !slices.Equal(w.done, want) {
		t.Errorf("aconteceu %q; quer %q", w.done, want)
	}
}

var ctx = context.Background()

func TestEnrollEntraCaladaESoComMencoes(t *testing.T) {
	w := &world{id: "s"}
	NewService(w, w, w).Enroll(ctx, "u")
	w.check(t, "só menções", "entrar calada")
}

func TestEnrollNuncaAtrapalhaOCadastro(t *testing.T) {
	boom := errors.New("banco fora")
	for name, w := range map[string]*world{
		"sem oficial":     {},
		"sem banco":       {id: "s", fail: map[string]error{"id": boom}},
		"sem preferência": {id: "s", fail: map[string]error{"só menções": boom}},
	} {
		NewService(w, w, w).Enroll(ctx, "u") // não pode entrar em pânico nem entrar no servidor
		if w.member {
			t.Errorf("%s: entrou mesmo assim", name)
		}
	}
}

func TestEnrollTerminaMesmoSeOAppDesligou(t *testing.T) {
	w := &world{id: "s"}
	gone, cancel := context.WithCancel(ctx)
	cancel()
	NewService(ctxStore{w}, w, w).Enroll(gone, "u")
	if !w.member {
		t.Error("a conta existe, mas ficou fora do servidor")
	}
}

// ctxStore falha com o contexto cancelado, como o banco de verdade.
type ctxStore struct{ *world }

func (s ctxStore) ServerID(ctx context.Context) (string, error) { return s.id, ctx.Err() }

func TestJoin(t *testing.T) {
	w := &world{id: "s"}
	svc := NewService(w, w, w)
	for range 2 {
		if v, err := svc.Join(ctx, "u"); err != nil || !v.IsMember || v.IntroPending {
			t.Fatalf("volta: %+v, %v", v, err)
		}
	}
	w.check(t, "só menções", "entrar", "só menções")

	if _, err := NewService(&world{}, w, w).Join(ctx, "u"); !errors.Is(err, ErrNoServer) {
		t.Errorf("sem oficial: %v", err)
	}
	banned := &world{id: "s", fail: map[string]error{"entrar": server.ErrBanned}}
	if _, err := NewService(banned, banned, banned).Join(ctx, "u"); !errors.Is(err, server.ErrBanned) || banned.seen {
		t.Errorf("banida: %v (janela vista: %v)", err, banned.seen)
	}
}

func TestAnswerFicarAnunciaUmaVezSo(t *testing.T) {
	w := &world{id: "s", member: true}
	svc := NewService(w, w, w)
	for range 2 {
		if v, err := svc.Answer(ctx, "u", true); err != nil || v.IntroPending {
			t.Fatalf("ficar: %+v, %v", v, err)
		}
	}
	w.check(t, "anunciar")
}

func TestAnswerSair(t *testing.T) {
	w := &world{id: "s", member: true}
	if v, err := NewService(w, w, w).Answer(ctx, "u", false); err != nil || v.IsMember {
		t.Fatalf("sair: %+v, %v", v, err)
	}
	w.check(t, "sair")

	owner := &world{id: "s", member: true, fail: map[string]error{"sair": server.ErrOwnerCannotLeave}}
	if _, err := NewService(owner, owner, owner).Answer(ctx, "u", false); !errors.Is(err, server.ErrOwnerCannotLeave) || owner.seen {
		t.Errorf("dono: %v (janela vista: %v)", err, owner.seen)
	}
}

func TestAnswerSoDeQuemEstaDentro(t *testing.T) {
	w := &world{id: "s"}
	if _, err := NewService(w, w, w).Answer(ctx, "u", true); !errors.Is(err, ErrNotMember) || w.seen {
		t.Errorf("de fora: %v", err)
	}
	none := &world{}
	if _, err := NewService(none, none, none).Answer(ctx, "u", true); !errors.Is(err, ErrNoServer) {
		t.Errorf("sem oficial: %v", err)
	}
}
