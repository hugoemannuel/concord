// Package opendota fala com a API pública da OpenDota
// (https://docs.opendota.com): o perfil de um jogador de Dota 2, as
// partidas recentes dele e o pedido de atualização do histórico. Sem chave
// é o plano grátis (60 pedidos por minuto, 3.000 por dia); com chave
// (OPENDOTA_API_KEY, parâmetro api_key) é o plano pago. Só net/http,
// limitador próprio e respeito ao 429. Os erros nunca trazem a chave nem a
// URL. ADR 0099.
package opendota

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"time"

	"gin-quickstart/backend/internal/platform/apilimit"
)

// DefaultBase: a API pública.
const DefaultBase = "https://api.opendota.com/api"

// Limites do plano grátis (com chave, só o por minuto, por cautela).
var (
	FreeLimits = []apilimit.Limit{{N: 60, Per: time.Minute}, {N: 3000, Per: 24 * time.Hour}}
	KeyLimits  = []apilimit.Limit{{N: 60, Per: time.Minute}}
)

const (
	// defaultRetryAfter: 429 sem Retry-After.
	defaultRetryAfter = time.Minute
	// dayBlock: a OpenDota disse que a cota do dia acabou.
	dayBlock = time.Hour
)

type Client struct {
	base string
	key  string
	hc   *http.Client
	lim  *apilimit.Limiter
}

// New: cliente da API pública; key vazia é o plano grátis.
func New(key string) *Client {
	return NewWithBase(DefaultBase, key, &http.Client{Timeout: 10 * time.Second})
}

// NewWithBase: outra base (testes e proxies).
func NewWithBase(base, key string, hc *http.Client) *Client {
	limits := FreeLimits
	if key != "" {
		limits = KeyLimits
	}
	return &Client{base: base, key: key, hc: hc, lim: apilimit.New(limits...)}
}

// Player: o perfil do jogador; ErrNotFound se a OpenDota não conhece a
// conta (404, sem perfil ou sem nome).
func (c *Client) Player(ctx context.Context, accountID int64) (Player, error) {
	var out playerJSON
	if err := c.do(ctx, http.MethodGet, playerPath(accountID), "jogador", &out); err != nil {
		return Player{}, err
	}
	if out.Profile == nil || out.Profile.PersonaName == nil || *out.Profile.PersonaName == "" {
		return Player{}, ErrNotFound
	}
	return Player{AccountID: out.Profile.AccountID, Name: *out.Profile.PersonaName}, nil
}

// RecentMatches: as partidas recentes da conta (até 20, da mais nova para
// a mais velha). Só aparecem as partidas públicas: quem não liga "Expor
// dados públicos de partida" no Dota não tem nenhuma.
func (c *Client) RecentMatches(ctx context.Context, accountID int64) ([]Match, error) {
	var out []matchJSON
	if err := c.do(ctx, http.MethodGet, playerPath(accountID)+"/recentMatches", "partidas", &out); err != nil {
		return nil, err
	}
	matches := make([]Match, len(out))
	for i, m := range out {
		matches[i] = m.match()
	}
	return matches, nil
}

// Refresh pede à OpenDota para atualizar o histórico da conta.
func (c *Client) Refresh(ctx context.Context, accountID int64) error {
	var out json.RawMessage
	return c.do(ctx, http.MethodPost, playerPath(accountID)+"/refresh", "atualização", &out)
}

func playerPath(accountID int64) string {
	return "/players/" + strconv.FormatInt(accountID, 10)
}

// do faz o pedido (depois do limitador) e decodifica o JSON. what nomeia o
// pedido nos erros (sem URL, sem chave, sem a conta de ninguém).
func (c *Client) do(ctx context.Context, method, path, what string, out any) error {
	if err := c.reserve(ctx); err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, method, c.url(path), nil)
	if err != nil {
		return fmt.Errorf("opendota %s: pedido inválido", what)
	}
	resp, err := c.hc.Do(req)
	if err != nil {
		return fmt.Errorf("opendota %s: %w: %w", what, ErrUnavailable, scrub(err))
	}
	defer resp.Body.Close()
	c.watchQuota(resp.Header)
	if err := c.statusErr(resp, what); err != nil {
		io.Copy(io.Discard, io.LimitReader(resp.Body, 64<<10))
		return err
	}
	if err := json.NewDecoder(io.LimitReader(resp.Body, 4<<20)).Decode(out); err != nil {
		return fmt.Errorf("opendota %s: resposta inválida", what)
	}
	return nil
}

// url: a base, o caminho e a chave (se houver) no api_key.
func (c *Client) url(path string) string {
	if c.key == "" {
		return c.base + path
	}
	return c.base + path + "?" + url.Values{"api_key": {c.key}}.Encode()
}

// reserve: uma vaga no limitador; sem vaga em até apilimit.MaxWait,
// RateLimitError com quanto falta.
func (c *Client) reserve(ctx context.Context) error {
	d, err := c.lim.Wait(ctx)
	if err != nil {
		return err
	}
	if d > 0 {
		return &RateLimitError{RetryAfter: d}
	}
	return nil
}

// watchQuota: a cota do dia acabou (x-rate-limit-remaining-day: 0): segura
// os pedidos por dayBlock, antes do 429.
func (c *Client) watchQuota(h http.Header) {
	if h.Get("x-rate-limit-remaining-day") == "0" {
		c.lim.Block(dayBlock)
	}
}

// statusErr traduz o status HTTP; 429 bloqueia o limitador pelo
// Retry-After; 401/403 é a chave recusada; 5xx é ErrUnavailable.
func (c *Client) statusErr(resp *http.Response, what string) error {
	switch {
	case resp.StatusCode == http.StatusOK:
		return nil
	case resp.StatusCode == http.StatusNotFound:
		return ErrNotFound
	case resp.StatusCode == http.StatusTooManyRequests:
		d := retryAfter(resp.Header.Get("Retry-After"))
		c.lim.Block(d)
		return &RateLimitError{RetryAfter: d}
	case resp.StatusCode == http.StatusUnauthorized || resp.StatusCode == http.StatusForbidden:
		return fmt.Errorf("opendota %s: %w", what, ErrUnauthorized)
	case resp.StatusCode >= http.StatusInternalServerError:
		return fmt.Errorf("opendota %s: status %d: %w", what, resp.StatusCode, ErrUnavailable)
	}
	return fmt.Errorf("opendota %s: status %d", what, resp.StatusCode)
}

func retryAfter(h string) time.Duration {
	if s, err := strconv.Atoi(h); err == nil && s > 0 {
		return time.Duration(s) * time.Second
	}
	return defaultRetryAfter
}

// scrub tira a URL do erro de rede (ela tem a chave).
func scrub(err error) error {
	var ue *url.Error
	if errors.As(err, &ue) {
		return ue.Err
	}
	return err
}
