package messagepurge

import (
	"context"
	"errors"
	"reflect"
	"testing"
	"time"

	"gin-quickstart/backend/internal/audit"
)

type fakeRepo struct {
	mark      MarkResult
	markErr   error
	remaining int
	marked    []Scope
}

func (f *fakeRepo) Targets(context.Context, string, time.Time) (Targets, error) { return Targets{}, nil }
func (f *fakeRepo) Count(context.Context, string, Scope, time.Time) (int, error) { return 0, nil }
func (f *fakeRepo) Remaining(context.Context, string) (int, error)               { return f.remaining, nil }
func (f *fakeRepo) Mark(_ context.Context, _ string, s Scope, _ time.Time, batch int) (MarkResult, error) {
	if batch != markBatchSize {
		panic("lote errado")
	}
	f.marked = append(f.marked, s)
	return f.mark, f.markErr
}

type fakeRecorder struct{ events []audit.Event }

func (f *fakeRecorder) Record(_ context.Context, e audit.Event) { f.events = append(f.events, e) }

func newTestService(repo *fakeRepo) (*Service, *fakeRecorder) {
	rec := &fakeRecorder{}
	return NewService(repo, rec, time.Now), rec
}

var tudo = Scope{Where: WhereAll, Since: SinceAll}

func TestStartGravaAuditoriaPorServidor(t *testing.T) {
	repo := &fakeRepo{mark: MarkResult{Total: 6, PerServer: map[string]int{"s1": 3, "s2": 1}}}
	svc, rec := newTestService(repo)

	total, err := svc.Start(context.Background(), "ana", tudo)
	if err != nil || total != 6 {
		t.Fatalf("Start = %d, %v; want 6", total, err)
	}
	got := map[string]audit.Event{}
	for _, e := range rec.events {
		got[e.ServerID] = e
	}
	want := audit.Event{ServerID: "s1", ActorID: "ana", Action: audit.MessagePurge, TargetType: audit.TargetMember, TargetID: "ana",
		Changes: []audit.Change{{Field: "count", After: 3}}}
	if len(rec.events) != 2 || !reflect.DeepEqual(got["s1"], want) || got["s2"].Changes[0].After != 1 {
		t.Fatalf("eventos = %+v, want um por servidor com a contagem", rec.events)
	}
}

func TestStartSoDMNaoGrava(t *testing.T) {
	svc, rec := newTestService(&fakeRepo{mark: MarkResult{Total: 4, PerServer: map[string]int{}}})
	if _, err := svc.Start(context.Background(), "ana", Scope{Where: WhereDMs, Since: SinceAll}); err != nil {
		t.Fatal(err)
	}
	if len(rec.events) != 0 {
		t.Fatalf("DM não tem registro de auditoria: %+v", rec.events)
	}
}

func TestStartVazioNaoGrava(t *testing.T) {
	svc, rec := newTestService(&fakeRepo{mark: MarkResult{PerServer: map[string]int{}}})
	if _, err := svc.Start(context.Background(), "ana", tudo); !errors.Is(err, ErrEmptyScope) {
		t.Fatalf("err = %v, want ErrEmptyScope", err)
	}
	if len(rec.events) != 0 {
		t.Fatal("limpeza vazia não grava")
	}
}

func TestStartAlcanceInvalidoNaoMarca(t *testing.T) {
	repo := &fakeRepo{}
	svc, _ := newTestService(repo)
	if _, err := svc.Start(context.Background(), "ana", Scope{Where: WhereDM, Since: SinceAll}); !errors.Is(err, ErrInvalidScope) {
		t.Fatalf("err = %v, want ErrInvalidScope", err)
	}
	if len(repo.marked) != 0 {
		t.Fatal("não podia marcar")
	}
}

func TestProgressSemTotalNaMemoria(t *testing.T) {
	repo := &fakeRepo{remaining: 5, mark: MarkResult{Total: 8, PerServer: map[string]int{}}}
	svc, _ := newTestService(repo)
	ctx := context.Background()

	p, _ := svc.Progress(ctx, "ana")
	if p.Remaining != 5 || p.Total != nil {
		t.Fatalf("depois de reiniciar: %+v, want 5 sem total", p)
	}
	if _, err := svc.Start(ctx, "ana", tudo); err != nil {
		t.Fatal(err)
	}
	p, _ = svc.Progress(ctx, "ana")
	if p.Total == nil || *p.Total != 8 {
		t.Fatalf("com o pedido: %+v, want total 8", p)
	}
	repo.remaining = 0
	if p, _ = svc.Progress(ctx, "ana"); p.Total != nil || p.Remaining != 0 {
		t.Fatalf("terminou: %+v", p)
	}
	repo.remaining = 2
	if p, _ = svc.Progress(ctx, "ana"); p.Total != nil {
		t.Fatalf("o total sai da memória quando termina: %+v", p)
	}
}
