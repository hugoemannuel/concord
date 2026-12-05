package stripe

import (
	"context"
	"encoding/json"
	"net/http"
	"net/url"
	"strconv"
	"time"
)

// PixRequest: um pagamento Pix criado e confirmado no servidor, em reais.
// Nenhum dado de quem paga vai junto (conferido no modo teste em
// 2026-12-05: o Stripe devolve o QR sem nome, e-mail nem CPF). ADR 0085.
type PixRequest struct {
	TopUpID        string
	AmountCents    int
	Description    string
	ExpiresSeconds int
}

// PixQR: o next_action pix_display_qr_code. Data é o "copia e cola";
// ImagePNG é a imagem do QR num host do Stripe (o servidor baixa, o app
// nunca carrega de fora); HostedURL é a página de instruções do Stripe.
type PixQR struct {
	Data      string
	ImagePNG  string
	HostedURL string
	ExpiresAt time.Time
}

// Intent é o PaymentIntent como os créditos o leem. LastErrorCode é
// last_payment_error.code (vazio sem erro); Pix só existe enquanto espera o
// pagamento (status requires_action).
type Intent struct {
	ID            string
	Status        string
	Amount        int
	Currency      string
	TopUpID       string
	LastErrorCode string
	Pix           *PixQR
	Charge        *Charge
}

type intentJSON struct {
	ID               string            `json:"id"`
	Status           string            `json:"status"`
	Amount           int               `json:"amount"`
	Currency         string            `json:"currency"`
	Metadata         map[string]string `json:"metadata"`
	LatestCharge     json.RawMessage   `json:"latest_charge"`
	LastPaymentError *struct {
		Code string `json:"code"`
	} `json:"last_payment_error"`
	NextAction *struct {
		Pix *struct {
			Data      string `json:"data"`
			ExpiresAt int64  `json:"expires_at"`
			Hosted    string `json:"hosted_instructions_url"`
			PNG       string `json:"image_url_png"`
		} `json:"pix_display_qr_code"`
	} `json:"next_action"`
}

func (j intentJSON) intent() Intent {
	in := Intent{ID: j.ID, Status: j.Status, Amount: j.Amount, Currency: j.Currency, TopUpID: j.Metadata["recarga_id"], Charge: charge(j.LatestCharge)}
	if j.LastPaymentError != nil {
		in.LastErrorCode = j.LastPaymentError.Code
	}
	if j.NextAction != nil && j.NextAction.Pix != nil {
		p := j.NextAction.Pix
		in.Pix = &PixQR{Data: p.Data, ImagePNG: p.PNG, HostedURL: p.Hosted, ExpiresAt: time.Unix(p.ExpiresAt, 0)}
	}
	return in
}

// CreatePixPayment cria e confirma o PaymentIntent (POST
// /v1/payment_intents). Nesta versão da API não existe mais
// payment_method_types: o Pix vem de payment_method_data[type], e
// allow_redirects=never dispensa o return_url (o Pix não redireciona). O id
// da recarga é a Idempotency-Key: repetir devolve o mesmo pagamento.
func (c *Client) CreatePixPayment(ctx context.Context, r PixRequest) (Intent, error) {
	form := url.Values{
		"amount":                             {strconv.Itoa(r.AmountCents)},
		"currency":                           {"brl"},
		"confirm":                            {"true"},
		"payment_method_data[type]":          {"pix"},
		"automatic_payment_methods[enabled]": {"true"},
		"automatic_payment_methods[allow_redirects]":         {"never"},
		"payment_method_options[pix][expires_after_seconds]": {strconv.Itoa(r.ExpiresSeconds)},
		"metadata[recarga_id]":                               {r.TopUpID},
		"description":                                        {r.Description},
	}
	var out intentJSON
	err := c.do(ctx, http.MethodPost, "/v1/payment_intents", form, r.TopUpID, &out)
	return out.intent(), err
}

// GetPaymentIntent consulta o pagamento com a cobrança mais recente.
func (c *Client) GetPaymentIntent(ctx context.Context, id string) (Intent, error) {
	var out intentJSON
	err := c.do(ctx, http.MethodGet, "/v1/payment_intents/"+url.PathEscape(id)+"?expand%5B%5D=latest_charge", nil, "", &out)
	return out.intent(), err
}

// CancelPaymentIntent cancela o pagamento. Pago ou já cancelado, o Stripe
// responde erro (payment_intent_unexpected_state).
func (c *Client) CancelPaymentIntent(ctx context.Context, id string) error {
	var out struct{}
	return c.do(ctx, http.MethodPost, "/v1/payment_intents/"+url.PathEscape(id)+"/cancel", url.Values{}, "", &out)
}

// ExpireSession encerra a sessão do Checkout (só a aberta; senão, erro).
func (c *Client) ExpireSession(ctx context.Context, id string) error {
	var out struct{}
	return c.do(ctx, http.MethodPost, "/v1/checkout/sessions/"+url.PathEscape(id)+"/expire", url.Values{}, "", &out)
}
