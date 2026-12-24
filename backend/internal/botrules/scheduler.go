package botrules

import (
	"context"
	"log"
	"time"
)

const (
	// ScheduleEvery: o atraso máximo de uma regra de horário com o servidor no ar.
	ScheduleEvery = 15 * time.Second
	// claimLimit por rodada; o que sobrar vai na próxima, na ordem do horário.
	claimLimit = 100
)

// Schedule roda as regras de horário até ctx acabar: um laço só.
func (e *Engine) Schedule(ctx context.Context, every time.Duration) {
	ticker := time.NewTicker(every)
	defer ticker.Stop()
	for {
		e.tick(ctx)
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

// tick reserva as vencidas e as põe na fila.
func (e *Engine) tick(ctx context.Context) {
	defer recovered("rodar a agenda")
	now := e.now()
	due, err := e.Store.ClaimDue(ctx, now, claimLimit, func(t Trigger) *time.Time { return nextRun(t, now) })
	if err != nil {
		if ctx.Err() == nil {
			log.Printf("[botrules] agenda: %v", err)
		}
		return
	}
	for _, d := range due {
		if tooLate(d.Rule.Trigger, d.At, now) {
			continue
		}
		e.enqueue(e.live(d), &occurrence{botID: d.BotID})
	}
}

// live é a regra em memória, que lembra o que a ficha já diz; se ela acabou de
// nascer, a do banco.
func (e *Engine) live(d Due) *liveRule {
	if rules := e.index.of(d.BotID); rules != nil {
		for _, rule := range rules.byTrigger[OnSchedule] {
			if rule.ID == d.Rule.ID {
				return rule
			}
		}
	}
	return &liveRule{Rule: d.Rule}
}
