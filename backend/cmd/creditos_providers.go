package main

import (
	"context"
	"errors"
	"fmt"
	"log"
	"net/http"
	"strings"
	"time"

	"gin-quickstart/backend/internal/creditos"
	"gin-quickstart/backend/internal/platform/nowpayments"
	"gin-quickstart/backend/internal/platform/stripe"
)

// creditosProviders: Stripe com STRIPE_SECRET_KEY (a página hospedada e o
// Pix dentro do app, creditos_pix.go), NOWPayments com
// NOWPAYMENTS_API_KEY (npBase opcional, para o sandbox). Sem chave, o
// provedor fica de fora; sem nenhum, a recarga fica desligada. ADR 0079/0080.
func creditosProviders(stripeKey, npKey, npBase string) (map[string]creditos.Provider, creditos.MinSource) {
	providers := map[string]creditos.Provider{}
	var mins creditos.MinSource
	if key := strings.TrimSpace(stripeKey); key != "" {
		client := stripe.New(key)
		providers[creditos.ProviderStripe] = stripeProvider{client: client}
		providers[creditos.ProviderStripePix] = pixProvider{client: client}
	}
	if key := strings.TrimSpace(npKey); key != "" {
		client := nowpayments.New(key)
		if base := strings.TrimSpace(npBase); base != "" {
			client = nowpayments.NewWithBase(key, base, &http.Client{Timeout: 15 * time.Second})
		}
		providers[creditos.ProviderNowPayments] = nowProvider{client: client}
		mins = client
	}
	return providers, mins
}

// Valores fixos das cobranças do Stripe (spec): nome do produto (e
// descrição do Pix no app) e prazo do código Pix, na página ou no app.
const (
	creditosProductName = "Créditos Salinha"
	pixExpiresSeconds   = 1800
)

// stripeProvider adapta o Checkout hospedado do Stripe.
type stripeProvider struct {
	client *stripe.Client
}

// CreateCharge: o prazo da tela fica o da recarga (ExpiresAt zero); o
// Stripe recebe o minuto a mais que o serviço já somou. Cartão: a página só
// com cartão (e sem a opção do Pix); sem meio, a do painel (Pix e cartão).
func (p stripeProvider) CreateCharge(ctx context.Context, r creditos.ChargeRequest) (creditos.Charge, error) {
	req := stripe.SessionRequest{
		TopUpID: r.TopUpID, AmountCents: r.AmountCents, ProductName: creditosProductName, ExpiresAt: r.ExpiresAt,
		PixExpiresSeconds: pixExpiresSeconds, SuccessURL: r.SuccessURL, CancelURL: r.CancelURL,
	}
	if r.Method == creditos.MethodCard {
		req.AllowedMethods, req.PixExpiresSeconds = []string{"card"}, 0
	}
	s, err := p.client.CreateSession(ctx, req)
	return creditos.Charge{Ref: s.ID, URL: s.URL}, err
}

// CancelCharge expira a sessão (paga ou já encerrada, o Stripe recusa).
func (p stripeProvider) CancelCharge(ctx context.Context, ref string) error {
	return p.client.ExpireSession(ctx, ref)
}

// GetCharge lê a sessão com o pagamento e, se pago, os estornos e a disputa.
func (p stripeProvider) GetCharge(ctx context.Context, ref string) (creditos.ChargeState, error) {
	s, err := p.client.GetSession(ctx, ref)
	if err != nil {
		return creditos.ChargeState{}, err
	}
	st := creditos.ChargeState{Status: stripeStatus(s), TopUpID: s.ClientReferenceID, AmountCents: s.AmountTotal, Currency: s.Currency}
	pi := s.PaymentIntent
	if pi != nil {
		st.PaymentRef = pi.ID
	}
	if pi != nil && pi.Charge != nil {
		paid := pi.Charge.Created
		st.Method, st.PaidAt = pi.Charge.Method, &paid
	}
	if st.Status != creditos.StatusPaid || pi == nil {
		return st, nil
	}
	return withRefundsAndDispute(ctx, p.client, st, pi.ID)
}

// withRefundsAndDispute: os estornos e a disputa do pagamento pago (página
// hospedada ou Pix no app).
func withRefundsAndDispute(ctx context.Context, client *stripe.Client, st creditos.ChargeState, paymentIntentID string) (creditos.ChargeState, error) {
	refunds, err := client.Refunds(ctx, paymentIntentID)
	if err != nil {
		return st, err
	}
	for _, r := range refunds {
		st.Refunds = append(st.Refunds, creditos.Refund{Ref: r.ID, Cents: r.Amount, State: refundState(r.Status)})
	}
	disputes, err := client.Disputes(ctx, paymentIntentID)
	st.Dispute = firstDispute(disputes)
	return st, err
}

// stripeStatus: pago só com payment_status = paid; expirada pelo Stripe;
// sessão completa com o pagamento cancelado ou recusado (Pix que venceu)
// falhou; o resto segue pendente.
func stripeStatus(s stripe.Session) creditos.Status {
	switch {
	case s.PaymentStatus == "paid":
		return creditos.StatusPaid
	case s.Status == "expired":
		return creditos.StatusExpired
	case s.Status == "complete" && s.PaymentIntent != nil &&
		(s.PaymentIntent.Status == "canceled" || s.PaymentIntent.Status == "requires_payment_method"):
		return creditos.StatusFailed
	}
	return creditos.StatusPending
}

func refundState(status string) creditos.RefundState {
	switch status {
	case "succeeded":
		return creditos.RefundDone
	case "failed", "canceled":
		return creditos.RefundFailed
	}
	return creditos.RefundPending
}

// firstDispute: a primeira disputa de verdade. Consulta prévia do cartão
// (warning_*) e disputa evitada (prevented) não retiram dinheiro e ficam de
// fora; se houver devolução, ela vem pelo caminho do estorno.
func firstDispute(disputes []stripe.Dispute) *creditos.Dispute {
	for _, d := range disputes {
		if strings.HasPrefix(d.Status, "warning_") || d.Status == "prevented" {
			continue
		}
		return &creditos.Dispute{
			Ref: d.ID, Cents: d.Amount, Withdrawn: true,
			Reinstated: d.Status == "won", Closed: d.Status == "won" || d.Status == "lost",
		}
	}
	return nil
}

// nowProvider adapta a NOWPayments (cripto).
type nowProvider struct {
	client *nowpayments.Client
}

func (p nowProvider) CreateCharge(ctx context.Context, r creditos.ChargeRequest) (creditos.Charge, error) {
	pay, err := p.client.CreatePayment(ctx, nowpayments.PaymentRequest{
		OrderID: r.TopUpID, PriceCents: r.AmountCents, Coin: r.Coin, Description: creditosProductName,
		SuccessURL: r.SuccessURL, CancelURL: r.CancelURL,
	})
	if errors.Is(err, nowpayments.ErrBelowMinimum) {
		return creditos.Charge{}, fmt.Errorf("%w (%w)", creditos.ErrBelowMinimum, err)
	}
	if err != nil {
		return creditos.Charge{}, err
	}
	return creditos.Charge{Ref: pay.ID, URL: pay.InvoiceURL, InvoiceRef: pay.InvoiceID, ExpiresAt: pay.ExpiresAt, Pay: &creditos.PayInfo{
		Amount: pay.PayAmount, Currency: pay.PayCurrency, Address: pay.PayAddress, Network: pay.Network, Memo: pay.Memo,
	}}, nil
}

// GetCharge: finished credita o valor; parcial (partially_paid) vira failed
// com o motivo "partial" e leva o que precisava chegar (pay_amount) e o que
// chegou (actually_paid): o domínio credita o proporcional (creditos.Plan).
// refunded é o estorno do valor inteiro (o domínio limita ao que entrou). A
// API não diz quando o pagamento entrou: vale a hora da consulta (o Commit
// guarda a primeira).
func (p nowProvider) GetCharge(ctx context.Context, ref string) (creditos.ChargeState, error) {
	pay, err := p.client.Payment(ctx, ref)
	if err != nil {
		return creditos.ChargeState{}, err
	}
	st := creditos.ChargeState{
		Status: nowStatus(pay), TopUpID: pay.OrderID, InvoiceRef: pay.InvoiceID, AmountCents: pay.PriceCents, Currency: pay.PriceCurrency,
		PaymentRef: "np:" + pay.ID, Method: "crypto", PayExpected: pay.PayAmount, PayReceived: pay.ActuallyPaid,
	}
	partial := pay.Status == "partially_paid"
	if st.Status == creditos.StatusPaid || partial {
		now := time.Now()
		st.PaidAt = &now
	}
	if pay.Status == "refunded" {
		st.Refunds = []creditos.Refund{{Ref: "np:" + pay.ID, Cents: pay.PriceCents, State: creditos.RefundDone}}
	}
	if partial {
		st.Reason = creditos.ReasonPartial
	}
	return st, nil
}

func nowStatus(pay nowpayments.Payment) creditos.Status {
	switch pay.Status {
	case "finished", "refunded":
		return creditos.StatusPaid
	case "partially_paid":
		log.Printf("[creditos] pagamento parcial %s da recarga %s: chegou %s de %s", pay.ID, pay.OrderID, pay.ActuallyPaid, pay.PayAmount)
		return creditos.StatusFailed
	case "failed":
		return creditos.StatusFailed
	case "expired":
		return creditos.StatusExpired
	}
	return creditos.StatusPending
}
