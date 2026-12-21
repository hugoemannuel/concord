package serverstats

import (
	"context"
	"errors"
	"slices"

	"gin-quickstart/backend/internal/permission"
)

var (
	ErrInvalidPeriod  = errors.New("período inválido")
	ErrServerNotFound = errors.New("server not found")
)

// Permissions é o que a leitura usa do permission.Service.
type Permissions interface {
	Require(ctx context.Context, serverID, userID string, want int64) error
	Snapshot(ctx context.Context, serverID string) (*permission.Snapshot, error)
}

type reportStore interface {
	Window(ctx context.Context, serverID string, days int) (window, error)
	Load(ctx context.Context, serverID string, w window, visible []string) (reportData, error)
}

// Service monta as estatísticas para quem tem Gerenciar servidor.
type Service struct {
	store reportStore
	perms Permissions
}

func NewService(store reportStore, perms Permissions) *Service {
	return &Service{store: store, perms: perms}
}

// Report: sem permissão, nem chega ao banco. Só entram os canais que userID vê.
func (s *Service) Report(ctx context.Context, serverID, userID string, days int) (Report, error) {
	if !slices.Contains(Periods, days) {
		return Report{}, ErrInvalidPeriod
	}
	if err := s.perms.Require(ctx, serverID, userID, permission.ManageServer); err != nil {
		return Report{}, err
	}
	snap, err := s.perms.Snapshot(ctx, serverID)
	if err != nil {
		return Report{}, err
	}
	visible := []string{}
	for id := range snap.VisibleChannels(userID) {
		visible = append(visible, id)
	}
	w, err := s.store.Window(ctx, serverID, days)
	if err != nil {
		return Report{}, err
	}
	data, err := s.store.Load(ctx, serverID, w, visible)
	if err != nil {
		return Report{}, err
	}
	return buildReport(w, data), nil
}
