package apoio

import (
	"context"
	"fmt"
	"log"
	"strings"
	"time"
)

const closeEvery = time.Minute

// Run confere a cada minuto se a campanha chegou ao fim (como a votação do nome).
func (s *Service) Run(ctx context.Context) {
	if s.endsAt == nil {
		return
	}
	ticker := time.NewTicker(closeEvery)
	defer ticker.Stop()
	for {
		if err := s.closeIfDue(ctx, s.now()); err != nil {
			log.Printf("[apoio] fechamento: %v", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

// closeIfDue fecha a campanha uma vez: reconfere os Pix pendentes dos
// últimos 30 minutos, grava o top 10 na badge e só então marca como fechada
// (falha na badge tenta de novo no próximo minuto). Depois avisa todo mundo.
func (s *Service) closeIfDue(ctx context.Context, now time.Time) error {
	if s.endsAt == nil || now.Before(*s.endsAt) {
		return nil
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if closed, err := s.store.ClosedAt(ctx, CampaignKey); err != nil || closed != nil {
		return err
	}
	if err := s.syncPending(ctx); err != nil {
		return err
	}
	ranked, err := s.ranked(ctx)
	if err != nil {
		return err
	}
	if err := s.setBadge(ctx, TopIDs(ranked)); err != nil {
		return err
	}
	if marked, err := s.store.MarkClosed(ctx, CampaignKey, now); err != nil || !marked {
		return err
	}
	s.announceClose(ctx, ranked)
	return nil
}

// syncPending: Pix pago perto do fim cujo aviso ainda não chegou. Se o
// provedor não responder sobre algum, o fechamento espera o próximo minuto
// (fechar sem ele tiraria a badge de quem pagou no prazo).
func (s *Service) syncPending(ctx context.Context) error {
	if s.provider == nil {
		return nil
	}
	pending, err := s.store.PendingSince(ctx, CampaignKey, s.endsAt.Add(-ChargeTTL))
	if err != nil {
		return err
	}
	for _, d := range pending {
		// Pago sem data informada (AbacatePay) e achado agora: conta no prazo.
		if err := s.syncLocked(ctx, d.PaymentID, *s.endsAt); err != nil {
			return fmt.Errorf("conferir %s no fechamento: %w", d.ID, err)
		}
	}
	return nil
}

func (s *Service) setBadge(ctx context.Context, ids []string) error {
	if s.badge == nil {
		return nil
	}
	_, _, err := s.badge.SetCoracao(ctx, CampaignKey, ids)
	return err
}

func (s *Service) announceClose(ctx context.Context, ranked []Total) {
	for i, t := range ranked {
		if i < Slots {
			s.notify(ctx, t.UserID, closedWinnerText(i+1))
		} else {
			s.notify(ctx, t.UserID, closedSupporterText)
		}
	}
	top := s.winnerEntries(ctx)
	s.pub.BroadcastAll(s.updateEvent(top))
	summary := s.techSummary(ranked, top)
	for _, id := range s.tech {
		s.notify(ctx, id, summary)
	}
}

func (s *Service) winnerEntries(ctx context.Context) []RankEntry {
	top, err := s.store.Winners(ctx, CampaignKey)
	if err != nil {
		log.Printf("[apoio] top 10 final: %v", err)
	}
	return top
}

// techSummary: só para o time, com valores.
func (s *Service) techSummary(ranked []Total, top []RankEntry) string {
	total := 0
	for _, t := range ranked {
		total += t.TotalCents
	}
	names := make(map[string]string, len(top))
	for _, e := range top {
		names[e.UserID] = e.Username
	}
	var b strings.Builder
	fmt.Fprintf(&b, "A campanha de apoio fechou: %s de %d apoiadores.", formatBRL(total), len(ranked))
	for i, t := range ranked {
		if i >= Slots {
			break
		}
		fmt.Fprintf(&b, "\n%dº %s: %s", i+1, nameOr(names[t.UserID], t.UserID), formatBRL(t.TotalCents))
	}
	return b.String()
}

func nameOr(name, id string) string {
	if name == "" {
		return id
	}
	return name
}

// reshuffle: um estorno depois do fechamento muda quem está no top 10. A
// badge acompanha o dinheiro: quem saiu perde, quem entrou ganha, e só esses
// dois recebem DM.
func (s *Service) reshuffle(ctx context.Context) error {
	if s.badge == nil {
		return nil
	}
	ranked, err := s.ranked(ctx)
	if err != nil {
		return err
	}
	ids := TopIDs(ranked)
	gained, lost, err := s.badge.SetCoracao(ctx, CampaignKey, ids)
	if err != nil {
		return err
	}
	for _, id := range lost {
		s.notify(ctx, id, lostSpotText)
	}
	for _, id := range gained {
		s.notify(ctx, id, gainedSpotText(PositionOf(ranked, id)))
	}
	s.pub.BroadcastAll(s.updateEvent(s.winnerEntries(ctx)))
	return nil
}
