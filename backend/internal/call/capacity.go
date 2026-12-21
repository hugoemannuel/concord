package call

import (
	"context"
	"errors"
	"time"

	"gin-quickstart/backend/internal/bot"
	"gin-quickstart/backend/internal/permission"
)

// Limite de pessoas no canal de voz (ADR 0111). A vaga é conferida e ocupada
// no mesmo s.mu (seatLocked): de duas pessoas na última vaga, só uma entra.
// Passa do limite quem tem MOVE_MEMBERS no canal, quem um moderador moveu e
// quem caiu sem querer e está voltando. Ninguém sai porque o limite diminuiu.

// ErrChannelFull: o canal de voz chegou ao limite. Com maiúscula: o app mostra o
// texto como veio.
var ErrChannelFull = errors.New("Esse canal está cheio")

// occupancyLocked: quantas vagas estão ocupadas (visitante conta, bot não).
func occupancyLocked(ac *activeCall) int {
	n := 0
	for userID := range ac.participants {
		if !bot.IsBot(userID) {
			n++
		}
	}
	return n
}

// hasRoomLocked: cabe mais esta pessoa? (sob s.mu)
func hasRoomLocked(ac *activeCall, e entry, now time.Time) bool {
	if e.limit <= 0 || now.Before(ac.returning[e.userID]) {
		return true
	}
	return occupancyLocked(ac) < e.limit
}

// letBackLocked: quem caiu sem querer (rede, atualização do app) volta até
// `until` sem bater na porta e mesmo que a sala tenha enchido (sob s.mu).
func letBackLocked(ac *activeCall, userID string, until time.Time) {
	admitLocked(ac, userID, until)
	if ac.returning == nil {
		ac.returning = make(map[string]time.Time)
	}
	ac.returning[userID] = until
}

// limitFor: o limite que vale para userID no canal (0 = nenhum).
func (s *Service) limitFor(ctx context.Context, channelID string, limit int, userID string) int {
	if limit <= 0 || s.perms == nil {
		return limit
	}
	if perms, err := s.channelPerms(ctx, channelID, userID); err == nil && permission.Has(perms, permission.MoveMembers) {
		return 0
	}
	return limit
}

// requireRoom recusa quem não caberia agora na chamada (bater na porta, aceitar
// um pedido, abrir um convite). Quem decide de fato é a entrada (seatLocked):
// aqui, canal que não deu para ler não barra ninguém.
func (s *Service) requireRoom(ctx context.Context, callID, userID string) error {
	channelID, _, err := s.channelScope(callID)
	if err != nil {
		return err
	}
	ch, err := s.findChannel(ctx, channelID)
	if err != nil {
		return nil
	}
	e := entry{userID: userID, limit: s.limitFor(ctx, channelID, ch.UserLimit, userID)}

	s.mu.RLock()
	defer s.mu.RUnlock()
	ac, ok := s.calls[callID]
	if !ok {
		return ErrNotFound
	}
	if _, in := ac.participants[userID]; !in && !hasRoomLocked(ac, e, time.Now()) {
		return ErrChannelFull
	}
	return nil
}
