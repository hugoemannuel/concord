package joinrequest

import (
	"context"
	"errors"
	"testing"
)

type fakeConduct struct {
	counts map[string]int
	err    error
	asked  []string
}

func (f *fakeConduct) CountVisible(_ context.Context, userIDs []string) (map[string]int, error) {
	f.asked = userIDs
	return f.counts, f.err
}

func TestListPendingTrazAContagemDeHistorico(t *testing.T) {
	f := setup()
	conduct := &fakeConduct{counts: map[string]int{"b": 2}}
	f.svc.SetConductCounter(conduct)
	f.svc.Request(ctx, "srv", "a")
	f.svc.Request(ctx, "srv", "b")
	got, err := f.svc.ListPending(ctx, "srv")
	if err != nil || len(got) != 2 {
		t.Fatalf("pendentes = %+v, %v", got, err)
	}
	byUser := map[string]int{}
	for _, p := range got {
		byUser[p.UserID] = p.ConductRecords
	}
	if byUser["a"] != 0 || byUser["b"] != 2 || len(conduct.asked) != 2 {
		t.Errorf("contagens = %v (perguntou %v)", byUser, conduct.asked)
	}
}

func TestListPendingFalhaSeAContagemFalha(t *testing.T) {
	f := setup()
	f.svc.SetConductCounter(&fakeConduct{err: errors.New("banco fora")})
	f.svc.Request(ctx, "srv", "a")
	if _, err := f.svc.ListPending(ctx, "srv"); err == nil {
		t.Fatal("sem a contagem, a lista esconderia o histórico: tem que falhar")
	}
}

func TestListPendingSemContadorNaoPergunta(t *testing.T) {
	f := setup()
	f.svc.Request(ctx, "srv", "a")
	got, err := f.svc.ListPending(ctx, "srv")
	if err != nil || len(got) != 1 || got[0].ConductRecords != 0 {
		t.Fatalf("pendentes = %+v, %v", got, err)
	}
}
