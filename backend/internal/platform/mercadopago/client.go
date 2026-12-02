// Package mercadopago é o cliente HTTP da API de Orders do Mercado Pago
// (Checkout Transparente), só com o que a campanha de apoio usa: criar uma
// order de Pix e consultá-la. Sem SDK (ADR 0078).
package mercadopago

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net/http"
	"strconv"
	"time"
)

const (
	defaultBase = "https://api.mercadopago.com"
	// pixExpiration: o Pix vale 30 minutos (o mínimo que o MP aceita).
	pixExpiration = "PT30M"
)

type Client struct {
	token string
	base  string
	http  *http.Client
}

func New(token string) *Client {
	return NewWithBase(token, defaultBase, &http.Client{Timeout: 10 * time.Second})
}

func NewWithBase(token, baseURL string, hc *http.Client) *Client {
	return &Client{token: token, base: baseURL, http: hc}
}

type PixRequest struct {
	AmountCents    int
	Description    string
	ExternalRef    string
	PayerEmail     string
	IdempotencyKey string
}

// PixCharge: PaymentID é o id da order (é ele que o webhook manda).
type PixCharge struct {
	PaymentID string
	QRCode    string
	QRBase64  string
}

// Payment é a order consultada. ApprovedAt só vem quando ela foi paga.
type Payment struct {
	ID          string
	Status      string
	ExternalRef string
	AmountCents int
	ApprovedAt  *time.Time
}

type orderPayment struct {
	Amount        string `json:"amount"`
	ExpirationTTL string `json:"expiration_time"`
	PaymentMethod struct {
		ID       string `json:"id"`
		Type     string `json:"type,omitempty"`
		QRCode   string `json:"qr_code,omitempty"`
		QRBase64 string `json:"qr_code_base64,omitempty"`
	} `json:"payment_method"`
}

type order struct {
	ID                string `json:"id,omitempty"`
	Type              string `json:"type,omitempty"`
	ProcessingMode    string `json:"processing_mode,omitempty"`
	Status            string `json:"status,omitempty"`
	ExternalReference string `json:"external_reference"`
	TotalAmount       string `json:"total_amount"`
	Description       string `json:"description,omitempty"`
	LastUpdatedDate   string `json:"last_updated_date,omitempty"`
	Payer             *struct {
		Email string `json:"email"`
	} `json:"payer,omitempty"`
	Transactions struct {
		Payments []orderPayment `json:"payments"`
	} `json:"transactions"`
}

// CreatePix cria uma order de Pix (POST /v1/orders) e devolve o QR.
func (c *Client) CreatePix(ctx context.Context, in PixRequest) (PixCharge, error) {
	amount := reais(in.AmountCents)
	body := order{
		Type: "online", ProcessingMode: "automatic", ExternalReference: in.ExternalRef,
		TotalAmount: amount, Description: in.Description,
		Payer: &struct {
			Email string `json:"email"`
		}{Email: in.PayerEmail},
	}
	p := orderPayment{Amount: amount, ExpirationTTL: pixExpiration}
	p.PaymentMethod.ID, p.PaymentMethod.Type = "pix", "bank_transfer"
	body.Transactions.Payments = []orderPayment{p}

	var out order
	if err := c.do(ctx, http.MethodPost, "/v1/orders", in.IdempotencyKey, body, &out); err != nil {
		return PixCharge{}, err
	}
	if len(out.Transactions.Payments) == 0 {
		return PixCharge{}, fmt.Errorf("mercadopago: order %s sem pagamento", out.ID)
	}
	pm := out.Transactions.Payments[0].PaymentMethod
	return PixCharge{PaymentID: out.ID, QRCode: pm.QRCode, QRBase64: pm.QRBase64}, nil
}

// GetPayment consulta a order (GET /v1/orders/{id}).
func (c *Client) GetPayment(ctx context.Context, id string) (Payment, error) {
	var out order
	if err := c.do(ctx, http.MethodGet, "/v1/orders/"+id, "", nil, &out); err != nil {
		return Payment{}, err
	}
	cents, err := centavos(out.TotalAmount)
	if err != nil {
		return Payment{}, fmt.Errorf("mercadopago: valor da order %s: %w", out.ID, err)
	}
	p := Payment{ID: out.ID, Status: out.Status, ExternalRef: out.ExternalReference, AmountCents: cents}
	if out.Status == "processed" {
		p.ApprovedAt = parseDate(out.LastUpdatedDate)
	}
	return p, nil
}

func (c *Client) do(ctx context.Context, method, path, idem string, in, out any) error {
	var body io.Reader
	if in != nil {
		raw, err := json.Marshal(in)
		if err != nil {
			return err
		}
		body = bytes.NewReader(raw)
	}
	req, err := http.NewRequestWithContext(ctx, method, c.base+path, body)
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+c.token)
	req.Header.Set("Content-Type", "application/json")
	if idem != "" {
		req.Header.Set("X-Idempotency-Key", idem)
	}
	res, err := c.http.Do(req)
	if err != nil {
		return fmt.Errorf("mercadopago: %s %s: %w", method, path, err)
	}
	defer res.Body.Close()
	raw, _ := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if res.StatusCode >= 300 {
		return fmt.Errorf("mercadopago: %s %s: HTTP %d: %.300s", method, path, res.StatusCode, raw)
	}
	return json.Unmarshal(raw, out)
}

// reais formata centavos como o MP espera ("25.50").
func reais(cents int) string {
	return fmt.Sprintf("%d.%02d", cents/100, cents%100)
}

func centavos(s string) (int, error) {
	f, err := strconv.ParseFloat(s, 64)
	if err != nil {
		return 0, err
	}
	return int(math.Round(f * 100)), nil
}

// parseDate aceita as datas do MP ("2026-12-02T10:00:00.000-03:00").
func parseDate(s string) *time.Time {
	for _, layout := range []string{"2006-01-02T15:04:05.000-07:00", time.RFC3339Nano} {
		if t, err := time.Parse(layout, s); err == nil {
			return &t
		}
	}
	return nil
}
