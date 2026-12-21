package call

import (
	"context"
	"log"
	"time"

	"gin-quickstart/backend/internal/channel"

	"github.com/google/uuid"
)

// Entrar na chamada de um canal de voz (ou abri-la). Extraído do service.go.

func (s *Service) StartChannel(ctx context.Context, initiatorID string, channelID string) (*Call, error) {
	return s.startChannel(ctx, initiatorID, channelID, false)
}

// startChannel entra (ou cria) a chamada do canal. moved: um moderador está
// movendo a pessoa (passa por sala trancada e cheia).
func (s *Service) startChannel(ctx context.Context, initiatorID string, channelID string, moved bool) (*Call, error) {
	ch, err := s.findChannel(ctx, channelID)
	if err != nil {
		return nil, ErrNotFound
	}
	if err := s.requireConnect(ctx, ch.ID, initiatorID); err != nil {
		return nil, err
	}
	e, err := s.newEntry(ctx, initiatorID)
	if err != nil {
		return nil, err
	}
	e.bypassLock = moved
	if !moved {
		e.limit = s.limitFor(ctx, ch.ID, ch.UserLimit, initiatorID)
	}
	return s.enterChannel(ctx, ch, e)
}

// enterChannel ocupa a vaga na chamada do canal, abrindo-a se não há nenhuma.
// Conferir a porta e entrar acontecem no mesmo s.mu: duas pessoas chegando
// juntas nunca abrem duas chamadas nem disputam a mesma vaga.
func (s *Service) enterChannel(ctx context.Context, ch *channel.Channel, e entry) (*Call, error) {
	s.mu.Lock()
	if call, busy, err := s.alreadyInCallLocked(e.userID, ch.ID); busy {
		s.mu.Unlock()
		return call, err
	}
	ac := s.findActiveByScopeLocked(TypeChannel, ch.ID)
	opened := ac == nil
	if opened {
		ac = s.openChannelCallLocked(ch, e.userID)
	}
	st, err := s.seatLocked(ac, e, time.Now())
	s.mu.Unlock()
	if err != nil || st == nil {
		return ac.info, err
	}

	if opened {
		s.saveCall(ctx, st.call)
		close(ac.saved)
	}
	s.finishJoin(ctx, st)
	return ac.info, nil
}

// alreadyInCallLocked: quem já está numa chamada não abre outra. Na deste
// canal, devolve ela mesma; em outra, ErrBusy. busy = false se está livre.
func (s *Service) alreadyInCallLocked(userID, channelID string) (call *Call, busy bool, err error) {
	callID, ok := s.busy[userID]
	if !ok {
		return nil, false, nil
	}
	existing := s.calls[callID]
	if existing != nil && existing.info.ChannelID != nil && *existing.info.ChannelID == channelID {
		return existing.info, true, nil
	}
	return nil, true, ErrBusy
}

// openChannelCallLocked cria a chamada do canal em memória (ainda sem ninguém).
func (s *Service) openChannelCallLocked(ch *channel.Channel, initiatorID string) *activeCall {
	ac := &activeCall{
		info: &Call{
			ID:          uuid.New().String(),
			Type:        TypeChannel,
			ChannelID:   &ch.ID,
			ServerID:    &ch.ServerID,
			InitiatorID: initiatorID,
			Status:      StatusActive,
			// Já na memória: o aviso da entrada sai com ele (o cronômetro da lista).
			StartedAt: time.Now(),
		},
		participants: make(map[string]*participantState),
		saved:        make(chan struct{}),
	}
	s.calls[ac.info.ID] = ac
	return ac
}

// saveCall grava a chamada nova. Recebe uma cópia: a da memória já é lida por outros.
func (s *Service) saveCall(ctx context.Context, call Call) {
	if s.repository == nil {
		return
	}
	if err := s.repository.Create(ctx, &call); err != nil {
		log.Printf("[call] persist call %s failed: %v", call.ID, err)
	}
}
