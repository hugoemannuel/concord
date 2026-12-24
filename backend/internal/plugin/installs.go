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
	ListServer(ctx context.Context, serverID, userID string, hosted bool) ([]ServerPlugin, error)
	SetEnabled(ctx context.Context, serverID, userID, pluginID string, c Choice) error
	MemberServers(ctx context.Context, userID, pluginID string) ([]Target, error)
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

// ServerPlugins lista os plugins do servidor para um membro. hosted falso é o app
// antigo, que não sabe avisar "não verificado" nem pedir permissão.
func (s *Installs) ServerPlugins(ctx context.Context, serverID, userID string, hosted bool) ([]ServerPlugin, error) {
	if err := checkServerID(serverID); err != nil {
		return nil, err
	}
	if _, err := s.perms.ServerPerms(ctx, serverID, userID); err != nil {
		return nil, err
	}
	list, err := s.store.ListServer(ctx, serverID, userID, hosted)
	if err != nil {
		return nil, err
	}
	out := make([]ServerPlugin, 0, len(list))
	for _, p := range list {
		p.Plugin = p.ForOthers()
		out = append(out, p)
	}
	return out, nil
}

// Target é um servidor em que a pessoa pode instalar o plugin.
type Target struct {
	ID        string  `json:"id"`
	Name      string  `json:"name"`
	IconURL   *string `json:"icon_url"`
	Installed bool    `json:"installed"`
}

// Targets: os servidores que a pessoa gerencia, com o aviso de já instalado.
func (s *Installs) Targets(ctx context.Context, userID, pluginID string) ([]Target, error) {
	if err := checkPluginID(pluginID); err != nil {
		return nil, err
	}
	servers, err := s.store.MemberServers(ctx, userID, pluginID)
	if err != nil {
		return nil, err
	}
	out := []Target{}
	for _, t := range servers {
		if s.perms.Require(ctx, t.ID, userID, permission.ManageServer) == nil {
			out = append(out, t)
		}
	}
	return out, nil
}

// Install põe no servidor um plugin da vitrine, um da própria pessoa ou um cujo
// autor ligou o link.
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
	if err := installable(p, userID); err != nil {
		return err
	}
	if err := s.store.Install(ctx, serverID, pluginID, userID); err != nil {
		return err
	}
	emitChanged(s.pub, "server:"+serverID, serverID)
	return nil
}

// installable: o hospedado que a pessoa não pode ver é como se não existisse; o
// de URL sem aprovação continua respondendo que falta aprovar.
func installable(p Plugin, userID string) error {
	switch {
	case p.Status == StatusRemoved:
		return ErrRemoved
	case p.OpenTo(userID):
		return nil
	case p.Source == SourceHosted:
		return ErrNotFound
	}
	return ErrNotApproved
}

// Uninstall tira o plugin do servidor (com as escolhas dos membros e o que ele guardou); ficha inexistente dá ErrNotFound.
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
func (s *Installs) SetEnabled(ctx context.Context, serverID, userID, pluginID string, c Choice) error {
	if err := checkIDs(serverID, pluginID); err != nil {
		return err
	}
	if _, err := s.perms.ServerPerms(ctx, serverID, userID); err != nil {
		return err
	}
	if err := s.store.SetEnabled(ctx, serverID, userID, pluginID, c); err != nil {
		return err
	}
	emitChanged(s.pub, "user:"+userID, serverID)
	return nil
}
