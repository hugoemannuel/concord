package creditos

import (
	"context"
	"errors"
	"sync"
)

// fakeFriends: as amizades aceitas, nos dois sentidos.
type fakeFriends struct {
	mu    sync.Mutex
	pairs map[[2]string]bool
	err   error
}

func (f *fakeFriends) befriend(a, b string) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.pairs == nil {
		f.pairs = map[[2]string]bool{}
	}
	f.pairs[[2]string{a, b}], f.pairs[[2]string{b, a}] = true, true
}

func (f *fakeFriends) AreFriends(_ context.Context, a, b string) (bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.pairs[[2]string{a, b}], f.err
}

// add grava um lançamento e soma no saldo (com f.mu tomado).
func (f *fakeStore) add(e Entry) Entry {
	f.nextID++
	e.ID = f.nextID
	f.entries = append(f.entries, e)
	f.balances[e.UserID] += int64(e.AmountCents)
	return e
}

// newTransferEnv: o env com amizades falsas.
func newTransferEnv() (*env, *fakeFriends) {
	e := newEnv(true, false)
	friends := &fakeFriends{}
	e.svc = NewService(e.store, e.pub, map[string]Provider{ProviderStripe: e.stripe},
		Options{AppURL: "https://app.salinha/", Now: e.clock.now, Mins: e.mins, Friends: friends})
	return e, friends
}

var errFriendsDown = errors.New("amizades fora do ar")
