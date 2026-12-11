package rankprivacy

import "context"

type store interface {
	ShowInRankings(ctx context.Context, userID string) (bool, error)
	// SetShowInRankings grava e devolve o valor de antes.
	SetShowInRankings(ctx context.Context, userID string, show bool) (bool, error)
}

// Visibility lê e grava a opção da própria pessoa.
type Visibility struct {
	store     store
	listeners *Listeners
}

func NewVisibility(store store, listeners *Listeners) *Visibility {
	return &Visibility{store: store, listeners: listeners}
}

func (v *Visibility) Get(ctx context.Context, userID string) (bool, error) {
	return v.store.ShowInRankings(ctx, userID)
}

// Set grava a opção; os ranks só são avisados quando ela muda.
func (v *Visibility) Set(ctx context.Context, userID string, show bool) error {
	before, err := v.store.SetShowInRankings(ctx, userID, show)
	if err == nil && before != show {
		v.listeners.Changed(ctx)
	}
	return err
}
