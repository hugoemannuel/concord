package creditos

import (
	"context"
	"errors"
	"fmt"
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

// buy: uma compra paga de cents da própria pessoa.
func (f *fakeStore) buy(userID string, cents int) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.add(Entry{UserID: userID, Kind: KindTopUp, AmountCents: cents, Key: fmt.Sprintf("recarga:fake-%d", f.nextID+1)})
}

// won: um prêmio de palpite de cents (sobe o saldo como qualquer ponto).
func (f *fakeStore) won(userID string, cents int) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.add(Entry{UserID: userID, Kind: KindPalpitePayout, AmountCents: cents, Key: fmt.Sprintf("palpite_premio:fake-%d", f.nextID+1)})
}

// Transfer: as mesmas regras do Repository (chave por remetente, saldo
// conferido, os dois lados de uma vez).
func (f *fakeStore) Transfer(_ context.Context, r TransferRequest) (Transferred, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if r.Cents <= 0 {
		return Transferred{}, ErrInvalidAmount
	}
	if r.From == r.To {
		return Transferred{}, ErrSameUser
	}
	outKey, inKey := transferKeys(r.From, r.Key)
	for _, e := range f.entries {
		if e.Key == outKey {
			if e.AmountCents != -r.Cents || e.CounterpartID != r.To {
				return Transferred{}, ErrKeyReused
			}
			return Transferred{Entry: e, FromBalance: f.balances[r.From], ToBalance: f.balances[r.To], Replayed: true}, nil
		}
	}
	if f.balances[r.From] < int64(r.Cents) {
		return Transferred{}, ErrInsufficient
	}
	out := f.add(Entry{UserID: r.From, Kind: KindTransferOut, AmountCents: -r.Cents, Key: outKey, CounterpartID: r.To, Message: r.Message})
	in := f.add(Entry{UserID: r.To, Kind: KindTransferIn, AmountCents: r.Cents, Key: inKey, CounterpartID: r.From, Message: r.Message})
	return Transferred{Entry: f.withPeer(out), Received: f.withPeer(in), FromBalance: f.balances[r.From], ToBalance: f.balances[r.To]}, nil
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
