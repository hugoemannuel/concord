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

// AdmitQuietly é o Admit sem contar a ninguém (boas-vindas no #avisos, auditoria,
// bots): a pessoa ainda não escolheu entrar. Quando escolher, Announce.
func (s *Service) AdmitQuietly(ctx context.Context, serverID, userID string) error {
	member, err := s.enter(ctx, serverID, userID, nil)
	if err == nil {
		s.publishJoin(serverID, member, true)
	}
	return err
}

// Announce conta a chegada de quem entrou pelo AdmitQuietly e decidiu ficar.
func (s *Service) Announce(ctx context.Context, serverID, userID string) error {
	member, err := s.repository.FindMemberByUserID(ctx, serverID, userID)
	if err != nil {
		return err
	}
	if s.publisher != nil {
		s.publisher.PublishMemberArrived(MemberJoinEvent{ServerID: serverID, Member: *member})
	}
	s.notifyMemberJoined(ctx, serverID, *member)
	return nil
}

// publishJoin avisa quem está com o servidor aberto (nil: não deu para ler o membro).
func (s *Service) publishJoin(serverID string, member *ServerMember, quiet bool) {
	if s.publisher != nil && member != nil {
		s.publisher.PublishMemberJoin(MemberJoinEvent{ServerID: serverID, Member: *member, Quiet: quiet})
	}
}

// JoinStep roda na transação que grava o membro, logo depois dele: o que precisa
// nascer junto com a entrada (as boas-vindas por fazer, ADR 0119).
type JoinStep func(ctx context.Context, tx pgx.Tx, serverID, userID string) error

// SetJoinStep registra o passo da entrada (só no boot).
func (s *Service) SetJoinStep(step JoinStep) { s.joinStep = step }

// AddJoinStep encadeia mais um passo da entrada (só no boot), na ordem dada.
func (s *Service) AddJoinStep(step JoinStep) {
	if step == nil {
		return
	}
	prev := s.joinStep
	if prev == nil {
		s.joinStep = step
		return
	}
	s.joinStep = func(ctx context.Context, tx pgx.Tx, serverID, userID string) error {
		if err := prev(ctx, tx, serverID, userID); err != nil {
			return err
		}
		return step(ctx, tx, serverID, userID)
	}
}

// admit: spend (nil = nada a gastar) roda na transação que grava o membro.
func (s *Service) admit(ctx context.Context, serverID, userID string, spend func(pgx.Tx) error) error {
	member, err := s.enter(ctx, serverID, userID, spend)
	if err != nil || member == nil {
		return err
	}
	s.publishJoin(serverID, member, false)
	s.notifyMemberJoined(ctx, serverID, *member)
	return nil
}

// canEnter recusa quem já é membro e quem está banido.
func (s *Service) canEnter(ctx context.Context, serverID, userID string) error {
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
	return nil
}

// enter grava o membro. nil sem erro: entrou, mas não deu para ler o membro.
func (s *Service) enter(ctx context.Context, serverID, userID string, spend func(pgx.Tx) error) (*ServerMember, error) {
	if err := s.canEnter(ctx, serverID, userID); err != nil {
		return nil, err
	}
	if err := s.repository.AddMemberSpending(ctx, serverID, userID, spend, s.joinStep); err != nil {
		return nil, err
	}
	// A prévia do convite mostra o número de membros: entrou, conta já.
	s.previews.forgetServer(serverID)
	member, err := s.repository.FindMemberByUserID(ctx, serverID, userID)
	if err != nil {
		return nil, nil
	}
	return member, nil
}
