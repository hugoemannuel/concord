package server

import (
	"context"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/permission"
)

// Bot da comunidade no servidor. Entra pela instalação (botapp), nunca por
// convite, e não passa pelas boas-vindas nem pelas regras.

// AdmitBot grava o bot como membro e roda step na mesma transação (o cargo e o
// aceite). Não avisa ninguém: quem instala publica o cargo e o membro na ordem.
func (s *Service) AdmitBot(ctx context.Context, serverID, botID string, step JoinStep) (*ServerMember, error) {
	banned, err := s.repository.IsBanned(ctx, serverID, botID)
	if err != nil {
		return nil, err
	}
	if banned {
		return nil, ErrBanned
	}
	if err := s.repository.AddMemberSpending(ctx, serverID, botID, nil, step); err != nil {
		return nil, err
	}
	s.previews.forgetServer(serverID)
	return s.repository.FindMemberByUserID(ctx, serverID, botID)
}

// RemoveBot tira o bot do servidor. Pede Gerenciar servidor, como a instalação;
// a hierarquia de cargos não conta (o cargo do bot pode estar acima).
func (m *Moderation) RemoveBot(ctx context.Context, serverID, actorID, botID string) error {
	snap, err := m.perms.Snapshot(ctx, serverID)
	if err != nil {
		return err
	}
	if !snap.IsMember(actorID) {
		return permission.ErrNotMember
	}
	if !permission.Has(snap.Server(actorID), permission.ManageServer) {
		return permission.ErrMissingPermission
	}
	if !snap.IsMember(botID) {
		return ErrMemberNotFound
	}
	if err := m.store.RemoveMember(ctx, serverID, botID); err != nil {
		return err
	}
	record(ctx, m.audit, memberEvent(serverID, actorID, audit.BotRemove, botID))
	m.removed(ctx, serverID, botID, RemovedKick)
	return nil
}
