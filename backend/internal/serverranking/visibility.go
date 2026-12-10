package serverranking

import (
	"context"

	"gin-quickstart/backend/internal/audit"
)

// AuditRecorder grava no registro de auditoria do servidor (audit.Recorder).
type AuditRecorder interface {
	Record(ctx context.Context, e audit.Event)
}

type visibilityStore interface {
	ShowInRanking(ctx context.Context, serverID string) (bool, error)
	// SetShowInRanking grava e devolve o valor de antes e o nome do servidor.
	SetShowInRanking(ctx context.Context, serverID string, show bool) (bool, string, error)
}

// Visibility é a opção "mostrar nome e ícone no rank global" de cada servidor.
// Quem pode mudar é conferido no handler (Gerenciar servidor).
type Visibility struct {
	store visibilityStore
	audit AuditRecorder
}

func NewVisibility(store visibilityStore, audit AuditRecorder) *Visibility {
	return &Visibility{store: store, audit: audit}
}

func (v *Visibility) Get(ctx context.Context, serverID string) (bool, error) {
	return v.store.ShowInRanking(ctx, serverID)
}

// Set grava a opção; o registro de auditoria só ganha linha quando muda.
func (v *Visibility) Set(ctx context.Context, serverID, actorID string, show bool) error {
	before, name, err := v.store.SetShowInRanking(ctx, serverID, show)
	if err != nil || before == show || v.audit == nil {
		return err
	}
	v.audit.Record(ctx, audit.Event{
		ServerID: serverID, ActorID: actorID, Action: audit.ServerUpdate,
		TargetType: audit.TargetServer, TargetID: serverID, TargetName: name,
		Changes: audit.Diff(nil, "show_in_ranking", before, show),
	})
	return nil
}
