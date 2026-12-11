package apoio

import (
	"context"
	"errors"
	"log"
	"time"

	"gin-quickstart/backend/internal/platform/wsevent"
)

const (
	EventUpdate = "apoio:update"
	EventPaid   = "apoio:paid"
)

// Sync confere um pagamento no provedor e aplica o status na doação. É a
// entrada do webhook: o corpo do aviso nunca é confiado, só o que o provedor
// devolve. Referência desconhecida ou valor diferente só vão para o log (sem
// erro, para o provedor não ficar tentando de novo); erro do provedor ou do
// banco volta, para tentar de novo.
func (s *Service) Sync(ctx context.Context, paymentID string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.syncLocked(ctx, paymentID, s.now())
}

// syncLocked: o Sync com s.mu já travado (o fechamento usa). paidFallback é a
// hora de pagamento quando o provedor não diz (AbacatePay).
func (s *Service) syncLocked(ctx context.Context, paymentID string, paidFallback time.Time) error {
	if s.provider == nil {
		return ErrDisabled
	}
	p, err := s.provider.GetPayment(ctx, paymentID)
	if err != nil {
		return err
	}
	d, err := s.store.DonationByPayment(ctx, p.ID)
	if errors.Is(err, ErrNotFound) {
		log.Printf("[apoio] pagamento %s que não é de nenhuma doação", p.ID)
		return nil
	}
	if err != nil {
		return err
	}
	if !matches(p, d) {
		log.Printf("[apoio] pagamento %s não bate com a doação %s", p.ID, d.ID)
		return nil
	}
	return s.apply(ctx, d, p, paidFallback)
}

// matches: o que o provedor informa (referência e valor; a AbacatePay não
// informa nenhum dos dois) bate com a doação gravada.
func matches(p ProviderPayment, d Donation) bool {
	if p.ExternalRef != "" && p.ExternalRef != d.ID {
		return false
	}
	return p.AmountCents == 0 || p.AmountCents == d.AmountCents
}

// apply grava o status novo; os efeitos rodam uma vez só, na transição.
func (s *Service) apply(ctx context.Context, d Donation, p ProviderPayment, paidFallback time.Time) error {
	status := p.Status
	paidAt := p.ApprovedAt
	if status == StatusApproved && paidAt == nil {
		paidAt = &paidFallback
	}
	changed, err := s.store.UpdateStatus(ctx, d.ID, status, paidAt)
	if err != nil || !changed {
		return err
	}
	switch {
	case status == StatusApproved && d.Status != StatusDisputed:
		s.onApproved(ctx, d)
	case status == StatusApproved, status == StatusRefunded, status == StatusDisputed:
		s.onRankChanged(ctx)
	}
	return nil
}

func (s *Service) onApproved(ctx context.Context, d Donation) {
	closed, _ := s.store.ClosedAt(ctx, CampaignKey)
	pos := 0
	if closed == nil {
		pos = s.positionOf(ctx, d.UserID)
		s.broadcastTop(ctx)
	}
	s.pub.SendToUser(d.UserID, wsevent.Marshal(EventPaid, map[string]any{"id": d.ID, "position": pos}))
	s.notify(ctx, d.UserID, paidText(d.AmountCents, pos))
}

// onRankChanged: estorno, disputa ou disputa derrubada. Depois do fechamento,
// recalcula o top 10 (a badge acompanha o dinheiro).
func (s *Service) onRankChanged(ctx context.Context) {
	if closed, _ := s.store.ClosedAt(ctx, CampaignKey); closed != nil {
		if err := s.reshuffle(ctx); err != nil {
			log.Printf("[apoio] ranking depois do estorno: %v", err)
		}
		return
	}
	s.broadcastTop(ctx)
}

// broadcastTop avisa todo mundo do ranking novo (sem valores).
func (s *Service) broadcastTop(ctx context.Context) {
	ranked, err := s.ranked(ctx)
	if err != nil {
		return
	}
	top, err := s.entries(ctx, TopIDs(ranked))
	if err != nil {
		return
	}
	s.pub.BroadcastAll(s.updateEvent(top))
}

func (s *Service) updateEvent(top []RankEntry) []byte {
	return wsevent.Marshal(EventUpdate, map[string]any{"top": publicTop(top)})
}

func (s *Service) notify(ctx context.Context, userID, text string) {
	if s.notifier == nil || userID == "" {
		return
	}
	if err := s.notifier.Notify(ctx, userID, text); err != nil {
		log.Printf("[apoio] DM para %s: %v", userID, err)
	}
}
