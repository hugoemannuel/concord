package gamesuggestion

import (
	"context"
	"time"
)

// listLimit: quantas sugestões a lista do time mostra.
const listLimit = 200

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

// View: as últimas sugestões, do mais novo ao mais antigo, só para o time.
func (s *Service) View(ctx context.Context, userID string) (View, error) {
	if !s.CanView(userID) {
		return View{Suggestions: []Suggestion{}}, nil
	}
	list, err := s.store.Recent(ctx, listLimit)
	if list == nil {
		list = []Suggestion{}
	}
	return View{Suggestions: list, CanView: true}, err
}
