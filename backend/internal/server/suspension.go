package server

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
)

// Suspensão reversível de servidor (ADR 0154).
var (
	ErrServerSuspended = errors.New("este servidor está suspenso")
	ErrOfficialServer  = errors.New("o servidor oficial da Salinha não pode sofrer esta ação")
)

// userServerPublisher entrega eventos de servidor pela sala user:<uid> quando
// os membros não estão em server:<id> (servidor suspenso). Implementado pelo websocket.Hub.
type userServerPublisher interface {
	PublishServerUpdateToUsers(event UpdateEvent, userIDs []string)
	PublishServerDeleteToUsers(event DeleteEvent, userIDs []string)
}

// suspensionStore: o pedaço do Repository que suspensão, reativação e exclusão
// usam (nos testes, um fake em memória).
type suspensionStore interface {
	FindByID(ctx context.Context, id string) (*Server, error)
	Delete(ctx context.Context, id string) error
	SetSuspended(ctx context.Context, serverID, reason string) error
	ClearSuspended(ctx context.Context, serverID string) error
	ListMemberIDs(ctx context.Context, serverID string) ([]string, error)
}

// SetSuspensionHooks liga a invalidação de permissões e a revalidação das
// salas WebSocket (chamado no boot em cmd/wire_core.go).
func (s *Service) SetSuspensionHooks(perms PermissionCache, revalidate func(serverID string)) {
	s.perms = perms
	s.revalidate = revalidate
}

func (s *Service) suspensionStore() suspensionStore {
	if s.suspensions != nil {
		return s.suspensions
	}
	return s.repository
}

func (s *Service) invalidatePerms(serverID string) {
	if s.perms != nil {
		s.perms.InvalidateServer(serverID)
	} else if s.repository != nil {
		s.repository.invalidatePerms(serverID)
	}
}

// Suspend suspende o servidor com motivo visível aos membros. Ordem em tempo real:
// 1. Grava no Postgres;
// 2. Publica server:update em server:<id> (clientes abertos trocam de tela na hora);
// 3. Invalida o cache de permissões e revalida salas WebSocket (derruba server:<id> e channel:<id>).
func (s *Service) Suspend(ctx context.Context, serverID, reason string) (bool, error) {
	store := s.suspensionStore()
	srv, err := store.FindByID(ctx, serverID)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, ErrServerNotFound
	}
	if err != nil {
		return false, err
	}
	if srv.Official {
		return false, ErrOfficialServer
	}
	if srv.SuspendedAt != nil && srv.SuspendedReason == reason {
		return false, nil
	}
	if err := store.SetSuspended(ctx, serverID, reason); err != nil {
		return false, err
	}
	updated, err := store.FindByID(ctx, serverID)
	if err != nil {
		return false, err
	}
	s.afterSuspend(serverID, updated)
	return true, nil
}

func (s *Service) afterSuspend(serverID string, updated *Server) {
	s.previews.forgetServer(serverID)
	if s.publisher != nil {
		s.publisher.PublishServerUpdate(UpdateEvent{ServerID: serverID, Server: *updated})
	}
	s.invalidatePerms(serverID)
	if s.revalidate != nil {
		s.revalidate(serverID)
	}
}

// Reactivate tira a suspensão do servidor, invalida o cache de permissões e
// envia server:update aos membros via sala user:<uid>.
func (s *Service) Reactivate(ctx context.Context, serverID string) (bool, error) {
	store := s.suspensionStore()
	srv, err := store.FindByID(ctx, serverID)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, ErrServerNotFound
	}
	if err != nil {
		return false, err
	}
	if srv.SuspendedAt == nil {
		return false, nil
	}
	if err := store.ClearSuspended(ctx, serverID); err != nil {
		return false, err
	}
	updated, err := store.FindByID(ctx, serverID)
	if err != nil {
		return false, err
	}
	s.invalidatePerms(serverID)
	s.notifyReactivated(ctx, store, serverID, updated)
	return true, nil
}

func (s *Service) notifyReactivated(ctx context.Context, store suspensionStore, serverID string, updated *Server) {
	pub, ok := s.publisher.(userServerPublisher)
	if !ok {
		return
	}
	if memberIDs, err := store.ListMemberIDs(ctx, serverID); err == nil && len(memberIDs) > 0 {
		pub.PublishServerUpdateToUsers(UpdateEvent{ServerID: serverID, Server: *updated}, memberIDs)
	}
}

func (s *Service) publishDelete(srv *Server, memberIDs []string) {
	if s.publisher == nil {
		return
	}
	ev := DeleteEvent{ServerID: srv.ID}
	s.publisher.PublishServerDelete(ev)
	if srv.SuspendedAt == nil || len(memberIDs) == 0 {
		return
	}
	if pub, ok := s.publisher.(userServerPublisher); ok {
		pub.PublishServerDeleteToUsers(ev, memberIDs)
	}
}

// IsSuspended diz se o servidor está suspenso.
func (r *Repository) IsSuspended(ctx context.Context, serverID string) (bool, error) {
	var suspended bool
	err := r.db.QueryRow(ctx, `SELECT suspended_at IS NOT NULL FROM servers WHERE id = $1`, serverID).Scan(&suspended)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, nil
	}
	return suspended, err
}

// SetSuspended marca o servidor como suspenso (ou atualiza o motivo mantendo suspended_at).
func (r *Repository) SetSuspended(ctx context.Context, serverID, reason string) error {
	_, err := r.db.Exec(ctx, `
		UPDATE servers
		SET suspended_at = COALESCE(suspended_at, NOW()), suspended_reason = $2, updated_at = NOW()
		WHERE id = $1`, serverID, reason)
	return err
}

// ClearSuspended remove a suspensão do servidor.
func (r *Repository) ClearSuspended(ctx context.Context, serverID string) error {
	_, err := r.db.Exec(ctx, `
		UPDATE servers
		SET suspended_at = NULL, suspended_reason = '', updated_at = NOW()
		WHERE id = $1`, serverID)
	return err
}

// ListMemberIDs devolve os ids de todos os membros do servidor.
func (r *Repository) ListMemberIDs(ctx context.Context, serverID string) ([]string, error) {
	rows, err := r.db.Query(ctx, `SELECT user_id::text FROM server_members WHERE server_id = $1`, serverID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[string])
}
