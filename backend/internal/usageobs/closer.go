package usageobs

import (
	"context"
	"log"
	"time"
)

const (
	// closeEvery: de quanto em quanto tempo se confere se há dia para fechar.
	closeEvery = time.Minute
	// closePause: folga entre dois dias seguidos (o passado, na primeira vez), para
	// não ocupar o banco.
	closePause = 500 * time.Millisecond
	// closeTimeout: prazo de um dia.
	closeTimeout = 2 * time.Minute
)

type closeStore interface {
	State(ctx context.Context) (State, error)
	StartCounting(ctx context.Context, features []Feature, today time.Time) error
	CloseDay(ctx context.Context, day time.Time) error
}

// Closer fecha cada dia uma vez, em ordem, começando pelos 120 dias de antes de
// existir a contagem (só com o que o banco já tinha).
type Closer struct {
	store   closeStore
	now     func() time.Time
	started bool
}

func NewCloser(store closeStore) *Closer { return &Closer{store: store, now: time.Now} }

// Run confere a cada minuto, até ctx acabar. O que falhar volta na próxima.
func (c *Closer) Run(ctx context.Context) {
	ticker := time.NewTicker(closeEvery)
	defer ticker.Stop()
	for {
		if err := c.work(ctx); err != nil && ctx.Err() == nil {
			log.Printf("[uso] %v", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

func (c *Closer) work(ctx context.Context) error {
	if !c.started {
		if err := c.store.StartCounting(ctx, catalog, dayOf(c.now())); err != nil {
			return err
		}
		c.started = true
	}
	st, err := c.store.State(ctx)
	if err != nil {
		return err
	}
	last := lastClosable(c.now())
	for day := addDays(st.ClosedThrough, 1); !day.After(last); day = addDays(day, 1) {
		if err := c.closeDay(ctx, day); err != nil {
			return err
		}
		if day.Before(last) && !sleep(ctx, closePause) {
			return ctx.Err()
		}
	}
	return nil
}

func (c *Closer) closeDay(ctx context.Context, day time.Time) error {
	ctx, cancel := context.WithTimeout(ctx, closeTimeout)
	defer cancel()
	return c.store.CloseDay(ctx, day)
}

// sleep espera d; false se ctx acabou antes.
func sleep(ctx context.Context, d time.Duration) bool {
	select {
	case <-ctx.Done():
		return false
	case <-time.After(d):
		return true
	}
}
