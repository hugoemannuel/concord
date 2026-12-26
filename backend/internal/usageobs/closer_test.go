package usageobs

import (
	"context"
	"errors"
	"reflect"
	"testing"
	"testing/synctest"
	"time"
)

type fakeCloseStore struct {
	st     State
	starts []string
	closed []string
	failOn string
}

func (f *fakeCloseStore) State(context.Context) (State, error) { return f.st, nil }

func (f *fakeCloseStore) StartCounting(_ context.Context, features []Feature, today time.Time) error {
	if len(features) == 0 {
		return errors.New("sem funções")
	}
	f.starts = append(f.starts, today.Format(time.DateOnly))
	return nil
}

func (f *fakeCloseStore) CloseDay(_ context.Context, day time.Time) error {
	name := day.Format(time.DateOnly)
	if name == f.failOn {
		return errors.New("banco fora")
	}
	f.closed = append(f.closed, name)
	f.st.ClosedThrough = day
	return nil
}

func TestCloserFechaEmOrdemERetomaDoDiaQueFalhou(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		store := &fakeCloseStore{st: State{ClosedThrough: date("2026-12-21")}, failOn: "2026-12-24"}
		c := NewCloser(store)
		c.now = func() time.Time { return at("2026-12-26T00:06:00-03:00") }
		if err := c.work(t.Context()); err == nil {
			t.Fatal("quer o erro do dia 24")
		}
		store.failOn = ""
		for range 2 { // a segunda vez não tem nada a fazer
			if err := c.work(t.Context()); err != nil {
				t.Fatal(err)
			}
		}
		if want := []string{"2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25"}; !reflect.DeepEqual(store.closed, want) {
			t.Errorf("fechados = %v, quer %v", store.closed, want)
		}
		if !reflect.DeepEqual(store.starts, []string{"2026-12-26"}) {
			t.Errorf("começou a contar %v, quer uma vez só", store.starts)
		}
	})
}

func TestCloserEsperaOMinutoFinalDoDiaEParaNoDesligamento(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		store := &fakeCloseStore{st: State{ClosedThrough: date("2026-12-24")}}
		c := NewCloser(store)
		c.now = func() time.Time { return at("2026-12-26T00:04:00-03:00") }
		ctx, cancel := context.WithCancel(t.Context())
		done := make(chan struct{})
		go func() { defer close(done); c.Run(ctx) }()
		time.Sleep(3 * time.Minute)
		cancel()
		<-done
		if store.closed != nil {
			t.Errorf("fechou %v: 25/12 ainda pode receber o último minuto", store.closed)
		}
	})
}
