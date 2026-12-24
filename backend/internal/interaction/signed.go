package interaction

import (
	"context"
	"crypto/ed25519"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"strconv"
	"time"

	"gin-quickstart/backend/internal/linkpreview"
)

// Chamada HTTP assinada como a do Discord: Ed25519 sobre o horário e o corpo, para
// os exemplos e as bibliotecas que já existem servirem.

const maxAnswerBytes = 1 << 20

// Poster faz o POST sem deixar o servidor virar ponte para a rede interna
// (linkpreview.SafeClient).
type Poster interface {
	PostJSON(ctx context.Context, url string, headers map[string]string, body []byte, limit int64) (status int, answer []byte, err error)
}

// sign monta os cabeçalhos da assinatura.
func sign(key ed25519.PrivateKey, body []byte, now time.Time) map[string]string {
	timestamp := strconv.FormatInt(now.Unix(), 10)
	signature := ed25519.Sign(key, append([]byte(timestamp), body...))
	return map[string]string{"X-Signature-Timestamp": timestamp, "X-Signature-Ed25519": hex.EncodeToString(signature)}
}

// endpointError é uma falha do endereço do bot, no texto que o dono lê na ficha.
type endpointError struct {
	reason string
	status int // 0 = não chegou a responder
}

func (e *endpointError) Error() string { return e.reason }

// post manda o corpo assinado e devolve a resposta 2xx. O erro é *endpointError.
func post(ctx context.Context, client Poster, url string, headers map[string]string, body []byte) ([]byte, error) {
	status, answer, err := client.PostJSON(ctx, url, headers, body, maxAnswerBytes)
	switch {
	case err != nil:
		return nil, &endpointError{reason: explain(err)}
	case status >= 300 && status < 400:
		return nil, &endpointError{fmt.Sprintf("respondeu com um redirecionamento (%d)", status), status}
	case status < 200 || status > 299:
		return nil, &endpointError{fmt.Sprintf("respondeu com o código %d", status), status}
	}
	return answer, nil
}

const lateReason = "não respondeu em 3 segundos"

func explain(err error) string {
	var netErr net.Error
	switch {
	case errors.Is(err, linkpreview.ErrBlocked):
		return "é um endereço que a Salinha não chama (só https, na internet)"
	case errors.Is(err, linkpreview.ErrBodyTooBig):
		return "respondeu com mais de 1 MB"
	case errors.Is(err, context.DeadlineExceeded), errors.As(err, &netErr) && netErr.Timeout():
		return lateReason
	}
	return "não aceitou a conexão"
}

// readCallback lê a resposta HTTP: é o callback, ou nada (o bot responde pela API).
func readCallback(answer []byte) (*Callback, error) {
	if len(answer) == 0 {
		return nil, nil
	}
	var cb Callback
	if err := json.Unmarshal(answer, &cb); err != nil {
		return nil, &endpointError{reason: "respondeu algo que não é o JSON de uma resposta"}
	}
	return &cb, nil
}
