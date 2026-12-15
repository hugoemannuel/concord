// Package faceit fala com a FACEIT Data API v4
// (https://docs.faceit.com/docs/data-api/): o jogador pelo nickname e o
// histórico de partidas de CS2 dele. Só partidas jogadas na FACEIT. Chave
// server-side no cabeçalho Authorization (Bearer), FACEIT_API_KEY. Só
// net/http, limitador próprio e respeito ao 429. Os erros nunca trazem a
// chave. ADR 0104.
package faceit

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

// DefaultBase: a Data API v4.
const DefaultBase = "https://open.faceit.com/data/v4"

// Limits: a FACEIT não documenta o limite; por cautela, 60 por minuto.
var Limits = []apilimit.Limit{{N: 60, Per: time.Minute}}

// defaultRetryAfter: 429 sem Retry-After.
const defaultRetryAfter = time.Minute

// historyLimit: o máximo de partidas por página (swagger: limit até 100).
const historyLimit = 100

type Client struct {
	base string
	key  string
	hc   *http.Client
	lim  *apilimit.Limiter
}

func New(key string) *Client {
	return NewWithBase(DefaultBase, key, &http.Client{Timeout: 10 * time.Second})
}

// NewWithBase: outra base (testes e proxies).
func NewWithBase(base, key string, hc *http.Client) *Client {
	return &Client{base: base, key: key, hc: hc, lim: apilimit.New(Limits...)}
}

// PlayerByNickname: o jogador com esse nickname (GET /players?nickname=).
func (c *Client) PlayerByNickname(ctx context.Context, nickname string) (Player, error) {
	var out playerJSON
	q := url.Values{"nickname": {nickname}}
	if err := c.get(ctx, "/players?"+q.Encode(), "jogador", &out); err != nil {
		return Player{}, err
	}
	if out.PlayerID == "" {
		return Player{}, ErrNotFound
	}
	return Player{ID: out.PlayerID, Nickname: out.Nickname}, nil
}

// History: as partidas de CS2 do jogador desde from (GET
// /players/{id}/history?game=cs2). from vai em segundos: se a FACEIT
// esperar milissegundos, a busca só fica mais larga.
func (c *Client) History(ctx context.Context, playerID string, from time.Time) ([]Match, error) {
	var out historyJSON
	q := url.Values{"game": {"cs2"}, "from": {strconv.FormatInt(from.Unix(), 10)}, "limit": {strconv.Itoa(historyLimit)}}
	if err := c.get(ctx, "/players/"+url.PathEscape(playerID)+"/history?"+q.Encode(), "histórico", &out); err != nil {
		return nil, err
	}
	return out.matches(), nil
}

// get faz o pedido (depois do limitador) e decodifica o JSON. what nomeia
// o pedido nos erros (sem URL, sem chave, sem o nickname de ninguém).
func (c *Client) get(ctx context.Context, path, what string, out any) error {
	if err := c.reserve(ctx); err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, c.base+path, nil)
	if err != nil {
		return fmt.Errorf("faceit %s: pedido inválido", what)
	}
	req.Header.Set("Authorization", "Bearer "+c.key)
	resp, err := c.hc.Do(req)
	if err != nil {
		return fmt.Errorf("faceit %s: %w: %w", what, ErrUnavailable, scrub(err))
	}
	defer resp.Body.Close()
	if err := c.statusErr(resp, what); err != nil {
		io.Copy(io.Discard, io.LimitReader(resp.Body, 64<<10))
		return err
	}
	if err := json.NewDecoder(io.LimitReader(resp.Body, 4<<20)).Decode(out); err != nil {
		return fmt.Errorf("faceit %s: resposta inválida", what)
	}
	return nil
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
		return fmt.Errorf("faceit %s: %w", what, ErrUnauthorized)
	case resp.StatusCode >= http.StatusInternalServerError:
		return fmt.Errorf("faceit %s: status %d: %w", what, resp.StatusCode, ErrUnavailable)
	}
	return fmt.Errorf("faceit %s: status %d", what, resp.StatusCode)
}

func retryAfter(h string) time.Duration {
	if s, err := strconv.Atoi(h); err == nil && s > 0 {
		return time.Duration(s) * time.Second
	}
	return defaultRetryAfter
}

// scrub tira a URL do erro de rede (ela tem o nickname de alguém).
func scrub(err error) error {
	var ue *url.Error
	if errors.As(err, &ue) {
		return ue.Err
	}
	return err
}
