package palpite

import (
	"context"
	"log"

	"gin-quickstart/backend/internal/platform/wsevent"
)

// Eventos: palpite:update vai para a sala call:<id> (o palpite sem a aposta
// de ninguém); palpite:pontos vai para a sala user:<id> com o saldo novo
// (points, em pontos inteiros, e balance_cents, o exato).
const (
	EventUpdate = "palpite:update"
	EventPoints = "palpite:pontos"
)

// publishUpdate relê o palpite (com as apostas sem dono e a projeção) e
// manda para a call.
func (s *Service) publishUpdate(ctx context.Context, id string) {
	p, err := s.view(ctx, id, "")
	if err != nil {
		log.Printf("[palpite] reler %s para avisar: %v", id, err)
		return
	}
	s.broadcast(p)
}

// broadcast: sem prévia, para a sala da call; com a prévia do time, só para
// a sala de cada participante que vê os palpites (quem é de fora está na
// mesma sala da call e não pode receber o palpite).
func (s *Service) broadcast(p Palpite) {
	p = withAuto(p)
	p.My = nil
	if p.CancelRequest != nil {
		req := *p.CancelRequest
		req.Mine = ""
		p.CancelRequest = &req
	}
	event := wsevent.Marshal(EventUpdate, map[string]any{"palpite": p})
	if s.visible == nil {
		s.pub.BroadcastToCall(p.CallID, event)
		return
	}
	for _, userID := range s.calls.ParticipantIDs(p.CallID) {
		if s.visible(userID) {
			s.pub.SendToUser(userID, event)
		}
	}
}

func (s *Service) publishPoints(userID string, cents int64) {
	s.pub.SendToUser(userID, wsevent.Marshal(EventPoints, map[string]any{"points": wholePoints(cents), "balance_cents": cents}))
}

// publishAndView avisa a call e devolve o palpite como quem pediu o vê.
func (s *Service) publishAndView(ctx context.Context, id, userID string) (Palpite, error) {
	p, err := s.view(ctx, id, userID)
	if err != nil {
		return Palpite{}, err
	}
	s.broadcast(p)
	return p, nil
}
