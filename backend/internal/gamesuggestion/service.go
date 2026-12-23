package gamesuggestion

import (
	"context"
	"time"
)

const (
	// listLimit: quantas sugestões vão na lista antiga (apps de antes do agrupamento).
	listLimit = 200
	// groupLimit: quantas sugestões, das mais novas, entram na lista agrupada.
	groupLimit = 5000
)

type store interface {
	Insert(ctx context.Context, s Suggestion) error
	Recent(ctx context.Context, limit int) ([]Suggestion, error)
}

type Service struct {
	store store
	tech  map[string]bool
	now   func() time.Time
}

// NewService: techIDs (TECH_TEAM_USER_IDS) veem a lista de sugestões.
func NewService(store store, techIDs []string) *Service {
	tech := make(map[string]bool, len(techIDs))
	for _, id := range techIDs {
		tech[id] = true
	}
	return &Service{store: store, tech: tech, now: time.Now}
}

// CanView: a pessoa é do time tech.
func (s *Service) CanView(userID string) bool { return s.tech[userID] }

// Suggest grava o jogo sugerido pela pessoa.
func (s *Service) Suggest(ctx context.Context, userID, game string) (Suggestion, error) {
	game, err := normalizeGame(game)
	if err != nil {
		return Suggestion{}, err
	}
	sug := newSuggestion(userID, game, s.now())
	if err := s.store.Insert(ctx, sug); err != nil {
		return Suggestion{}, err
	}
	return sug, nil
}

// View: para o time, os jogos pedidos (agrupados, group.go) e as últimas
// sugestões, do mais novo ao mais antigo (a lista dos apps antigos).
func (s *Service) View(ctx context.Context, userID string) (View, error) {
	if !s.CanView(userID) {
		return View{Suggestions: []Suggestion{}, Groups: []GameGroup{}}, nil
	}
	list, err := s.store.Recent(ctx, groupLimit)
	if err != nil {
		return View{}, err
	}
	return View{
		Suggestions: firstN(list, listLimit),
		Groups:      groupSuggestions(list),
		Total:       len(list),
		CanView:     true,
	}, nil
}

func firstN(list []Suggestion, n int) []Suggestion {
	if len(list) > n {
		return list[:n]
	}
	if list == nil {
		return []Suggestion{}
	}
	return list
}
