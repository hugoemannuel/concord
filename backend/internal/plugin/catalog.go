package plugin

import "context"

type catalogStore interface {
	Create(ctx context.Context, authorID string, d Draft) (Plugin, error)
	List(ctx context.Context, includeAll bool) ([]Plugin, error)
}

// Catalog é o cadastro por URL e a lista de fichas.
type Catalog struct {
	store catalogStore
	team  Team
}

func NewCatalog(store catalogStore, team Team) *Catalog {
	return &Catalog{store: store, team: team}
}

// Create valida e grava a ficha como pendente.
func (s *Catalog) Create(ctx context.Context, userID string, d Draft) (Plugin, error) {
	d, err := ValidateDraft(d)
	if err != nil {
		return Plugin{}, err
	}
	return s.store.Create(ctx, userID, d)
}

// List: o time vê todas as fichas; os outros, só as aprovadas.
func (s *Catalog) List(ctx context.Context, userID string) ([]Plugin, error) {
	list, err := s.store.List(ctx, s.team.Has(userID))
	if err != nil {
		return nil, err
	}
	if list == nil {
		list = []Plugin{}
	}
	return list, nil
}
