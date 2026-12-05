package creditos

import (
	"context"
	"errors"
	"fmt"
	"log"
	"time"

	"github.com/google/uuid"
)

// Prazos da recarga na tela. O Stripe recebe um minuto a mais (ele exige no
// mínimo 30 pelo relógio dele); na cripto vale o prazo que a NOWPayments
// devolver.
const (
	stripeTTL   = 30 * time.Minute
	stripeSlack = time.Minute
	cryptoTTL   = 60 * time.Minute
)

// CreateInput: o pedido de recarga. Method (pix, card, crypto) é o meio
// escolhido; sem ele vale Provider, como nos apps antigos (vazio ou stripe
// = a página do Stripe com Pix e cartão; nowpayments = cripto). Coin só na
// cripto; GiftTo é o amigo que ganha o presente (vazio = para mim) e
// Message, a mensagem opcional do presente (mesma regra da transferência).
type CreateInput struct {
	AmountCents int    `json:"amount_cents"`
	Method      string `json:"method"`
	Provider    string `json:"provider"`
	Coin        string `json:"coin"`
	GiftTo      string `json:"gift_to"`
	Message     string `json:"message"`
}

// NotEligibleError: a conta não pode recarregar; Reason é o motivo da tela
// (bot, guest, email). errors.Is(err, ErrNotEligible) vale.
type NotEligibleError struct{ Reason string }

func (e *NotEligibleError) Error() string        { return ErrNotEligible.Error() + ": " + e.Reason }
func (e *NotEligibleError) Is(target error) bool { return target == ErrNotEligible }

// BlockedReason: o motivo de um ErrNotEligible ("" para outros erros).
func BlockedReason(err error) string {
	var ne *NotEligibleError
	if errors.As(err, &ne) {
		return ne.Reason
	}
	return ""
}

// blockedReason: bot, convidado e e-mail não confirmado, nessa ordem.
func blockedReason(a Account) string {
	switch {
	case a.IsBot:
		return BlockedBot
	case a.IsGuest:
		return BlockedGuest
	case !a.EmailVerified:
		return BlockedEmail
	}
	return ""
}

// saveTimeout: prazo para gravar o resultado da cobrança depois que o
// pedido de quem recarrega já acabou.
const saveTimeout = 5 * time.Second

// detached: um contexto que não morre com o pedido (a pessoa fechou a
// janela durante a chamada ao provedor), com prazo curto.
func detached(ctx context.Context) (context.Context, context.CancelFunc) {
	return context.WithTimeout(context.WithoutCancel(ctx), saveTimeout)
}

// CreateTopUp valida o pedido, grava a recarga pendente e cria a cobrança
// no provedor. Se o provedor falhar, a recarga vira failed (nunca fica
// pendente sem cobrança) e o erro volta. A cobrança e a falha são gravadas
// mesmo se o pedido for cancelado no meio da chamada ao provedor.
func (s *Service) CreateTopUp(ctx context.Context, userID string, in CreateInput) (TopUp, error) {
	name, method := route(in)
	p := s.providers[name]
	if p == nil {
		return TopUp{}, ErrProviderOff
	}
	msg, err := giftMessage(in)
	if err != nil {
		return TopUp{}, err
	}
	if err := s.validate(ctx, userID, name, in); err != nil {
		return TopUp{}, err
	}
	now := s.now()
	t := TopUp{ID: uuid.NewString(), UserID: userID, Provider: name, Method: method, AmountCents: in.AmountCents, Status: StatusPending, CreatedAt: now,
		BeneficiaryID: in.GiftTo, Gift: in.GiftTo != "", GiftMessage: msg}
	t.ExpiresAt = now.Add(ttlOf(name))
	if err := s.store.CreateTopUp(ctx, t); err != nil {
		return TopUp{}, err
	}
	ch, err := p.CreateCharge(ctx, s.chargeRequest(t, in.Coin))
	save, cancel := detached(ctx)
	defer cancel()
	if err != nil {
		return TopUp{}, s.fail(save, t, err)
	}
	if !ch.ExpiresAt.IsZero() {
		t.ExpiresAt = ch.ExpiresAt
	}
	ch.ExpiresAt = t.ExpiresAt
	if err := s.store.SetCharge(save, t.ID, ch); err != nil {
		return TopUp{}, s.fail(save, t, err)
	}
	t.ProviderRef, t.URL, t.Pay, t.Pix = ch.Ref, ch.URL, ch.Pay, ch.Pix
	return t, nil
}

// route: o provedor e o meio gravado de um pedido. O meio escolhido manda;
// sem ele, o provider do app antigo (o meio da página antiga só se sabe
// quando o pagamento entra). Meio desconhecido não tem provedor
// (ErrProviderOff).
func route(in CreateInput) (provider, method string) {
	switch in.Method {
	case MethodPix:
		return ProviderStripePix, MethodPix
	case MethodCard:
		return ProviderStripe, MethodCard
	case MethodCrypto:
		return ProviderNowPayments, MethodCrypto
	case "":
	default:
		return "", ""
	}
	switch in.Provider {
	case "", ProviderStripe:
		return ProviderStripe, ""
	case ProviderNowPayments:
		return ProviderNowPayments, MethodCrypto
	}
	return "", ""
}

// validate: valor, conta, amigo do presente, pendentes e, na cripto,
// moeda e mínimo.
func (s *Service) validate(ctx context.Context, userID, provider string, in CreateInput) error {
	if !ValidAmount(in.AmountCents) {
		return ErrInvalidAmount
	}
	acc, err := s.store.Account(ctx, userID)
	if err != nil {
		return err
	}
	if reason := blockedReason(acc); reason != "" {
		return &NotEligibleError{Reason: reason}
	}
	if err := s.checkGift(ctx, userID, in.GiftTo); err != nil {
		return err
	}
	n, err := s.store.CountPending(ctx, userID, s.now())
	if err != nil {
		return err
	}
	if n >= MaxPending {
		return ErrTooManyPending
	}
	if provider == ProviderNowPayments {
		return s.checkCoin(ctx, in.Coin, in.AmountCents)
	}
	return nil
}

// checkGift: o presente vai para um amigo com conta real, nunca para si
// mesmo. Sem GiftTo, a recarga é para quem paga.
func (s *Service) checkGift(ctx context.Context, userID, giftTo string) error {
	if giftTo == "" {
		return nil
	}
	if giftTo == userID {
		return ErrSameUser
	}
	return s.checkRecipient(ctx, userID, giftTo)
}

// giftMessage: a mensagem do presente já limpa (CleanMessage); acima de 80
// caracteres, ErrInvalidMessage. Recarga para mim não guarda mensagem.
func giftMessage(in CreateInput) (string, error) {
	msg, ok := CleanMessage(in.Message)
	if !ok {
		return "", ErrInvalidMessage
	}
	if in.GiftTo == "" {
		return "", nil
	}
	return msg, nil
}

func ttlOf(provider string) time.Duration {
	if provider == ProviderNowPayments {
		return cryptoTTL
	}
	return stripeTTL
}

func (s *Service) chargeRequest(t TopUp, coin string) ChargeRequest {
	r := ChargeRequest{
		TopUpID: t.ID, AmountCents: t.AmountCents, ExpiresAt: t.ExpiresAt, Coin: coin,
		SuccessURL: s.appURL + "/creditos/retorno?recarga=" + t.ID,
		CancelURL:  s.appURL + "/creditos/retorno?cancelada=1",
	}
	if t.Provider != ProviderNowPayments {
		r.ExpiresAt = r.ExpiresAt.Add(stripeSlack)
		r.Coin = ""
	}
	if t.Method == MethodCard {
		r.Method = MethodCard
	}
	return r
}

// fail marca a recarga como failed e devolve o erro da criação.
func (s *Service) fail(ctx context.Context, t TopUp, cause error) error {
	if _, err := s.store.Commit(ctx, t.ID, StatusPending, Change{Status: StatusFailed}); err != nil {
		log.Printf("[creditos] marcar recarga %s como falha: %v", t.ID, err)
	}
	return fmt.Errorf("criar cobrança (%s): %w", t.Provider, cause)
}
