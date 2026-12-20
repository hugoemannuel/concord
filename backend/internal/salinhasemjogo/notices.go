package salinhasemjogo

import (
	"context"

	"gin-quickstart/backend/internal/platform/wsevent"
)

// notice: o aviso na tela de uma pessoa (o app mostra um toast com "Ver partida").
func (s *Service) notice(userID, matchID, text string) {
	s.deps.Pub.BroadcastToRoom("user:"+userID, wsevent.Marshal("salinhas:notice", map[string]string{
		"match_id": matchID, "text": text,
	}))
}

// warnCaptain avisa o primeiro do lado (quem publicou ou quem aceitou) que
// alguém entrou no time dele.
func (s *Service) warnCaptain(ctx context.Context, m Match, side Side, userID string) {
	_, seats, err := s.store.Get(ctx, m.ID)
	if err != nil {
		return
	}
	captain := captainOf(seats, side)
	if captain == "" || captain == userID {
		return
	}
	s.notice(captain, m.ID, seatTakenNotice(m, s.userName(ctx, userID)))
}

// warnAccepted avisa quem já está no lado A que o desafio foi aceito.
func (s *Service) warnAccepted(ctx context.Context, m Match) {
	_, seats, err := s.store.Get(ctx, m.ID)
	if err != nil || m.ChallengerServerID == nil {
		return
	}
	text := acceptedNotice(m, s.serverName(ctx, *m.ChallengerServerID))
	for _, st := range seats {
		if st.Side == SideA && st.UserID != nil {
			s.notice(*st.UserID, m.ID, text)
		}
	}
}

func captainOf(seats []Seat, side Side) string {
	for _, st := range seats {
		if st.Side == side && st.Position == 0 && st.UserID != nil {
			return *st.UserID
		}
	}
	return ""
}
