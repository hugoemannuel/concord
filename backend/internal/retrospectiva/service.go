package retrospectiva

import (
	"context"
	"fmt"
	"strings"
	"time"

	"gin-quickstart/backend/internal/badge"
	"gin-quickstart/backend/internal/permission"
)

const (
	// cacheTTL: por quanto tempo os números de uma pessoa (e as posições de
	// todos) ficam guardados.
	cacheTTL = 10 * time.Minute
	// queryTimeout: o prazo de todas as consultas de um pedido.
	queryTimeout = 5 * time.Second
)

type store interface {
	Account(ctx context.Context, userID string) (account, error)
	Messages(ctx context.Context, userID string, p period) (int, *DayCount, error)
	TopPlace(ctx context.Context, userID string, p period) (*placeRow, error)
	Slots(ctx context.Context, userID string, p period) ([]slot, error)
	Voice(ctx context.Context, userID string, p period) (total, longest int64, err error)
	People(ctx context.Context, userID string, p period) (int, error)
	Companion(ctx context.Context, userID string, p period) (*Companion, error)
	RecentLives(ctx context.Context, userID string, p period) (int, error)
	ReactionsGiven(ctx context.Context, userID string, p period) (int, *Favorite, error)
	ReactionsReceived(ctx context.Context, userID string, p period) (int, error)
	Friends(ctx context.Context, userID string, p period) (int, error)
	Distributions(ctx context.Context, p period) (map[string]distribution, error)
}

// Badges: os badges da própria pessoa, com o dia de cada tier (badge.Service).
type BadgeSource interface {
	Own(ctx context.Context, userID string) ([]badge.Badge, error)
}

// Permissions: quem vê cada canal (permission.Service).
type Permissions interface {
	Snapshot(ctx context.Context, serverID string) (*permission.Snapshot, error)
}

type Service struct {
	store   store
	badges  BadgeSource
	perms   Permissions
	team    map[string]bool
	now     func() time.Time
	stories *cache[*Story]
	ranks   *cache[map[string]distribution]
}

// NewService: teamIDs (TECH_TEAM_USER_IDS) conferem antes de abrir.
func NewService(s store, badges BadgeSource, perms Permissions, teamIDs []string) *Service {
	team := make(map[string]bool, len(teamIDs))
	for _, id := range teamIDs {
		team[normalID(id)] = true
	}
	return &Service{
		store: s, badges: badges, perms: perms, team: team, now: time.Now,
		stories: newCache[*Story](cacheTTL), ranks: newCache[map[string]distribution](cacheTTL),
	}
}

func normalID(id string) string { return strings.ToLower(strings.TrimSpace(id)) }

// Window: se a retrospectiva está aberta para userID. Quem não tem (visitante
// é barrado na rota; bot não usa o app) nem chega a contar nada aqui.
func (s *Service) Window(userID string) Window {
	return windowAt(s.now(), s.team[normalID(userID)])
}

// Report: os números de userID, se estiver aberta. Quem criou a conta depois
// do ano não tem o que ver.
func (s *Service) Report(ctx context.Context, userID string) (Report, error) {
	w := s.Window(userID)
	if !w.Open {
		return Report{Window: w}, nil
	}
	now := s.now()
	if story, ok := s.stories.get(userID, now); ok {
		return Report{w, story}, nil
	}
	ctx, cancel := context.WithTimeout(ctx, queryTimeout)
	defer cancel()
	story, err := s.story(ctx, userID, now)
	if err != nil {
		return Report{}, err
	}
	if story == nil {
		return Report{Window: Window{Year: w.Year}}, nil
	}
	s.stories.put(userID, story, now)
	return Report{w, story}, nil
}

func (s *Service) story(ctx context.Context, userID string, now time.Time) (*Story, error) {
	acc, err := s.store.Account(ctx, userID)
	if err != nil {
		return nil, err
	}
	if !acc.Eligible {
		return nil, ErrNotEligible
	}
	r := raw{account: acc, period: periodAt(now)}
	if !acc.CreatedAt.Before(r.period.To) {
		return nil, nil
	}
	if err := s.load(ctx, userID, now, &r); err != nil {
		return nil, err
	}
	return buildStory(r), nil
}

// load preenche r; para no primeiro erro (a história sai inteira ou não sai).
func (s *Service) load(ctx context.Context, userID string, now time.Time, r *raw) error {
	p := r.period
	steps := []func() error{
		func() (err error) { r.messages, r.busiest, err = s.store.Messages(ctx, userID, p); return },
		func() (err error) { r.place, err = s.place(ctx, userID, p); return },
		func() (err error) { r.slots, err = s.store.Slots(ctx, userID, p); return },
		func() (err error) { r.voiceSum, r.voiceLongest, err = s.store.Voice(ctx, userID, p); return },
		func() (err error) { r.people, err = s.store.People(ctx, userID, p); return },
		func() (err error) { r.companion, err = s.store.Companion(ctx, userID, p); return },
		func() (err error) { r.recentLives, err = s.store.RecentLives(ctx, userID, p); return },
		func() (err error) { r.given, r.favorite, err = s.store.ReactionsGiven(ctx, userID, p); return },
		func() (err error) { r.received, err = s.store.ReactionsReceived(ctx, userID, p); return },
		func() (err error) { r.friends, err = s.store.Friends(ctx, userID, p); return },
		func() (err error) { r.distributions, err = s.distributions(ctx, now, p); return },
		func() (err error) { r.badges, err = s.badges.Own(ctx, userID); return },
	}
	for _, step := range steps {
		if err := step(); err != nil {
			return err
		}
	}
	return nil
}

// place: o canal campeão, só se a pessoa ainda o vê e dá para citar o nome.
func (s *Service) place(ctx context.Context, userID string, p period) (*Place, error) {
	row, err := s.store.TopPlace(ctx, userID, p)
	if err != nil || row == nil || !row.Citable {
		return nil, err
	}
	snap, err := s.perms.Snapshot(ctx, row.ServerID)
	if err != nil {
		return nil, fmt.Errorf("retrospectiva, permissões: %w", err)
	}
	if !snap.CanView(row.ChannelID, userID) {
		return nil, nil
	}
	return &row.Place, nil
}

// distributions: uma conta só para todos, refeita a cada cacheTTL.
func (s *Service) distributions(ctx context.Context, now time.Time, p period) (map[string]distribution, error) {
	const all = "todos"
	if d, ok := s.ranks.get(all, now); ok {
		return d, nil
	}
	d, err := s.store.Distributions(ctx, p)
	if err == nil {
		s.ranks.put(all, d, now)
	}
	return d, err
}
