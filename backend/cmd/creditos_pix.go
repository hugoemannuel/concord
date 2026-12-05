package main

import (
	"context"
	"encoding/base64"
	"fmt"
	"log"

	"gin-quickstart/backend/internal/creditos"
	"gin-quickstart/backend/internal/platform/stripe"
)

// pixProvider adapta o Pix dentro do app: um PaymentIntent criado e
// confirmado no servidor, com o QR e o "copia e cola" mostrados no app
// (ADR 0085). A referência da recarga é o id do PaymentIntent.
type pixProvider struct {
	client *stripe.Client
}

// CreateCharge cria e confirma o pagamento (vence 30 min depois da
// confirmação) e baixa a imagem do QR uma vez, para o app não carregar
// imagem de host de fora. Sem a imagem, o Pix segue com o código e o link.
func (p pixProvider) CreateCharge(ctx context.Context, r creditos.ChargeRequest) (creditos.Charge, error) {
	in, err := p.client.CreatePixPayment(ctx, stripe.PixRequest{
		TopUpID: r.TopUpID, AmountCents: r.AmountCents, Description: creditosProductName, ExpiresSeconds: pixExpiresSeconds,
	})
	if err != nil {
		return creditos.Charge{}, err
	}
	if in.Pix == nil || in.Pix.Data == "" {
		return creditos.Charge{}, fmt.Errorf("stripe: pagamento %s sem o QR do Pix (status %s)", in.ID, in.Status)
	}
	return creditos.Charge{
		Ref: in.ID, URL: in.Pix.HostedURL, ExpiresAt: in.Pix.ExpiresAt,
		Pix: &creditos.PixInfo{Code: in.Pix.Data, QR: p.qrDataURL(ctx, in.ID, in.Pix.ImagePNG)},
	}, nil
}

// qrDataURL: a imagem do QR como data URL PNG ("" se não deu para baixar).
func (p pixProvider) qrDataURL(ctx context.Context, id, imageURL string) string {
	png, err := p.client.QRCodePNG(ctx, imageURL)
	if err != nil {
		log.Printf("[creditos] QR do Pix %s: %v (segue com o código)", id, err)
		return ""
	}
	return "data:image/png;base64," + base64.StdEncoding.EncodeToString(png)
}

// GetCharge lê o pagamento e, se pago, os estornos e a disputa.
func (p pixProvider) GetCharge(ctx context.Context, ref string) (creditos.ChargeState, error) {
	in, err := p.client.GetPaymentIntent(ctx, ref)
	if err != nil {
		return creditos.ChargeState{}, err
	}
	st := creditos.ChargeState{
		Status: pixStatus(in), TopUpID: in.TopUpID, AmountCents: in.Amount, Currency: in.Currency, PaymentRef: in.ID,
	}
	if in.Charge != nil {
		paid := in.Charge.Created
		st.Method, st.PaidAt = in.Charge.Method, &paid
	}
	if st.Status != creditos.StatusPaid {
		return st, nil
	}
	return withRefundsAndDispute(ctx, p.client, st, in.ID)
}

// CancelCharge cancela o PaymentIntent (pago, o Stripe recusa).
func (p pixProvider) CancelCharge(ctx context.Context, ref string) error {
	return p.client.CancelPaymentIntent(ctx, ref)
}

// pixStatus: pago só com succeeded; cancelado ou vencido viram expired (o
// Pix vencido volta a requires_payment_method com o erro de tentativa
// vencida); outra falha da tentativa é failed; o resto espera.
func pixStatus(in stripe.Intent) creditos.Status {
	switch in.Status {
	case "succeeded":
		return creditos.StatusPaid
	case "canceled", "expired":
		return creditos.StatusExpired
	case "requires_payment_method":
		if in.LastErrorCode == "payment_intent_payment_attempt_expired" {
			return creditos.StatusExpired
		}
		return creditos.StatusFailed
	}
	return creditos.StatusPending
}
