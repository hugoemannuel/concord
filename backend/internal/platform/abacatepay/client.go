// Package abacatepay é o cliente HTTP da API v2 da AbacatePay (checkout
// transparente), só com o que a campanha de apoio usa: criar um Pix,
// consultar o status e conferir o webhook. Sem SDK (o de Go é da v1).
package abacatepay

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

const defaultBase = "https://api.abacatepay.com"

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

type PixRequest struct {
	AmountCents      int
	Description      string
	ExternalID       string
	ExpiresInSeconds int
}

// PixCharge: PNGBase64 sem o prefixo "data:image/png;base64,".
type PixCharge struct {
	ID        string
	BrCode    string
	PNGBase64 string
}

type envelope struct {
	Success bool            `json:"success"`
	Data    json.RawMessage `json:"data"`
	Error   any             `json:"error"`
}

// CreatePix cria um Pix (POST /v2/transparents/create). Não manda dados de
// quem paga (o campo é opcional no Pix).
func (c *Client) CreatePix(ctx context.Context, in PixRequest) (PixCharge, error) {
	body := map[string]any{"method": "PIX", "data": map[string]any{
		"amount": in.AmountCents, "expiresIn": in.ExpiresInSeconds,
		"description": in.Description, "externalId": in.ExternalID,
	}}
	var out struct {
		ID           string `json:"id"`
		BrCode       string `json:"brCode"`
		BrCodeBase64 string `json:"brCodeBase64"`
	}
	if err := c.do(ctx, http.MethodPost, "/v2/transparents/create", body, &out); err != nil {
		return PixCharge{}, err
	}
	png := out.BrCodeBase64
	if i := strings.Index(png, ","); strings.HasPrefix(png, "data:") && i >= 0 {
		png = png[i+1:]
	}
	return PixCharge{ID: out.ID, BrCode: out.BrCode, PNGBase64: png}, nil
}

// Status consulta o Pix (GET /v2/transparents/check): PENDING, PAID,
// EXPIRED, CANCELLED, UNDER_DISPUTE, REFUNDED...
func (c *Client) Status(ctx context.Context, id string) (string, error) {
	var out struct {
		Status string `json:"status"`
	}
	err := c.do(ctx, http.MethodGet, "/v2/transparents/check?id="+url.QueryEscape(id), nil, &out)
	return out.Status, err
}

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
		return err
	}
	req.Header.Set("Authorization", "Bearer "+c.key)
	req.Header.Set("Content-Type", "application/json")
	res, err := c.http.Do(req)
	if err != nil {
		return fmt.Errorf("abacatepay: %s: %w", method, err)
	}
	defer res.Body.Close()
	raw, _ := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	var env envelope
	_ = json.Unmarshal(raw, &env)
	if res.StatusCode >= 300 || !env.Success {
		return fmt.Errorf("abacatepay: %s: HTTP %d: %v", method, res.StatusCode, env.Error)
	}
	return json.Unmarshal(env.Data, out)
}
