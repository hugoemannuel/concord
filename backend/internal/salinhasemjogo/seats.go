package salinhasemjogo

import (
	"context"

	"gin-quickstart/backend/internal/permission"
)

// SeatInput é o pedido de pegar lugar ou aceitar desafio. Origin é o endereço
// que o app usou, para o link da DM abrir no mesmo servidor.
type SeatInput struct {
	UserID   string
	MatchID  string
	Side     Side
	ServerID string
	Origin   string
}

// openMatch: a partida ainda aberta e antes do horário.
func (s *Service) openMatch(ctx context.Context, id string) (*Match, []Seat, error) {
	m, seats, err := s.store.Get(ctx, id)
	if err != nil {
		return nil, nil, err
	}
	if m.Status != statusOpen || !s.now().Before(m.StartsAt) {
		return nil, nil, ErrGone
	}
	return m, seats, nil
}

// Claim: pega o primeiro lugar livre. Nas vagas, qualquer conta não banida do
// servidor que publicou; no duelo, só membro do servidor daquele lado.
func (s *Service) Claim(ctx context.Context, in SeatInput) (*MatchView, error) {
	m, _, err := s.openMatch(ctx, in.MatchID)
	if err != nil {
		return nil, err
	}
	if m.Audience == AudienceServer {
		if err := s.requireMember(ctx, m.ServerID, in.UserID); err != nil {
			return nil, err
		}
		if err := s.deps.Perms.RequireChannel(ctx, m.ChannelID, in.UserID, permission.ViewChannel|permission.Connect); err != nil {
			return nil, mapPermErr(err)
		}
	}
	side, err := s.sideFor(ctx, m, in)
	if err != nil {
		return nil, err
	}
	if err := s.notBanned(ctx, m.ServerID, in.UserID); err != nil {
		return nil, err
	}
	return s.take(ctx, m, side, in)
}

// take pega o lugar, dá o acesso e avisa os apps.
func (s *Service) take(ctx context.Context, m *Match, side Side, in SeatInput) (*MatchView, error) {
	if _, err := s.store.Claim(ctx, m.ID, side, in.UserID); err != nil {
		return nil, err
	}
	if err := s.grantAccess(ctx, m, in.UserID, in.Origin); err != nil {
		s.changed(m.ID)
		return nil, err
	}
	s.warnCaptain(ctx, *m, side, in.UserID)
	s.changed(m.ID)
	return s.view(ctx, *m)
}

// sideFor: nas vagas o lado é sempre A; no duelo, o lado pedido, se a pessoa é
// membro do servidor dele.
func (s *Service) sideFor(ctx context.Context, m *Match, in SeatInput) (Side, error) {
	if m.Kind == KindVagas {
		return SideA, nil
	}
	serverID, err := sideServer(m, in.Side)
	if err != nil {
		return "", err
	}
	return in.Side, s.requireMember(ctx, serverID, in.UserID)
}

func sideServer(m *Match, side Side) (string, error) {
	switch side {
	case SideA:
		return m.ServerID, nil
	case SideB:
		if m.ChallengerServerID == nil {
			return "", ErrNoChallenger
		}
		return *m.ChallengerServerID, nil
	}
	return "", ErrForbidden
}

func (s *Service) requireMember(ctx context.Context, serverID, userID string) error {
	ok, err := s.deps.Members.IsMember(ctx, serverID, userID)
	if err != nil {
		return err
	}
	if !ok {
		return ErrNotMember
	}
	return nil
}

func (s *Service) notBanned(ctx context.Context, serverID, userID string) error {
	banned, err := s.deps.Members.IsBanned(ctx, serverID, userID)
	if err != nil {
		return err
	}
	if banned {
		return ErrBanned
	}
	return nil
}

// Release solta o lugar. O primeiro de cada lado (quem publicou e quem aceitou
// o desafio) não solta: cancela a partida ou desfaz o aceite.
func (s *Service) Release(ctx context.Context, userID, matchID string) error {
	m, seats, err := s.openMatch(ctx, matchID)
	if err != nil {
		return err
	}
	if holds(seats, SideA, 0, userID) || holds(seats, SideB, 0, userID) {
		return ErrForbidden
	}
	seat, err := s.store.Release(ctx, m.ID, userID)
	if err != nil {
		return err
	}
	s.endAccess(ctx, *seat)
	s.changed(m.ID)
	return nil
}

// AcceptChallenge: quem gerencia outro servidor participante aceita o duelo em
// nome dele e fica com o primeiro lugar do lado B. O time dele é chamado no
// canal do servidor e quem já está no lado A recebe o aviso.
func (s *Service) AcceptChallenge(ctx context.Context, in SeatInput) (*MatchView, error) {
	m, _, err := s.openMatch(ctx, in.MatchID)
	if err != nil {
		return nil, err
	}
	if err := s.canChallenge(ctx, m, in); err != nil {
		return nil, err
	}
	ok, err := s.store.SetChallenger(ctx, m.ID, in.ServerID)
	if err != nil {
		return nil, err
	}
	if !ok {
		return nil, ErrAlreadyAccepted
	}
	m.ChallengerServerID = &in.ServerID
	view, err := s.take(ctx, m, SideB, in)
	if err != nil {
		// Sem capitão o aceite não vale: o desafio volta a ficar aberto.
		if _, clrErr := s.store.ClearChallenger(ctx, m.ID); clrErr != nil {
			return nil, clrErr
		}
		s.changed(m.ID)
		return nil, err
	}
	s.announceAccepted(ctx, *m, in.UserID, in.ServerID)
	s.warnAccepted(ctx, *m)
	return view, nil
}

func (s *Service) canChallenge(ctx context.Context, m *Match, in SeatInput) error {
	switch {
	case m.Kind != KindDuelo:
		return ErrNotDuel
	case m.ChallengerServerID != nil:
		return ErrAlreadyAccepted
	case in.ServerID == m.ServerID:
		return ErrSameServer
	}
	if err := s.participating(ctx, in.ServerID); err != nil {
		return err
	}
	if err := s.requireMember(ctx, in.ServerID, in.UserID); err != nil {
		return err
	}
	if err := s.notBanned(ctx, m.ServerID, in.UserID); err != nil {
		return err
	}
	// Aceitar fala pelo servidor inteiro: só quem pode gerenciá-lo.
	if err := s.deps.Perms.Require(ctx, in.ServerID, in.UserID, permission.ManageServer); err != nil {
		return ErrCannotAccept
	}
	return nil
}

// UndoChallenge: quem aceitou (ou Gerenciar servidor no servidor que aceitou)
// desfaz o aceite. O lado B inteiro é liberado e avisado.
func (s *Service) UndoChallenge(ctx context.Context, userID, matchID string) error {
	m, seats, err := s.openMatch(ctx, matchID)
	if err != nil {
		return err
	}
	if m.ChallengerServerID == nil {
		return ErrNoChallenger
	}
	if !holds(seats, SideB, 0, userID) {
		if err := s.deps.Perms.Require(ctx, *m.ChallengerServerID, userID, permission.ManageServer); err != nil {
			return ErrForbidden
		}
	}
	freed, err := s.store.ClearChallenger(ctx, m.ID)
	if err != nil {
		return err
	}
	text := challengeUndoneText(*m, s.serverName(ctx, *m.ChallengerServerID))
	for _, seat := range freed {
		s.endAccess(ctx, seat)
		if seat.UserID != nil && *seat.UserID != userID {
			s.dm(ctx, *seat.UserID, text)
		}
	}
	s.changed(m.ID)
	return nil
}

func holds(seats []Seat, side Side, pos int, userID string) bool {
	for _, st := range seats {
		if st.Side == side && st.Position == pos && st.UserID != nil && *st.UserID == userID {
			return true
		}
	}
	return false
}
