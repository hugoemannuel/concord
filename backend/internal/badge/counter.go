package badge

import (
	"context"
	"errors"
	"fmt"
	"log"
	"time"
)

// counterColumns: badges contados por evento que o backend vê (e não por
// trigger nem COUNT), com a coluna de user_badge_stats de cada um.
var counterColumns = map[string]string{
	"dj":         "songs_played",
	"barulhento": "sounds_played",
	"presentes":  "gifts_caught",
}

// ErrNotCounted: a categoria não tem contador (ou n <= 0): nada foi somado.
var ErrNotCounted = errors.New("badge sem contador")

// Gravar a contagem não pode travar quem a disparou (o comando do Maestro).
const countTimeout = 3 * time.Second

// Count soma n à contagem de category e, se cruzou o limite de um tier,
// reavalia os badges na hora (e avisa o desbloqueio). Falha só é registrada.
func (s *Service) Count(ctx context.Context, userID, category string, n int64) {
	if _, err := s.CountTotal(ctx, userID, category, n); err != nil && !errors.Is(err, ErrNotCounted) {
		log.Printf("[badge] contar %s de %s: %v", category, userID, err)
	}
}

// CountTotal é o Count para quem precisa do total depois de somar (os
// presentes de Natal devolvem o total na hora). Categoria sem contador ou
// n <= 0: ErrNotCounted, sem gravar nada.
func (s *Service) CountTotal(ctx context.Context, userID, category string, n int64) (int64, error) {
	c, ok := catalogCategory(category)
	if _, counted := counterColumns[category]; !ok || !counted || n <= 0 {
		return 0, ErrNotCounted
	}
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), countTimeout)
	defer cancel()
	total, err := s.store.AddCount(ctx, userID, category, n)
	if err != nil {
		return 0, fmt.Errorf("somar %s: %w", category, err)
	}
	if crossedTier(c, total-n, total) {
		s.Refresh(ctx, userID)
	}
	return total, nil
}

// crossedTier diz se a contagem passou por algum limite indo de before a after.
func crossedTier(c Category, before, after int64) bool {
	for _, t := range c.Tiers {
		if before < t.Threshold && t.Threshold <= after {
			return true
		}
	}
	return false
}

// CategoryByKey: a categoria do catálogo pela chave (false se não existe).
func CategoryByKey(key string) (Category, bool) { return catalogCategory(key) }

func catalogCategory(key string) (Category, bool) {
	for _, c := range Catalog {
		if c.Key == key {
			return c, true
		}
	}
	return Category{}, false
}
