package level

import (
	"context"
	"time"

	"gin-quickstart/backend/internal/call"
)

// PersonalBonus diz, em pontos percentuais, quanto somar ao evento de XP de
// cada pessoa em now (quem não está no mapa não tem bônus). Quem implementa:
// natal.Service (o último nível do badge de presentes no dia 25/12).
type PersonalBonus interface {
	Bonus(ctx context.Context, now time.Time, userIDs []string) map[string]int
}

// WithPersonalBonus liga o bônus pessoal: ele soma ao multiplicador do evento,
// e o buff da call vale por cima dos dois (call 200%, feriado 3x e +1x da
// pessoa = 200% × 400%).
func (s *Service) WithPersonalBonus(bonus PersonalBonus) *Service {
	s.bonus = bonus
	return s
}

// personalBonus: o bônus de quem está em call agora (nil sem fonte de bônus
// ou sem ninguém). Consultado fora do lock: a fonte pode ir ao banco.
func (s *Service) personalBonus(ctx context.Context, now time.Time, active []call.VoiceActivity) map[string]int {
	if s.bonus == nil || len(active) == 0 {
		return nil
	}
	ids := make([]string, len(active))
	for i, a := range active {
		ids[i] = a.UserID
	}
	return s.bonus.Bonus(ctx, now, ids)
}
