package festa

import (
	"context"
	"fmt"
	"time"
)

// store: quem já viu cada festa.
type store interface {
	// Seen: quais destas festas a pessoa já viu.
	Seen(ctx context.Context, userID string, festaIDs []string) (map[string]bool, error)
	// MarkSeen grava a vista; true só na primeira vez da conta.
	MarkSeen(ctx context.Context, userID, festaID string, at time.Time) (bool, error)
}

type Service struct {
	store    store
	calendar []Festa
	now      func() time.Time
}

func NewService(s store) *Service {
	return &Service{store: s, calendar: calendar, now: time.Now}
}

// List: as festas de agora e as que vêm logo, com o visto da pessoa. Sem
// festa por perto nem consulta o banco.
func (s *Service) List(ctx context.Context, userID string) (ListView, error) {
	now := s.now()
	view := ListView{Now: now.UTC(), Festas: []View{}}
	near := upcoming(s.calendar, now)
	if len(near) == 0 {
		return view, nil
	}
	ids := make([]string, len(near))
	for i, f := range near {
		ids[i] = f.ID
	}
	seen, err := s.store.Seen(ctx, userID, ids)
	if err != nil {
		return ListView{}, fmt.Errorf("festas vistas de %s: %w", userID, err)
	}
	for _, f := range near {
		view.Festas = append(view.Festas, View{
			ID: f.ID, Kind: f.Kind, StartsAt: f.Starts.UTC(), EndsAt: f.Ends.UTC(), Seen: seen[f.ID],
		})
	}
	return view, nil
}

// MarkSeen marca a festa como vista, se ela está aberta. First diz se foi a
// primeira vez da conta: dois aparelhos ao mesmo tempo, só um mostra.
func (s *Service) MarkSeen(ctx context.Context, userID, festaID string) (SeenView, error) {
	f, ok := find(s.calendar, festaID)
	if !ok {
		return SeenView{}, ErrNotFound
	}
	now := s.now()
	if !f.canBeSeen(now) {
		return SeenView{}, ErrClosed
	}
	first, err := s.store.MarkSeen(ctx, userID, festaID, now)
	if err != nil {
		return SeenView{}, fmt.Errorf("marcar festa %s de %s: %w", festaID, userID, err)
	}
	return SeenView{First: first}, nil
}
