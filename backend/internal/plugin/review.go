package plugin

import (
	"context"
	"log"
)

type reviewStore interface {
	Get(ctx context.Context, id string) (Plugin, error)
	SetReview(ctx context.Context, id string, status Status, note *string, reviewerID string) (Plugin, error)
	ServersWith(ctx context.Context, pluginID string) ([]string, error)
}

// Reviews é a decisão do time sobre uma ficha.
type Reviews struct {
	store reviewStore
	pub   Publisher
	team  Team
}

func NewReviews(store reviewStore, pub Publisher, team Team) *Reviews {
	return &Reviews{store: store, pub: pub, team: team}
}

// Review registra a decisão do time e avisa os servidores que têm o plugin.
func (s *Reviews) Review(ctx context.Context, userID, pluginID string, to Status, note *string) (Plugin, error) {
	if !s.team.Has(userID) {
		return Plugin{}, ErrForbidden
	}
	if err := checkPluginID(pluginID); err != nil {
		return Plugin{}, err
	}
	cur, err := s.store.Get(ctx, pluginID)
	if err != nil {
		return Plugin{}, err
	}
	if !CanTransition(cur.Status, to) {
		return Plugin{}, ErrInvalidTransition
	}
	if err := ValidateNote(cur.Status, to, note); err != nil {
		return Plugin{}, err
	}
	p, err := s.store.SetReview(ctx, pluginID, to, note, userID)
	if err != nil {
		return Plugin{}, err
	}
	servers, err := s.store.ServersWith(ctx, pluginID)
	if err != nil {
		// A decisão já foi salva: refazer cairia em ErrInvalidTransition.
		log.Printf("plugin: revisão de %s salva, mas listar servidores falhou: %v", pluginID, err)
		return p, nil
	}
	for _, id := range servers {
		emitChanged(s.pub, "server:"+id, id)
	}
	return p, nil
}
