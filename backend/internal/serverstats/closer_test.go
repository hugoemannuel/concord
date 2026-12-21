package serverstats

import (
	"context"
	"errors"
	"reflect"
	"testing"
	"testing/synctest"
	"time"
)

type fakeCloseStore struct {
	st       state
	closed   []string
	filled   []string
	pruned   []string
	failOn   string
	stateErr error
}

func (f *fakeCloseStore) State(context.Context) (state, error) { return f.st, f.stateErr }

func (f *fakeCloseStore) CloseDay(_ context.Context, day time.Time, live bool) error {
	name := day.Format(time.DateOnly)
	if name == f.failOn {
		return errors.New("banco fora")
	}
	if live {
		name += " com membros"
	}
	f.closed = append(f.closed, name)
	f.st.ClosedThrough = day
	return nil
}

func (f *fakeCloseStore) FillDay(_ context.Context, day time.Time) error {
	if day.Format(time.DateOnly) == f.failOn {
		return errors.New("banco fora")
	}
	f.filled = append(f.filled, day.Format(time.DateOnly))
	f.st.FilledFrom = day
	return nil
}

func (f *fakeCloseStore) Prune(_ context.Context, last time.Time) error {
	f.pruned = append(f.pruned, last.Format(time.DateOnly))
	return nil
}

func closerAt(store closeStore, now string) *Closer {
	c := NewCloser(store)
	c.now = func() time.Time { return at(now) }
	return c
}

func TestCloserFechaOsDiasPendentesEContaMembrosSoNoDeOntem(t *testing.T) {
	past := date("2026-06-01")
	store := &fakeCloseStore{st: state{Since: date("2026-11-28"), ClosedThrough: date("2026-12-18"), FilledFrom: past}}
	c := closerAt(store, "2026-12-22T00:06:00-03:00")
	for range 2 { // a segunda vez não tem nada a fazer
		if err := c.work(context.Background()); err != nil {
			t.Fatal(err)
		}
	}
	want := []string{"2026-12-19", "2026-12-20", "2026-12-21 com membros"}
	if !reflect.DeepEqual(store.closed, want) {
		t.Errorf("fechados = %v, quer %v", store.closed, want)
	}
	if !reflect.DeepEqual(store.pruned, []string{"2026-12-21"}) || store.filled != nil {
		t.Errorf("limpezas = %v, preenchidos = %v", store.pruned, store.filled)
	}
}

func TestCloserParaNoDiaQueFalhouERetomaDele(t *testing.T) {
	store := &fakeCloseStore{failOn: "2026-12-20", st: state{Since: date("2026-06-01"), ClosedThrough: date("2026-12-18"), FilledFrom: date("2025-12-03")}}
	c := closerAt(store, "2026-12-22T12:00:00-03:00")
	if err := c.work(context.Background()); err == nil {
		t.Fatal("quer o erro do dia 20")
	}
	if !reflect.DeepEqual(store.closed, []string{"2026-12-19"}) || store.pruned != nil {
		t.Fatalf("fechados = %v, limpezas = %v", store.closed, store.pruned)
	}
	store.failOn = ""
	if err := c.work(context.Background()); err != nil || len(store.closed) != 3 {
		t.Errorf("fechados = %v (%v), quer 3", store.closed, err)
	}
}

func TestCloserPreencheOPassadoDoMaisNovoAoMaisVelhoEParaNoLimite(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		store := &fakeCloseStore{st: state{Since: date("2026-12-21"), ClosedThrough: date("2026-12-20"), FilledFrom: date("2026-12-21")}}
		c := closerAt(store, "2026-12-21T15:00:00-03:00")
		ctx, cancel := context.WithCancel(context.Background())
		done := make(chan struct{})
		go func() { defer close(done); c.Run(ctx) }()
		time.Sleep(5 * time.Minute)
		cancel()
		<-done
		if len(store.filled) != historyDays {
			t.Fatalf("preenchidos = %d dias, quer %d", len(store.filled), historyDays)
		}
		if store.filled[0] != "2026-12-20" || store.filled[historyDays-1] != "2026-06-24" {
			t.Errorf("de %s a %s", store.filled[0], store.filled[historyDays-1])
		}
		if store.closed != nil {
			t.Errorf("fechou %v: o dia de hoje ainda não acabou", store.closed)
		}
	})
}

func TestCloserDevolveOErroDoEstadoEDoPassado(t *testing.T) {
	if err := closerAt(&fakeCloseStore{stateErr: errors.New("x")}, "2026-12-21T15:00:00-03:00").work(context.Background()); err == nil {
		t.Error("quer o erro do estado")
	}
	store := &fakeCloseStore{failOn: "2026-12-20", st: state{Since: date("2026-12-21"), ClosedThrough: date("2026-12-20"), FilledFrom: date("2026-12-21")}}
	if err := closerAt(store, "2026-12-21T15:00:00-03:00").work(context.Background()); err == nil || store.filled != nil {
		t.Errorf("err = %v, preenchidos = %v", err, store.filled)
	}
}
