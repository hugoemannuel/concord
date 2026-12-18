package level

import "time"

// EventMultiplier diz o multiplicador do evento de XP da instância em now, em
// % (100 = sem evento). Quem implementa: xpevent.Service.
type EventMultiplier interface {
	Multiplier(now time.Time) int
}

// WithEvents liga os eventos de XP: o multiplicador deles vale por cima do
// buff da call (call 200% com evento 2x = 400%).
func (s *Service) WithEvents(events EventMultiplier) *Service {
	s.events = events
	return s
}

// eventPercent: o multiplicador do evento agora (100 sem fonte de eventos).
func (s *Service) eventPercent(now time.Time) int {
	if s.events == nil {
		return 100
	}
	return s.events.Multiplier(now)
}

// grantPercent: buff da call × evento de XP (já com o bônus pessoal), em %.
func grantPercent(boosts map[string]callBoost, callID string, event int) int {
	percent := 100
	if b, ok := boosts[callID]; ok {
		percent = b.percent
	}
	return percent * event / 100
}
