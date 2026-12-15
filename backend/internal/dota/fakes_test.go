package dota

import (
	"context"
	"sync"

	"gin-quickstart/backend/internal/platform/opendota"
)

type fakeStore struct {
	mu       sync.Mutex
	accounts map[string]Account
	err      error
}

func newFakeStore() *fakeStore { return &fakeStore{accounts: map[string]Account{}} }

func (f *fakeStore) Get(_ context.Context, userID string) (Account, bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	a, ok := f.accounts[userID]
	return a, ok, f.err
}

func (f *fakeStore) Save(_ context.Context, a Account) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.accounts[a.UserID] = a
	return f.err
}

func (f *fakeStore) Linked(_ context.Context, userIDs []string) ([]string, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	var out []string
	for _, id := range userIDs {
		if _, ok := f.accounts[id]; ok {
			out = append(out, id)
		}
	}
	return out, f.err
}

func (f *fakeStore) Delete(_ context.Context, userID string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	delete(f.accounts, userID)
	return f.err
}

// fakeAPI: a OpenDota com os jogadores e as partidas de cada conta.
type fakeAPI struct {
	mu        sync.Mutex
	players   map[int64]opendota.Player
	matches   map[int64][]opendota.Match
	err       error
	refreshed []int64
}

func newFakeAPI() *fakeAPI {
	return &fakeAPI{players: map[int64]opendota.Player{}, matches: map[int64][]opendota.Match{}}
}

func (f *fakeAPI) Player(_ context.Context, id int64) (opendota.Player, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.err != nil {
		return opendota.Player{}, f.err
	}
	p, ok := f.players[id]
	if !ok {
		return opendota.Player{}, opendota.ErrNotFound
	}
	return p, nil
}

func (f *fakeAPI) RecentMatches(_ context.Context, id int64) ([]opendota.Match, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.matches[id], f.err
}

func (f *fakeAPI) Refresh(_ context.Context, id int64) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.refreshed = append(f.refreshed, id)
	return f.err
}
