package plugin

import "context"

type catalogStore interface {
	Get(ctx context.Context, id string) (Plugin, error)
	List(ctx context.Context, f ListFilter) ([]Plugin, error)
	ListByAuthor(ctx context.Context, authorID string) ([]Plugin, error)
}

// Catalog são as listas de fichas e quem pode ver cada uma.
type Catalog struct {
	store catalogStore
	team  Team
}

func NewCatalog(store catalogStore, team Team) *Catalog {
	return &Catalog{store: store, team: team}
}

// List é a vitrine. hosted falso é o app antigo: só os de URL e, para o time,
// também os que não foram aprovados (a revisão dele era por ali).
func (s *Catalog) List(ctx context.Context, userID string, hosted bool) ([]Plugin, error) {
	list, err := s.store.List(ctx, ListFilter{Hosted: hosted, All: !hosted && s.team.Has(userID)})
	if err != nil {
		return nil, err
	}
	out := make([]Plugin, 0, len(list))
	for _, p := range list {
		out = append(out, p.ForOthers())
	}
	return out, nil
}

// Mine: os plugins da pessoa, em qualquer estado.
func (s *Catalog) Mine(ctx context.Context, userID string) ([]Plugin, error) {
	list, err := s.store.ListByAuthor(ctx, userID)
	if list == nil {
		list = []Plugin{}
	}
	return list, err
}

// Get abre a ficha para quem pode: o autor, o time, ou qualquer pessoa quando
// está na vitrine ou com o link ligado. Fora disso, é como se não existisse.
func (s *Catalog) Get(ctx context.Context, userID, pluginID string) (Plugin, error) {
	if err := checkPluginID(pluginID); err != nil {
		return Plugin{}, err
	}
	p, err := s.store.Get(ctx, pluginID)
	if err != nil {
		return Plugin{}, err
	}
	if p.AuthorID == userID || s.team.Has(userID) {
		return p, nil
	}
	if !p.OpenTo(userID) {
		return Plugin{}, ErrNotFound
	}
	return p.ForOthers(), nil
}
