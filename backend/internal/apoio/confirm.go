package apoio

import (
	"context"
	"errors"
	"log"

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
	return s.syncLocked(ctx, paymentID)
}

// syncLocked: o Sync com s.mu já travado (o fechamento usa).
func (s *Service) syncLocked(ctx context.Context, paymentID string) error {
	if s.provider == nil {
		return ErrDisabled
	}
	p, err := s.provider.GetPayment(ctx, paymentID)
	if err != nil {
		return err
	}
	d, err := s.store.Donation(ctx, p.ExternalRef)
	if errors.Is(err, ErrNotFound) {
		log.Printf("[apoio] pagamento %s com referência desconhecida", p.ID)
		return nil
	}
	if err != nil {
		return err
	}
	if p.ID != d.PaymentID || p.AmountCents != d.AmountCents {
		log.Printf("[apoio] pagamento %s não bate com a doação %s", p.ID, d.ID)
		return nil
	}
	return s.apply(ctx, d, p)
}

// apply grava o status novo; os efeitos rodam uma vez só, na transição.
func (s *Service) apply(ctx context.Context, d Donation, p ProviderPayment) error {
	status := MapStatus(p.Status)
	paidAt := p.ApprovedAt
	if status == StatusApproved && paidAt == nil {
		now := s.now()
		paidAt = &now
	}
	changed, err := s.store.UpdateStatus(ctx, d.ID, status, paidAt)
	if err != nil || !changed {
		return err
	}
	switch status {
	case StatusApproved:
		s.onApproved(ctx, d)
	case StatusRefunded:
		s.onRefunded(ctx)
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

func (s *Service) onRefunded(ctx context.Context) {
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
	return wsevent.Marshal(EventUpdate, map[string]any{"top": top})
}

func (s *Service) notify(ctx context.Context, userID, text string) {
	if s.notifier == nil || userID == "" {
		return
	}
	if err := s.notifier.Notify(ctx, userID, text); err != nil {
		log.Printf("[apoio] DM para %s: %v", userID, err)
	}
}
