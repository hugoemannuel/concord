package natal

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"time"
)

// seqRand devolve os números na ordem dada (e 99 quando acabam: nada raro).
type seqRand struct{ next []int }

func (r *seqRand) IntN(n int) int {
	if len(r.next) == 0 {
		return n - 1
	}
	v := r.next[0]
	r.next = r.next[1:]
	return v
}

// fakeStore faz o papel do badge.Repository (contas reais e contagens).
type fakeStore struct {
	mu      sync.Mutex
	notReal map[string]bool
	counts  map[string]int64
	fail    bool
	// atLeast: as chamadas a CountsAtLeast (ids e mínimo).
	atLeast []string
}

var errDown = errors.New("banco fora")

func (f *fakeStore) RealAccounts(_ context.Context, ids []string) (map[string]bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.fail {
		return nil, errDown
	}
	out := map[string]bool{}
	for _, id := range ids {
		out[id] = !f.notReal[id]
	}
	return out, nil
}

func (f *fakeStore) CountOf(_ context.Context, userID, category string) (int64, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if category != BadgeKey {
		return 0, fmt.Errorf("categoria %q", category)
	}
	return f.counts[userID], nil
}

func (f *fakeStore) CountsAtLeast(_ context.Context, category string, ids []string, min int64) (map[string]bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.atLeast = append(f.atLeast, fmt.Sprintf("%s %v >= %d", category, ids, min))
	if f.fail {
		return nil, errDown
	}
	out := map[string]bool{}
	for _, id := range ids {
		if f.counts[id] >= min {
			out[id] = true
		}
	}
	return out, nil
}

// fakeCounter faz o papel do badge.Service: soma na mesma contagem do store.
type fakeCounter struct {
	store *fakeStore
	fail  bool
}

func (c *fakeCounter) CountTotal(_ context.Context, userID, category string, n int64) (int64, error) {
	if c.fail || category != BadgeKey {
		return 0, errDown
	}
	c.store.mu.Lock()
	defer c.store.mu.Unlock()
	if c.store.counts == nil {
		c.store.counts = map[string]int64{}
	}
	c.store.counts[userID] += n
	return c.store.counts[userID], nil
}

// clock: relógio que os testes avançam.
type clock struct{ t time.Time }

func (c *clock) now() time.Time         { return c.t }
func (c *clock) add(d time.Duration)    { c.t = c.t.Add(d) }
func (c *clock) set(t time.Time) *clock { c.t = t; return c }
func brt(y int, m time.Month, d, h, min int) time.Time {
	return time.Date(y, m, d, h, min, 0, 0, brasilia)
}

// rig: o serviço com fakes, dentro da temporada (18/12/2026 às 15h).
type rig struct {
	s       *Service
	store   *fakeStore
	counter *fakeCounter
	rand    *seqRand
	clock   *clock
}

func newRig() *rig {
	st := &fakeStore{notReal: map[string]bool{}, counts: map[string]int64{}}
	r := &rig{store: st, counter: &fakeCounter{store: st}, rand: &seqRand{}, clock: (&clock{}).set(brt(2026, 12, 18, 15, 0))}
	ids := 0
	r.s = NewService(r.counter, st, r.rand)
	r.s.now = r.clock.now
	r.s.newID = func() string { ids++; return fmt.Sprintf("p%d", ids) }
	return r
}
