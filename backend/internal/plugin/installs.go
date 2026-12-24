package plugin

import (
	"context"

	"gin-quickstart/backend/internal/permission"
)

// PermissionChecker é o que as instalações usam do permission.Service.
type PermissionChecker interface {
	Require(ctx context.Context, serverID, userID string, want int64) error
	ServerPerms(ctx context.Context, serverID, userID string) (int64, error)
}

type installStore interface {
	Get(ctx context.Context, id string) (Plugin, error)
	Install(ctx context.Context, serverID, pluginID, userID string) error
	Uninstall(ctx context.Context, serverID, pluginID string) error
	ListServer(ctx context.Context, serverID, userID string) ([]ServerPlugin, error)
	SetEnabled(ctx context.Context, serverID, userID, pluginID string, on bool) error
}

// Installs é a instalação por servidor e a escolha de cada membro.
type Installs struct {
	store installStore
	perms PermissionChecker
	pub   Publisher
}

func NewInstalls(store installStore, perms PermissionChecker, pub Publisher) *Installs {
	return &Installs{store: store, perms: perms, pub: pub}
}

// ServerPlugins lista os plugins do servidor para um membro.
func (s *Installs) ServerPlugins(ctx context.Context, serverID, userID string) ([]ServerPlugin, error) {
	if err := checkServerID(serverID); err != nil {
		return nil, err
	}
	if _, err := s.perms.ServerPerms(ctx, serverID, userID); err != nil {
		return nil, err
	}
	list, err := s.store.ListServer(ctx, serverID, userID)
	if err != nil {
		return nil, err
	}
	if list == nil {
		list = []ServerPlugin{}
	}
	return list, nil
}

// Install liga um plugin aprovado ao servidor.
func (s *Installs) Install(ctx context.Context, serverID, userID, pluginID string) error {
	if err := checkIDs(serverID, pluginID); err != nil {
		return err
	}
	if err := s.perms.Require(ctx, serverID, userID, permission.ManageServer); err != nil {
		return err
	}
	p, err := s.store.Get(ctx, pluginID)
	if err != nil {
		return err
	}
	if p.Status != StatusApproved {
		return ErrNotApproved
	}
	if err := s.store.Install(ctx, serverID, pluginID, userID); err != nil {
		return err
	}
	emitChanged(s.pub, "server:"+serverID, serverID)
	return nil
}

// Uninstall tira o plugin do servidor (e as escolhas dos membros); ficha inexistente dá ErrNotFound.
func (s *Installs) Uninstall(ctx context.Context, serverID, userID, pluginID string) error {
	if err := checkIDs(serverID, pluginID); err != nil {
		return err
	}
	if err := s.perms.Require(ctx, serverID, userID, permission.ManageServer); err != nil {
		return err
	}
	if _, err := s.store.Get(ctx, pluginID); err != nil {
		return err
	}
	if err := s.store.Uninstall(ctx, serverID, pluginID); err != nil {
		return err
	}
	emitChanged(s.pub, "server:"+serverID, serverID)
	return nil
}

// SetEnabled grava a escolha do membro e avisa só os apps dele.
func (s *Installs) SetEnabled(ctx context.Context, serverID, userID, pluginID string, on bool) error {
	if err := checkIDs(serverID, pluginID); err != nil {
		return err
	}
	if _, err := s.perms.ServerPerms(ctx, serverID, userID); err != nil {
		return err
	}
	if err := s.store.SetEnabled(ctx, serverID, userID, pluginID, on); err != nil {
		return err
	}
	emitChanged(s.pub, "user:"+userID, serverID)
	return nil
}
