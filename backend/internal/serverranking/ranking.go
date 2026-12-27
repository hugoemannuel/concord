package serverranking

import (
	"context"
	"sync"
	"time"

	"gin-quickstart/backend/internal/serverlevel"
	"gin-quickstart/backend/internal/serverprofile"
)

// cacheTTL: o XP de servidor muda devagar (call grava por minuto), então uma
// consulta por minuto atende todo mundo. Trocar a visibilidade esquece o
// cache (Forget), então ocultar vale na hora.
const cacheTTL = 60 * time.Second

type rankingStore interface {
	// TopServers devolve até limit servidores, do maior para o menor, sem Position e Level.
	TopServers(ctx context.Context, limit int) ([]Entry, error)
	// MineOf devolve a posição dos servidores de userID que entram no rank, sem Level.
	MineOf(ctx context.Context, userID string) ([]Mine, error)
	// MembersAmong diz de quais serverIDs userID é membro.
	MembersAmong(ctx context.Context, userID string, serverIDs []string) (map[string]bool, error)
}

// bannerSource lê o banner do perfil de cada servidor (internal/serverprofile).
type bannerSource interface {
	Banners(ctx context.Context, serverIDs []string) (map[string]serverprofile.ServerBanner, error)
}

// Service monta o rank de servidores com um cache curto do top; a censura de
// quem pede e os banners vêm depois do cache, sobre uma cópia.
type Service struct {
	store   rankingStore
	banners bannerSource
	ttl     time.Duration
	now     func() time.Time

	mu       sync.Mutex
	cached   []Entry
	cachedAt time.Time
}

func NewService(store rankingStore, banners bannerSource) *Service {
	return &Service{store: store, banners: banners, ttl: cacheTTL, now: time.Now}
}

func clampLimit(limit int) int {
	if limit <= 0 {
		return DefaultLimit
	}
	return min(limit, MaxLimit)
}

// Get devolve o top `limit` visto por userID e as posições dos servidores dele.
func (s *Service) Get(ctx context.Context, userID string, limit int) (Ranking, error) {
	top, err := s.top(ctx)
	if err != nil {
		return Ranking{}, err
	}
	page := top[:min(clampLimit(limit), len(top))]
	ids := serverIDs(page)
	members, err := s.store.MembersAmong(ctx, userID, ids)
	if err != nil {
		return Ranking{}, err
	}
	banners, err := s.banners.Banners(ctx, ids)
	if err != nil {
		return Ranking{}, err
	}
	mine, err := s.mine(ctx, userID)
	if err != nil {
		return Ranking{}, err
	}
	return Ranking{Entries: forViewer(page, members, banners), Mine: mine}, nil
}

// Listed diz se o servidor aparece com nome no rank (está no top e não é
// oculto): é quem recebe pedidos de entrada (#783).
func (s *Service) Listed(ctx context.Context, serverID string) (bool, error) {
	top, err := s.top(ctx)
	if err != nil {
		return false, err
	}
	for _, e := range top {
		if e.ServerID == serverID {
			return e.show, nil
		}
	}
	return false, nil
}

// Forget descarta o top em cache: a próxima consulta relê do banco.
func (s *Service) Forget() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.cached = nil
}

// top devolve o top do cache, recarregando quando vence. Erro não vai para o cache.
func (s *Service) top(ctx context.Context) ([]Entry, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.cached != nil && s.now().Sub(s.cachedAt) < s.ttl {
		return s.cached, nil
	}
	rows, err := s.store.TopServers(ctx, MaxLimit)
	if err != nil {
		return nil, err
	}
	top := make([]Entry, len(rows))
	for i, row := range rows {
		row.Position = i + 1
		row.Level, _, _ = serverlevel.FromXP(row.XP)
		top[i] = row
	}
	s.cached, s.cachedAt = top, s.now()
	return top, nil
}

func (s *Service) mine(ctx context.Context, userID string) ([]Mine, error) {
	rows, err := s.store.MineOf(ctx, userID)
	if err != nil {
		return nil, err
	}
	out := make([]Mine, len(rows))
	for i, m := range rows {
		m.Level, _, _ = serverlevel.FromXP(m.XP)
		out[i] = m
	}
	return out, nil
}

func serverIDs(entries []Entry) []string {
	ids := make([]string, len(entries))
	for i, e := range entries {
		ids[i] = e.ServerID
	}
	return ids
}
