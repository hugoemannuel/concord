package report

import (
	"context"
	"errors"
	"testing"
)

func salinhaService() (*Service, *fakeStore) {
	st := newFakeStore()
	st.byID["s"] = &Report{ID: "s", Destination: DestSalinha, Status: StatusOpen}
	st.byID["v"] = &Report{ID: "v", Destination: DestServer, Status: StatusOpen}
	return NewService(st, nil, nil, nil, nil, nil, nil, nil, nil, []string{"tech-1"}), st
}

func TestReabrirSoOTimeESoAFilaDaSalinha(t *testing.T) {
	svc, st := salinhaService()
	ctx := context.Background()
	if err := svc.ReopenSalinha(ctx, "ana", "s"); !errors.Is(err, ErrForbidden) {
		t.Fatal(err)
	}
	if err := svc.ReopenSalinha(ctx, "tech-1", "v"); !errors.Is(err, ErrNotFound) {
		t.Fatal(err)
	}
	st.byID["s"].Status = StatusResolved
	if err := svc.ReopenSalinha(ctx, "tech-1", "s"); err != nil || st.byID["s"].Status != StatusOpen {
		t.Fatal("não reabriu", err)
	}
}

func TestSoResolverSemPunirAvisaAPessoa(t *testing.T) {
	svc, st := salinhaService()
	ctx := context.Background()
	told := 0
	svc.OnSalinhaResolved(func(context.Context, *Report) { told++ })
	in := ResolveInput{Action: StatusResolved}
	if _, err := svc.CloseSalinha(ctx, "tech-1", "s", in); err != nil || told != 0 {
		t.Fatal("punir não usa o texto de encerrado", err)
	}
	if _, err := svc.ResolveSalinha(ctx, "tech-1", "s", in); !errors.Is(err, ErrAlreadyResolved) || told != 0 {
		t.Fatal(err)
	}
	st.byID["s"].Status = StatusOpen
	if _, err := svc.ResolveSalinha(ctx, "tech-1", "s", in); err != nil || told != 1 {
		t.Fatal("não avisou", err)
	}
}
