package salinhasemjogo

import (
	"context"
	"log"
	"time"
)

// ReminderLead: quanto antes do horário sai o aviso "começa em 10 minutos".
const ReminderLead = 10 * time.Minute

// Sweep avisa quem tem lugar 10 minutos antes e encerra as partidas cujo
// acesso já acabou (starts_at + 3h). Os acessos de visitante acabam sozinhos
// no varredor do guest (mesmo prazo).
func (s *Service) Sweep(ctx context.Context) {
	s.remind(ctx)
	if n, err := s.store.EndDue(ctx, s.now()); err != nil {
		log.Printf("[salinhas] encerrar partidas: %v", err)
	} else if n > 0 {
		log.Printf("[salinhas] %d partida(s) encerrada(s)", n)
	}
}

// RunSweeper roda o Sweep a cada intervalo até ctx acabar.
func (s *Service) RunSweeper(ctx context.Context, every time.Duration) {
	ticker := time.NewTicker(every)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			s.Sweep(ctx)
		}
	}
}

// remind: cada partida aberta que começa em até 10 minutos recebe o aviso uma
// vez (o store marca reminded_at). Vai na DM (que vira push no celular) e na tela.
func (s *Service) remind(ctx context.Context) {
	ids, err := s.store.DueReminders(ctx, s.now(), ReminderLead)
	if err != nil {
		log.Printf("[salinhas] lembretes: %v", err)
		return
	}
	for _, id := range ids {
		m, seats, err := s.store.Get(ctx, id)
		if err != nil {
			continue
		}
		text := reminderText(*m, s.channelName(ctx, m.ChannelID), s.serverName(ctx, m.ServerID), m.Origin+MatchPath+m.ID)
		for _, st := range seats {
			if st.UserID != nil {
				s.dm(ctx, *st.UserID, text)
				s.notice(*st.UserID, m.ID, reminderNotice(*m))
			}
		}
	}
}
