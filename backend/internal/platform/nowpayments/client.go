// Package nowpayments é o cliente HTTP da API da NOWPayments, só com o que a
// recarga de créditos por cripto usa: criar um pagamento (fatura + pagamento
// na moeda escolhida), consultar o status, o mínimo por moeda em reais e a
// assinatura do aviso (IPN). Sem SDK (AGENTS.md, regra 7). ADR 0080.
package nowpayments

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

const defaultBase = "https://api.nowpayments.io/v1"

// ErrBelowMinimum: a API recusou o valor por estar abaixo do mínimo da moeda.
var ErrBelowMinimum = errors.New("nowpayments: valor abaixo do mínimo da moeda")

type Client struct {
	key  string
	base string
	http *http.Client
}

func New(key string) *Client {
	return NewWithBase(key, defaultBase, &http.Client{Timeout: 15 * time.Second})
}

func NewWithBase(key, baseURL string, hc *http.Client) *Client {
	return &Client{key: key, base: strings.TrimSuffix(baseURL, "/"), http: hc}
}

// PaymentRequest: preço em centavos de real; Coin é o código da NOWPayments
// ("btc", "usdtbsc"...).
type PaymentRequest struct {
	OrderID     string
	PriceCents  int
	Coin        string
	Description string
	SuccessURL  string
	CancelURL   string
}

// Payment: PayAmount (o que precisa chegar) e ActuallyPaid (o que chegou;
// "" se a API não mandou) em texto, sem perder casas. ExpiresAt e Network só vêm
// na criação (a consulta não os traz); zero/vazio se a API não mandar.
type Payment struct {
	ID            string
	InvoiceID     string
	Status        string
	OrderID       string
	PriceCurrency string
	PriceCents    int
	PayCurrency   string
	PayAmount     string
	ActuallyPaid  string
	PayAddress    string
	Network       string
	Memo          string
	InvoiceURL    string
	ExpiresAt     time.Time
}

// CreatePayment cria a fatura em reais (POST /invoice, que tem a página com
// QR) e o pagamento na moeda escolhida (POST /invoice-payment), que dá o
// endereço e o valor exato.
func (c *Client) CreatePayment(ctx context.Context, r PaymentRequest) (Payment, error) {
	var inv struct {
		ID         json.Number `json:"id"`
		InvoiceURL string      `json:"invoice_url"`
	}
	err := c.do(ctx, http.MethodPost, "/invoice", map[string]any{
		"price_amount": json.Number(reais(r.PriceCents)), "price_currency": "brl", "order_id": r.OrderID,
		"order_description": r.Description, "success_url": r.SuccessURL, "cancel_url": r.CancelURL,
	}, &inv)
	if err != nil {
		return Payment{}, err
	}
	var out paymentJSON
	err = c.do(ctx, http.MethodPost, "/invoice-payment", map[string]any{"iid": inv.ID.String(), "pay_currency": r.Coin}, &out)
	if err != nil {
		return Payment{}, err
	}
	p, err := out.payment()
	p.InvoiceID = inv.ID.String()
	if inv.InvoiceURL != "" {
		p.InvoiceURL = inv.InvoiceURL + "&paymentId=" + p.ID
	}
	return p, err
}

// Payment consulta um pagamento (GET /payment/{id}).
func (c *Client) Payment(ctx context.Context, id string) (Payment, error) {
	var out paymentJSON
	if err := c.do(ctx, http.MethodGet, "/payment/"+url.PathEscape(id), nil, &out); err != nil {
		return Payment{}, err
	}
	return out.payment()
}

// MinAmountBRL: o mínimo da moeda em centavos de real, arredondado para cima.
func (c *Client) MinAmountBRL(ctx context.Context, coin string) (int, error) {
	var out struct {
		FiatEquivalent json.Number `json:"fiat_equivalent"`
	}
	q := "currency_from=" + url.QueryEscape(coin) + "&fiat_equivalent=brl"
	if err := c.do(ctx, http.MethodGet, "/min-amount?"+q, nil, &out); err != nil {
		return 0, err
	}
	return centsOf(out.FiatEquivalent.String(), true)
}

// do faz o pedido com o cabeçalho x-api-key. O erro traz a mensagem da API,
// nunca a chave; valor abaixo do mínimo vira ErrBelowMinimum.
func (c *Client) do(ctx context.Context, method, path string, in, out any) error {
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
		return fmt.Errorf("nowpayments: %s %s: %w", method, pathOnly(path), err)
	}
	req.Header.Set("x-api-key", c.key)
	req.Header.Set("Content-Type", "application/json")
	res, err := c.http.Do(req)
	if err != nil {
		return fmt.Errorf("nowpayments: %s %s: %w", method, pathOnly(path), err)
	}
	defer res.Body.Close()
	raw, _ := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if res.StatusCode >= 300 {
		return apiError(method, pathOnly(path), res.StatusCode, raw)
	}
	return json.Unmarshal(raw, out)
}

func pathOnly(path string) string {
	p, _, _ := strings.Cut(path, "?")
	return p
}

func apiError(method, path string, status int, raw []byte) error {
	var e struct {
		Code    string `json:"code"`
		Message string `json:"message"`
	}
	_ = json.Unmarshal(raw, &e)
	err := fmt.Errorf("nowpayments: %s %s: HTTP %d: %s", method, path, status, e.Message)
	if belowMinimum(e.Code, e.Message) {
		return fmt.Errorf("%w (%w)", ErrBelowMinimum, err)
	}
	return err
}

// belowMinimum: o erro de valor pequeno demais (AMOUNT_MINIMAL_ERROR,
// "amountTo is too small").
func belowMinimum(code, message string) bool {
	m := strings.ToLower(message)
	return code == "AMOUNT_MINIMAL_ERROR" || strings.Contains(m, "too small") || strings.Contains(m, "minimal")
}
