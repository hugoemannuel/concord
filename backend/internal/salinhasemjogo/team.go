package salinhasemjogo

import (
	"context"

	"gin-quickstart/backend/internal/permission"
)

// Kick tira alguém do time. Do lado A, quem publicou (ou Gerenciar servidor do
// servidor da partida); do lado B, quem aceitou (ou Gerenciar servidor de lá).
// O primeiro de cada lado não sai assim: cancela ou desfaz o aceite.
func (s *Service) Kick(ctx context.Context, actorID, matchID, targetID string) error {
	m, seats, err := s.openMatch(ctx, matchID)
	if err != nil {
		return err
	}
	seat := seatOf(seats, targetID)
	if seat == nil {
		return ErrNotFound
	}
	if seat.Position == 0 || !s.leadsSide(ctx, m, seats, seat.Side, actorID) {
		return ErrForbidden
	}
	freed, err := s.store.Release(ctx, m.ID, targetID)
	if err != nil {
		return err
	}
	s.endAccess(ctx, *freed)
	s.dm(ctx, targetID, kickedText(*m, s.serverName(ctx, sideServerOr(m, seat.Side))))
	s.changed(m.ID)
	return nil
}

// leadsSide: actorID é o primeiro do lado ou gerencia o servidor daquele lado.
func (s *Service) leadsSide(ctx context.Context, m *Match, seats []Seat, side Side, actorID string) bool {
	if holds(seats, side, 0, actorID) {
		return true
	}
	serverID, err := sideServer(m, side)
	return err == nil && s.deps.Perms.Require(ctx, serverID, actorID, permission.ManageServer) == nil
}

func sideServerOr(m *Match, side Side) string {
	if id, err := sideServer(m, side); err == nil {
		return id
	}
	return m.ServerID
}

func seatOf(seats []Seat, userID string) *Seat {
	for i := range seats {
		if seats[i].UserID != nil && *seats[i].UserID == userID {
			return &seats[i]
		}
	}
	return nil
}
