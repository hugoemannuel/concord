package palpite

import (
	"context"
	"log"

	"gin-quickstart/backend/internal/platform/wsevent"
)

// Eventos: palpite:update vai para a sala call:<id> (o palpite sem a aposta
// de ninguém); palpite:pontos vai para a sala user:<id> com o saldo novo.
const (
	EventUpdate = "palpite:update"
	EventPoints = "palpite:pontos"
)

// publishUpdate relê o palpite e manda para a call.
func (s *Service) publishUpdate(ctx context.Context, id string) {
	p, err := s.store.Get(ctx, id)
	if err != nil {
		log.Printf("[palpite] reler %s para avisar: %v", id, err)
		return
	}
	s.broadcast(p)
}

func (s *Service) broadcast(p Palpite) {
	p = withAuto(p)
	p.My = nil
	s.pub.BroadcastToCall(p.CallID, wsevent.Marshal(EventUpdate, map[string]any{"palpite": p}))
}

func (s *Service) publishPoints(userID string, points int64) {
	s.pub.SendToUser(userID, wsevent.Marshal(EventPoints, map[string]any{"points": points}))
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
