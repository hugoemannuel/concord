package agenda

import (
	"context"
	"log"
	"time"
)

const (
	// SweepEvery: o atraso máximo de um envio ou lembrete com o servidor no ar.
	SweepEvery = 10 * time.Second
	purgeEvery = time.Hour
)

type purger interface {
	Purge(ctx context.Context, now time.Time) error
}

// Sweeper é o único processo da agenda: envia as mensagens, dispara os
// lembretes, manda os avisos ao celular e apaga o que já foi visto há tempo.
type Sweeper struct {
	scheduled *ScheduledService
	reminders *ReminderService
	store     purger
	lastPurge time.Time
}

func NewSweeper(scheduled *ScheduledService, reminders *ReminderService, store purger) *Sweeper {
	return &Sweeper{scheduled: scheduled, reminders: reminders, store: store}
}

// Run faz uma rodada agora e outra a cada every, até ctx acabar.
func (s *Sweeper) Run(ctx context.Context, every time.Duration) {
	ticker := time.NewTicker(every)
	defer ticker.Stop()
	for {
		s.Tick(ctx, time.Now())
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

// Tick faz uma rodada.
func (s *Sweeper) Tick(ctx context.Context, now time.Time) {
	s.scheduled.DeliverDue(ctx)
	s.reminders.FireDue(ctx)
	s.scheduled.PushFailures(ctx)
	s.reminders.PushFired(ctx)
	if now.Sub(s.lastPurge) < purgeEvery {
		return
	}
	s.lastPurge = now
	if err := s.store.Purge(ctx, now); err != nil {
		log.Printf("[agenda] limpeza: %v", err)
	}
}
