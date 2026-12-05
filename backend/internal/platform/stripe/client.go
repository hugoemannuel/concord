// Package stripe é o cliente HTTP da API do Stripe, só com o que os créditos
// usam: criar e consultar uma sessão do Checkout hospedado, listar estornos e
// disputas de um pagamento e conferir a assinatura do webhook. Sem SDK
// (AGENTS.md, regra 7); a versão da API fica fixa em APIVersion. ADR 0079.
package stripe

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"
)

// APIVersion: subir a versão é uma mudança consciente (ADR 0079).
const APIVersion = "2026-11-18.endive"

const defaultBase = "https://api.stripe.com"

type Client struct {
	key  string
	base string
	http *http.Client
}

func New(key string) *Client {
	return NewWithBase(key, defaultBase, &http.Client{Timeout: 10 * time.Second})
}

func NewWithBase(key, baseURL string, hc *http.Client) *Client {
	return &Client{key: key, base: baseURL, http: hc}
}

// SessionRequest: uma sessão do Checkout de pagamento único, valor livre em
// reais. Sem AllowedMethods, os meios vêm do painel (Pix e cartão); com
// eles, só esses (allowed_payment_method_types, ex.: só "card").
// PixExpiresSeconds zero não manda a opção do Pix.
type SessionRequest struct {
	TopUpID           string
	AmountCents       int
	ProductName       string
	ExpiresAt         time.Time
	PixExpiresSeconds int
	SuccessURL        string
	CancelURL         string
	AllowedMethods    []string
}

// Charge: a cobrança mais recente do pagamento. Method é
// payment_method_details.type ("pix", "card"...).
type Charge struct {
	ID      string
	Method  string
	Created time.Time
}

type PaymentIntent struct {
	ID     string
	Status string
	Charge *Charge
}

type Session struct {
	ID                string
	URL               string
	Status            string
	PaymentStatus     string
	Currency          string
	ClientReferenceID string
	AmountTotal       int
	ExpiresAt         time.Time
	PaymentIntent     *PaymentIntent
}

type Refund struct {
	ID     string `json:"id"`
	Status string `json:"status"`
	Amount int    `json:"amount"`
}

type Dispute struct {
	ID     string `json:"id"`
	Status string `json:"status"`
	Amount int    `json:"amount"`
}

// CreateSession cria a sessão (POST /v1/checkout/sessions). O id da recarga
// vai como Idempotency-Key: repetir o pedido devolve a mesma sessão.
func (c *Client) CreateSession(ctx context.Context, r SessionRequest) (Session, error) {
	form := url.Values{
		"mode":                                          {"payment"},
		"line_items[0][quantity]":                       {"1"},
		"line_items[0][price_data][currency]":           {"brl"},
		"line_items[0][price_data][unit_amount]":        {strconv.Itoa(r.AmountCents)},
		"line_items[0][price_data][product_data][name]": {r.ProductName},
		"client_reference_id":                           {r.TopUpID},
		"metadata[recarga_id]":                          {r.TopUpID},
		"payment_intent_data[metadata][recarga_id]":     {r.TopUpID},
		"expires_at":                                    {strconv.FormatInt(r.ExpiresAt.Unix(), 10)},
		"success_url":                                   {r.SuccessURL},
		"cancel_url":                                    {r.CancelURL},
	}
	if r.PixExpiresSeconds > 0 {
		form.Set("payment_method_options[pix][expires_after_seconds]", strconv.Itoa(r.PixExpiresSeconds))
	}
	for i, m := range r.AllowedMethods {
		form.Set("allowed_payment_method_types["+strconv.Itoa(i)+"]", m)
	}
	var out sessionJSON
	err := c.do(ctx, http.MethodPost, "/v1/checkout/sessions", form, r.TopUpID, &out)
	return out.session(), err
}

// GetSession consulta a sessão com o pagamento e a cobrança mais recente.
func (c *Client) GetSession(ctx context.Context, id string) (Session, error) {
	var out sessionJSON
	err := c.do(ctx, http.MethodGet, "/v1/checkout/sessions/"+url.PathEscape(id)+"?expand%5B%5D=payment_intent.latest_charge", nil, "", &out)
	return out.session(), err
}

// Refunds: os estornos de um pagamento (até 100).
func (c *Client) Refunds(ctx context.Context, paymentIntentID string) ([]Refund, error) {
	var out struct {
		Data []Refund `json:"data"`
	}
	err := c.do(ctx, http.MethodGet, "/v1/refunds?"+listQuery(paymentIntentID), nil, "", &out)
	return out.Data, err
}

// Disputes: as disputas de um pagamento (até 100).
func (c *Client) Disputes(ctx context.Context, paymentIntentID string) ([]Dispute, error) {
	var out struct {
		Data []Dispute `json:"data"`
	}
	err := c.do(ctx, http.MethodGet, "/v1/disputes?"+listQuery(paymentIntentID), nil, "", &out)
	return out.Data, err
}

func listQuery(paymentIntentID string) string {
	return url.Values{"payment_intent": {paymentIntentID}, "limit": {"100"}}.Encode()
}

// do faz o pedido com Basic auth (a chave como usuário) e a versão fixa. O
// erro traz a mensagem do Stripe, nunca a chave.
func (c *Client) do(ctx context.Context, method, path string, form url.Values, idem string, out any) error {
	var body io.Reader
	if form != nil {
		body = strings.NewReader(form.Encode())
	}
	req, err := http.NewRequestWithContext(ctx, method, c.base+path, body)
	if err != nil {
		return fmt.Errorf("stripe: %s %s: %w", method, pathOnly(path), err)
	}
	req.SetBasicAuth(c.key, "")
	req.Header.Set("Stripe-Version", APIVersion)
	if form != nil {
		req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	}
	if idem != "" {
		req.Header.Set("Idempotency-Key", idem)
	}
	res, err := c.http.Do(req)
	if err != nil {
		return fmt.Errorf("stripe: %s %s: %w", method, pathOnly(path), err)
	}
	defer res.Body.Close()
	raw, _ := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if res.StatusCode >= 300 {
		return fmt.Errorf("stripe: %s %s: HTTP %d: %s", method, pathOnly(path), res.StatusCode, errorMessage(raw))
	}
	return json.NewDecoder(bytes.NewReader(raw)).Decode(out)
}

func pathOnly(path string) string {
	p, _, _ := strings.Cut(path, "?")
	return p
}

func errorMessage(raw []byte) string {
	var e struct {
		Error struct {
			Message string `json:"message"`
		} `json:"error"`
	}
	_ = json.Unmarshal(raw, &e)
	return e.Error.Message
}
