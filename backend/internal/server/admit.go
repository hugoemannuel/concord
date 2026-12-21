package server

import (
	"context"

	"github.com/jackc/pgx/v5"
)

// Admit coloca userID no servidor como membro: a entrada comum ao convite
// direto, ao link de convite e ao pedido de entrada aprovado. Recusa quem está
// banido (ErrBanned) e quem já é membro (ErrAlreadyMember); depois avisa o
// servidor (evento e boas-vindas).
func (s *Service) Admit(ctx context.Context, serverID, userID string) error {
	return s.admit(ctx, serverID, userID, nil)
}

// JoinStep roda na transação que grava o membro, logo depois dele: o que precisa
// nascer junto com a entrada (as boas-vindas por fazer, ADR 0119).
type JoinStep func(ctx context.Context, tx pgx.Tx, serverID, userID string) error

// SetJoinStep registra o passo da entrada (só no boot).
func (s *Service) SetJoinStep(step JoinStep) { s.joinStep = step }

// admit: spend (nil = nada a gastar) roda na transação que grava o membro.
func (s *Service) admit(ctx context.Context, serverID, userID string, spend func(pgx.Tx) error) error {
	if isMember, err := s.repository.IsMember(ctx, serverID, userID); err != nil {
		return err
	} else if isMember {
		return ErrAlreadyMember
	}
	if banned, err := s.repository.IsBanned(ctx, serverID, userID); err != nil {
		return err
	} else if banned {
		return ErrBanned
	}
	if err := s.repository.AddMemberSpending(ctx, serverID, userID, spend, s.joinStep); err != nil {
		return err
	}
	// A prévia do convite mostra o número de membros: entrou, conta já.
	s.previews.forgetServer(serverID)
	member, err := s.repository.FindMemberByUserID(ctx, serverID, userID)
	if err != nil {
		return nil
	}
	if s.publisher != nil {
		s.publisher.PublishMemberJoin(MemberJoinEvent{ServerID: serverID, Member: *member})
	}
	s.notifyMemberJoined(ctx, serverID, *member)
	return nil
}
