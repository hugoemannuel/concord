package serverstats

import (
	"context"
	"log"
	"time"
)

const (
	// historyDays: quantos dias de totais ficam (o maior período e o anterior a ele).
	historyDays = 2 * maxDays
	// closeEvery: de quanto em quanto tempo se confere se há dia para fechar.
	closeEvery = time.Minute
	// fillPause: folga entre dois dias do passado, para não ocupar o banco.
	fillPause = 200 * time.Millisecond
	// closeTimeout: prazo de um dia.
	closeTimeout = time.Minute
)

// state: até onde o processo já foi (server_stats_state).
type state struct {
	// Since: o dia em que a voz, as entradas e as saídas começaram a ser anotadas.
	Since time.Time
	// ClosedThrough: o último dia fechado.
	ClosedThrough time.Time
	// FilledFrom: o dia mais antigo já preenchido.
	FilledFrom time.Time
}

type closeStore interface {
	State(ctx context.Context) (state, error)
	// CloseDay fecha um dia. live: é o de ontem, e dá para contar os membros.
	CloseDay(ctx context.Context, day time.Time, live bool) error
	// FillDay preenche um dia de antes de Since com o que o banco ainda tem.
	FillDay(ctx context.Context, day time.Time) error
	Prune(ctx context.Context, lastDay time.Time) error
}

// Closer fecha os dias, preenche o passado e apaga o que venceu.
type Closer struct {
	store closeStore
	now   func() time.Time
}

func NewCloser(store closeStore) *Closer {
	return &Closer{store: store, now: time.Now}
}

// Run confere a cada minuto, até ctx acabar. O que falhar volta na próxima.
func (c *Closer) Run(ctx context.Context) {
	ticker := time.NewTicker(closeEvery)
	defer ticker.Stop()
	for {
		if err := c.work(ctx); err != nil && ctx.Err() == nil {
			log.Printf("[estatísticas] %v", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

func (c *Closer) work(ctx context.Context) error {
	st, err := c.store.State(ctx)
	if err != nil {
		return err
	}
	if err := c.closePending(ctx, st); err != nil {
		return err
	}
	return c.fillPast(ctx, st)
}

// closePending fecha do mais antigo ao de ontem (vários, se o servidor ficou fora).
func (c *Closer) closePending(ctx context.Context, st state) error {
	last := lastClosable(c.now())
	if !st.ClosedThrough.Before(last) {
		return nil
	}
	for day := addDays(st.ClosedThrough, 1); !day.After(last); day = addDays(day, 1) {
		live := day.Equal(last)
		if err := withTimeout(ctx, func(ctx context.Context) error { return c.store.CloseDay(ctx, day, live) }); err != nil {
			return err
		}
	}
	return withTimeout(ctx, func(ctx context.Context) error { return c.store.Prune(ctx, last) })
}

// fillPast preenche do mais novo ao mais velho, um dia por vez.
func (c *Closer) fillPast(ctx context.Context, st state) error {
	oldest := addDays(st.Since, -historyDays)
	for day := addDays(st.FilledFrom, -1); !day.Before(oldest); day = addDays(day, -1) {
		if err := withTimeout(ctx, func(ctx context.Context) error { return c.store.FillDay(ctx, day) }); err != nil {
			return err
		}
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-time.After(fillPause):
		}
	}
	return nil
}

func withTimeout(ctx context.Context, fn func(context.Context) error) error {
	ctx, cancel := context.WithTimeout(ctx, closeTimeout)
	defer cancel()
	return fn(ctx)
}
