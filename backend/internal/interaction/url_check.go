package interaction

import (
	"context"
	"crypto/ed25519"
	"encoding/json"
	"time"

	"gin-quickstart/backend/internal/botapp"
	"gin-quickstart/backend/internal/platform/ratelimit"

	"github.com/google/uuid"
)

// Keys lê a chave privada de um bot (botapp.Repository).
type Keys interface {
	SigningKey(ctx context.Context, botID string) (ed25519.PrivateKey, error)
}

// URLChecker confere o endereço das interações na hora de salvar: ele tem de
// responder ao ping e recusar uma assinatura errada, senão qualquer um poderia
// mandar pedidos falsos ao bot.
type URLChecker struct {
	keys   Keys
	client Poster
	checks *ratelimit.Limiter
}

func NewURLChecker(keys Keys, client Poster) *URLChecker {
	return &URLChecker{keys: keys, client: client, checks: ratelimit.New(10, time.Minute, 10_000)}
}

// Check devolve *botapp.URLCheckError com o que corrigir.
func (c *URLChecker) Check(ctx context.Context, bot botapp.Bot, url string) error {
	if _, ok := c.checks.Allow(orZero(bot.OwnerID)); !ok {
		return &botapp.URLCheckError{Reason: "Muitas tentativas de salvar o endereço. Espere um minuto."}
	}
	key, err := c.keys.SigningKey(ctx, bot.ID)
	if err != nil {
		return err
	}
	body, _ := json.Marshal(map[string]string{"id": uuid.NewString(), "type": TypePing, "bot_id": bot.ID})
	now := time.Now()
	answer, err := c.ping(ctx, url, sign(key, body, now), body)
	if err != nil {
		return refused("O endereço " + err.Error() + ".")
	}
	if !isPong(answer) {
		return refused(`O endereço respondeu ao ping, mas não com {"type":"pong"}.`)
	}
	if _, err := c.ping(ctx, url, sign(forgedKey(), body, now), body); err == nil {
		return refused("O endereço aceitou um pedido com a assinatura errada. Confira a assinatura de cada pedido com a chave pública do bot e responda 401 quando ela não bater.")
	}
	return nil
}

func refused(reason string) error { return &botapp.URLCheckError{Reason: reason} }

func (c *URLChecker) ping(ctx context.Context, url string, headers map[string]string, body []byte) ([]byte, error) {
	ctx, cancel := context.WithTimeout(ctx, AnswerTime)
	defer cancel()
	return post(ctx, c.client, url, headers, body)
}

// forgedKey: a chave de ninguém.
func forgedKey() ed25519.PrivateKey {
	_, key, _ := ed25519.GenerateKey(nil) // nil = crypto/rand, que não falha
	return key
}

// isPong aceita o nosso "pong" e o 1 do Discord.
func isPong(answer []byte) bool {
	var pong struct {
		Type any `json:"type"`
	}
	if json.Unmarshal(answer, &pong) != nil {
		return false
	}
	return pong.Type == "pong" || pong.Type == 1.0
}
