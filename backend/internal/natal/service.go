package natal

import (
	"context"
	"fmt"
	"log"
	"time"

	"gin-quickstart/backend/internal/badge"

	"github.com/google/uuid"
)

// Counter soma pontos no badge e devolve o total (badge.Service: o
// desbloqueio sai pelo aviso de badge que já existe).
type Counter interface {
	CountTotal(ctx context.Context, userID, category string, n int64) (int64, error)
}

// Store: o que o natal lê do badge (badge.Repository): quem é conta real
// (não é bot nem visitante e confirmou o e-mail) e as contagens.
type Store interface {
	RealAccounts(ctx context.Context, userIDs []string) (map[string]bool, error)
	CountOf(ctx context.Context, userID, category string) (int64, error)
	CountsAtLeast(ctx context.Context, category string, userIDs []string, min int64) (map[string]bool, error)
}

// bonusTimeout: o tick do XP não espera o banco mais que isso.
const bonusTimeout = 2 * time.Second

type Service struct {
	counter Counter
	store   Store
	pending *pending
	rand    Rand
	newID   func() string
	now     func() time.Time
	// goal: os pontos do último nível do badge (dão o bônus do dia 25).
	goal int64
}

func NewService(counter Counter, store Store, r Rand) *Service {
	return &Service{
		counter: counter,
		store:   store,
		pending: newPending(),
		rand:    r,
		newID:   uuid.NewString,
		now:     time.Now,
		goal:    goal(),
	}
}

// goal: o limite do último nível do badge, lido do catálogo.
func goal() int64 {
	c, ok := badge.CategoryByKey(BadgeKey)
	if !ok || len(c.Tiers) == 0 {
		panic("natal: badge " + BadgeKey + " fora do catálogo")
	}
	return c.Tiers[len(c.Tiers)-1].Threshold
}

// Status: os pontos da pessoa, se a temporada está aberta e o bônus do dia 25.
func (s *Service) Status(ctx context.Context, userID string) (Status, error) {
	if err := s.requireEligible(ctx, userID); err != nil {
		return Status{}, err
	}
	total, err := s.store.CountOf(ctx, userID, BadgeKey)
	if err != nil {
		return Status{}, fmt.Errorf("presentes de %s: %w", userID, err)
	}
	now := s.now()
	earned := total >= s.goal
	return Status{
		Total: total,
		Open:  inSeason(now),
		Boost: Boost{Percent: BonusPercent, Earned: earned, Active: earned && isChristmas(now)},
	}, nil
}

// Leva sorteia a próxima leva de presentes da pessoa.
func (s *Service) Leva(ctx context.Context, userID string) (Leva, error) {
	if err := s.requireOpen(ctx, userID); err != nil {
		return Leva{}, err
	}
	return s.pending.start(userID, s.now(), func() Leva { return draw(s.rand, s.newID) })
}

// Pegar soma no badge o presente id da última leva da pessoa (uma vez só,
// até giftTTL depois da leva).
func (s *Service) Pegar(ctx context.Context, userID, id string) (Caught, error) {
	if err := s.requireOpen(ctx, userID); err != nil {
		return Caught{}, err
	}
	kind, ok := s.pending.take(userID, id, s.now())
	if !ok {
		return Caught{}, ErrNotFound
	}
	gained := points[kind]
	total, err := s.counter.CountTotal(ctx, userID, BadgeKey, gained)
	if err != nil {
		return Caught{}, fmt.Errorf("contar presente de %s: %w", userID, err)
	}
	return Caught{Gained: gained, Total: total}, nil
}

// Bonus implementa level.PersonalBonus: no dia 25/12 (Brasília), quem tem o
// último nível ganha BonusPercent. Fora do dia nem consulta o banco; falha
// do banco fica sem bônus neste tick.
func (s *Service) Bonus(ctx context.Context, now time.Time, userIDs []string) map[string]int {
	if !isChristmas(now) || len(userIDs) == 0 {
		return nil
	}
	ctx, cancel := context.WithTimeout(ctx, bonusTimeout)
	defer cancel()
	reached, err := s.store.CountsAtLeast(ctx, BadgeKey, userIDs, s.goal)
	if err != nil {
		log.Printf("[natal] bônus do dia de Natal: %v", err)
		return nil
	}
	out := make(map[string]int, len(reached))
	for id := range reached {
		out[id] = BonusPercent
	}
	return out
}

// requireOpen: conta real e temporada aberta (leva e pegar).
func (s *Service) requireOpen(ctx context.Context, userID string) error {
	if err := s.requireEligible(ctx, userID); err != nil {
		return err
	}
	if !inSeason(s.now()) {
		return ErrClosed
	}
	return nil
}

// requireEligible: só conta real (a mesma regra do badge Festeiro e do nível
// do servidor): bot e visitante ficam de fora.
func (s *Service) requireEligible(ctx context.Context, userID string) error {
	real, err := s.store.RealAccounts(ctx, []string{userID})
	if err != nil {
		return fmt.Errorf("conta real %s: %w", userID, err)
	}
	if !real[userID] {
		return ErrNotEligible
	}
	return nil
}
