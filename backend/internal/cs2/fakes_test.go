package cs2

import (
	"context"
	"sync"
	"time"

	"gin-quickstart/backend/internal/platform/faceit"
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

// fakeAPI: a FACEIT com os jogadores (por nickname) e o histórico de cada um.
type fakeAPI struct {
	mu      sync.Mutex
	players map[string]faceit.Player
	history map[string][]faceit.Match
	err     error
	froms   []time.Time
}

func newFakeAPI() *fakeAPI {
	return &fakeAPI{players: map[string]faceit.Player{}, history: map[string][]faceit.Match{}}
}

func (f *fakeAPI) PlayerByNickname(_ context.Context, nickname string) (faceit.Player, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.err != nil {
		return faceit.Player{}, f.err
	}
	p, ok := f.players[nickname]
	if !ok {
		return faceit.Player{}, faceit.ErrNotFound
	}
	return p, nil
}

func (f *fakeAPI) History(_ context.Context, playerID string, from time.Time) ([]faceit.Match, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.froms = append(f.froms, from)
	return f.history[playerID], f.err
}
