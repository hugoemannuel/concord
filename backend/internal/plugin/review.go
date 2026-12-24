package plugin

import (
	"context"
	"log"
	"strings"

	"gin-quickstart/backend/internal/platform/wsevent"
)

type reviewStore interface {
	Get(ctx context.Context, id string) (Plugin, error)
	SetReview(ctx context.Context, cur Plugin, d Decision, reviewerID string) (Plugin, error)
	ServersWith(ctx context.Context, pluginID string) ([]string, error)
	ReviewQueue(ctx context.Context) ([]Plugin, error)
	Search(ctx context.Context, q string) ([]Plugin, error)
}

// Reviews é o trabalho do time: a fila, a busca e a decisão sobre cada ficha.
type Reviews struct {
	store reviewStore
	pub   Publisher
	team  Team
}

func NewReviews(store reviewStore, pub Publisher, team Team) *Reviews {
	return &Reviews{store: store, pub: pub, team: team}
}

// Queue: o que espera a decisão do time.
func (s *Reviews) Queue(ctx context.Context, userID string) ([]Plugin, error) {
	if !s.team.Has(userID) {
		return nil, ErrForbidden
	}
	return orEmpty(s.store.ReviewQueue(ctx))
}

// Search acha qualquer plugin, para o time tirar do ar ou devolver.
func (s *Reviews) Search(ctx context.Context, userID, q string) ([]Plugin, error) {
	if !s.team.Has(userID) {
		return nil, ErrForbidden
	}
	return orEmpty(s.store.Search(ctx, strings.TrimPrefix(strings.TrimSpace(q), "@")))
}

func orEmpty(list []Plugin, err error) ([]Plugin, error) {
	if list == nil {
		list = []Plugin{}
	}
	return list, err
}

// Review registra a decisão do time e avisa o autor e os servidores que têm o plugin.
func (s *Reviews) Review(ctx context.Context, userID, pluginID string, d Decision) (Plugin, error) {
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
	if err := checkDecision(cur, d); err != nil {
		return Plugin{}, err
	}
	p, err := s.store.SetReview(ctx, cur, d, userID)
	if err != nil {
		return Plugin{}, err
	}
	s.announce(ctx, p)
	return p, nil
}

func (s *Reviews) announce(ctx context.Context, p Plugin) {
	s.pub.BroadcastToRoom("user:"+p.AuthorID, wsevent.Marshal(EventReviewed, map[string]string{"plugin_id": p.ID}))
	servers, err := s.store.ServersWith(ctx, p.ID)
	if err != nil {
		// A decisão já foi salva: refazer cairia em ErrInvalidTransition.
		log.Printf("plugin: revisão de %s salva, mas listar servidores falhou: %v", p.ID, err)
		return
	}
	emitServers(s.pub, servers)
}
