// Package riotapi fala com a API da Riot Games: conta pelo Riot ID
// (account-v1), partida em andamento (spectator-v5) e partida terminada
// (match-v5) do League of Legends, e as mesmas do Teamfight Tactics
// (tft.go). Só net/http, cabeçalho X-Riot-Token, limitador
// próprio e respeito ao Retry-After do 429. Os erros nunca trazem a chave.
// ADR 0081.
package riotapi

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"time"

	"gin-quickstart/backend/internal/platform/apilimit"
)

// defaultRetryAfter: 429 sem Retry-After (limite do serviço da Riot).
const defaultRetryAfter = 10 * time.Second

type Client struct {
	key   string
	hosts func(route string) string
	hc    *http.Client
	lim   *apilimit.Limiter
}

// Limit: no máximo N pedidos a cada Per.
type Limit = apilimit.Limit

// DevLimits: os limites de uma chave pessoal ou de desenvolvimento.
var DevLimits = []Limit{{N: 20, Per: time.Second}, {N: 100, Per: 2 * time.Minute}}

// New: cliente da API pública (https://<rota>.api.riotgames.com) com os
// limites de uma chave de desenvolvimento.
func New(key string) *Client {
	return NewWithBase(key, func(route string) string { return "https://" + route + ".api.riotgames.com" }, &http.Client{Timeout: 10 * time.Second})
}

// NewWithBase: hosts dá a base de cada rota (plataforma como br1 ou região
// como americas); para testes e proxies.
func NewWithBase(key string, hosts func(route string) string, hc *http.Client) *Client {
	return &Client{key: key, hosts: hosts, hc: hc, lim: apilimit.New(DevLimits...)}
}

// WithLimits troca os limites (chave de produção tem outros).
func (c *Client) WithLimits(limits ...Limit) *Client {
	c.lim = apilimit.New(limits...)
	return c
}

// AccountByRiotID: a conta de nome#tag na região (americas, europe, asia, sea).
func (c *Client) AccountByRiotID(ctx context.Context, region, gameName, tagLine string) (Account, error) {
	var out accountJSON
	path := "/riot/account/v1/accounts/by-riot-id/" + url.PathEscape(gameName) + "/" + url.PathEscape(tagLine)
	if err := c.get(ctx, region, path, "conta", &out); err != nil {
		return Account{}, err
	}
	return Account{PUUID: out.PUUID, GameName: out.GameName, TagLine: out.TagLine}, nil
}

// ActiveGame: a partida em andamento de puuid na plataforma; false se não
// está jogando (404).
func (c *Client) ActiveGame(ctx context.Context, platform, puuid string) (Game, bool, error) {
	var out gameJSON
	err := c.get(ctx, platform, "/lol/spectator/v5/active-games/by-summoner/"+url.PathEscape(puuid), "partida ao vivo", &out)
	if found, err := foundOr(err); !found {
		return Game{}, false, err
	}
	return out.game(), true, nil
}

// game: a partida em andamento como o spectator devolve (LoL e TFT têm o
// mesmo formato); gameStartTime 0 (carregando) deixa StartedAt zero.
func (out gameJSON) game() Game {
	g := Game{ID: out.GameID, PlatformID: out.PlatformID, QueueID: out.QueueID, GameType: out.GameType, LengthSeconds: out.GameLength}
	if out.GameStartTime > 0 {
		g.StartedAt = time.UnixMilli(out.GameStartTime)
	}
	return g
}

// Match: a partida terminada; false se ainda não foi publicada (404).
func (c *Client) Match(ctx context.Context, region, matchID string) (Match, bool, error) {
	var out matchJSON
	err := c.get(ctx, region, "/lol/match/v5/matches/"+url.PathEscape(matchID), "partida", &out)
	if found, err := foundOr(err); !found {
		return Match{}, false, err
	}
	m := Match{DurationSeconds: out.Info.GameDuration, Participants: make([]Participant, len(out.Info.Participants))}
	for i, p := range out.Info.Participants {
		m.Participants[i] = Participant{PUUID: p.PUUID, Win: p.Win, EarlySurrender: p.GameEndedInEarlySurrender}
	}
	return m, true, nil
}

// foundOr: 404 vira "não achou" sem erro.
func foundOr(err error) (bool, error) {
	if err == ErrNotFound {
		return false, nil
	}
	return err == nil, err
}

// get faz o pedido (depois do limitador) e decodifica o JSON. what nomeia
// o pedido nos erros (sem URL, sem chave, sem o Riot ID de ninguém).
func (c *Client) get(ctx context.Context, route, path, what string, out any) error {
	if err := c.reserve(ctx); err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, c.hosts(route)+path, nil)
	if err != nil {
		return fmt.Errorf("riot %s: pedido inválido", what)
	}
	req.Header.Set("X-Riot-Token", c.key)
	resp, err := c.hc.Do(req)
	if err != nil {
		return fmt.Errorf("riot %s: %w: %w", what, ErrUnavailable, scrub(err))
	}
	defer resp.Body.Close()
	if err := c.statusErr(resp, what); err != nil {
		io.Copy(io.Discard, io.LimitReader(resp.Body, 64<<10))
		return err
	}
	if err := json.NewDecoder(io.LimitReader(resp.Body, 4<<20)).Decode(out); err != nil {
		return fmt.Errorf("riot %s: resposta inválida: %v", what, err)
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

// statusErr traduz o status HTTP; 429 bloqueia o limitador pelo Retry-After;
// 5xx é ErrUnavailable.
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
		return ErrUnauthorized
	case resp.StatusCode >= http.StatusInternalServerError:
		return fmt.Errorf("riot %s: status %d: %w", what, resp.StatusCode, ErrUnavailable)
	}
	return fmt.Errorf("riot %s: status %d", what, resp.StatusCode)
}

func retryAfter(h string) time.Duration {
	if s, err := strconv.Atoi(h); err == nil && s > 0 {
		return time.Duration(s) * time.Second
	}
	return defaultRetryAfter
}

// scrub tira a URL do erro de rede (o caminho tem o Riot ID de alguém).
func scrub(err error) error {
	if ue, ok := err.(*url.Error); ok {
		return ue.Err
	}
	return err
}
