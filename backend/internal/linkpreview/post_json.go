package linkpreview

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/netip"
	"net/url"
)

// ErrBodyTooBig: a resposta passou do limite de quem chamou.
var ErrBodyTooBig = errors.New("a resposta é grande demais")

// PostJSON manda um JSON para um endereço de terceiro com a regra do SafeClient,
// só por https e sem seguir redirecionamento, e devolve a resposta com qualquer
// status, até limit bytes. O prazo é o do ctx.
func (c *SafeClient) PostJSON(ctx context.Context, raw string, headers map[string]string, body []byte, limit int64) (status int, answer []byte, err error) {
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" {
		return 0, nil, fmt.Errorf("%w: só https", ErrBlocked)
	}
	if err := c.checkURL(u); err != nil {
		return 0, nil, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, u.String(), bytes.NewReader(body))
	if err != nil {
		return 0, nil, fmt.Errorf("%w: %v", ErrBlocked, err)
	}
	req.Header.Set("User-Agent", "SalinhaBot/1.0 (+interações)")
	req.Header.Set("Content-Type", "application/json")
	for name, value := range headers {
		req.Header.Set(name, value)
	}
	direct := *c.http
	direct.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
	resp, err := direct.Do(req)
	if err != nil {
		return 0, nil, err
	}
	defer resp.Body.Close()
	answer, err = io.ReadAll(io.LimitReader(resp.Body, limit+1))
	if err == nil && int64(len(answer)) > limit {
		err = ErrBodyTooBig
	}
	return resp.StatusCode, answer, err
}

// NewSafeClientWithLocal abre uma exceção para um único endereço da própria
// máquina: é como o roteiro scripts/bot-fumaca.mjs testa o caminho HTTP.
func NewSafeClientWithLocal(local netip.AddrPort) *SafeClient {
	return newSafeClient(func(ap netip.AddrPort) error {
		if ap == local {
			return nil
		}
		return checkAddr(ap)
	}, local.Port())
}
