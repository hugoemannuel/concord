package palpite

import (
	"context"
	"errors"
	"log"
	"time"
)

// tickEvery: de quanto em quanto tempo o ciclo de vida roda. Curto para os
// palpites travarem logo depois da janela (o prazo já recusa palpite
// atrasado de qualquer forma); os modos automáticos conferem a Riot só a cada
// AutoEvery por palpite.
const tickEvery = 15 * time.Second

// Run roda o ciclo de vida dos palpites até ctx acabar.
func (s *Service) Run(ctx context.Context) {
	ticker := time.NewTicker(tickEvery)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			s.tick(ctx)
		}
	}
}

// tick: uma rodada sobre todos os palpites ativos. O erro de um palpite só
// vai para o log; os outros seguem.
func (s *Service) tick(ctx context.Context) {
	active, err := s.store.Active(ctx)
	if err != nil {
		log.Printf("[palpite] ativos: %v", err)
		return
	}
	live := s.lives()
	for _, p := range active {
		if err := s.advance(ctx, p, live[liveKey(p.CallID, p.SharerID)]); err != nil {
			log.Printf("[palpite] %s: %v", p.ID, err)
		}
	}
}

func liveKey(callID, sharerID string) string { return callID + "|" + sharerID }

// lives: quem está transmitindo em cada call agora.
func (s *Service) lives() map[string]bool {
	out := map[string]bool{}
	for _, snap := range s.calls.CallSnapshots() {
		for _, sharer := range snap.ScreenSharers {
			out[liveKey(snap.CallID, sharer)] = true
		}
	}
	return out
}

// advance: acompanha o fim da live, trava o que passou da janela e encerra
// o que venceu (manual) ou confere a Riot (lol e tft).
func (s *Service) advance(ctx context.Context, p Palpite, live bool) error {
	now := s.now()
	p, err := s.trackLive(ctx, p, live, now)
	if err != nil {
		return err
	}
	if p, err = s.lockDue(ctx, p, now); err != nil {
		return err
	}
	if done, err := s.settleAgreed(ctx, p, now); err != nil || done {
		return err
	}
	if p.Mode.Automatic() {
		return s.followAuto(ctx, p, now)
	}
	if manualExpired(p, now) {
		return ignoreClosed(s.cancel(ctx, p))
	}
	return nil
}

// trackLive marca quando a live sumiu e limpa quando ela volta (sair e
// voltar recomeça a contagem dos 30 min no próximo fim).
func (s *Service) trackLive(ctx context.Context, p Palpite, live bool, now time.Time) (Palpite, error) {
	switch {
	case live && p.LiveEndedAt != nil:
		p.LiveEndedAt = nil
	case !live && p.LiveEndedAt == nil:
		p.LiveEndedAt = &now
	default:
		return p, nil
	}
	return p, s.store.SetLiveEnded(ctx, p.ID, p.LiveEndedAt)
}

// lockDue trava o aberto cuja janela acabou e avisa a call.
func (s *Service) lockDue(ctx context.Context, p Palpite, now time.Time) (Palpite, error) {
	if p.Status != StatusOpen || now.Before(p.ClosesAt) {
		return p, nil
	}
	ok, err := s.lock(ctx, p.ID, now)
	if err != nil || !ok {
		return p, err
	}
	p.Status, p.LockedAt = StatusLocked, &now
	s.publishUpdate(ctx, p.ID)
	return p, nil
}

// manualExpired: travado há 6 h sem resultado, ou live acabada há 30 min.
func manualExpired(p Palpite, now time.Time) bool {
	if p.LiveEndedAt != nil && !now.Before(p.LiveEndedAt.Add(LiveGrace)) {
		return true
	}
	return p.Status == StatusLocked && p.LockedAt != nil && !now.Before(p.LockedAt.Add(ManualTimeout))
}

// ignoreClosed: outra ação encerrou antes; para o tick não é erro.
func ignoreClosed(err error) error {
	if errors.Is(err, ErrClosed) || errors.Is(err, ErrStale) {
		return nil
	}
	return err
}
