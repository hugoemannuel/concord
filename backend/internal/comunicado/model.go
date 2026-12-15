// Package comunicado manda uma DM do Salinha Bot a todas as contas, ou a
// algumas, a pedido de quem está na própria máquina (ADR 0096). É o canal
// para o recado que precisa de notificação e que a pessoa vai querer achar
// depois; o cartão em destaque dentro do app é o internal/aviso.
package comunicado

import (
	"errors"
	"strings"
)

var (
	ErrEmptyText        = errors.New("texto vazio")
	ErrTextTooLong      = errors.New("texto maior que uma mensagem")
	ErrInvalidText      = errors.New("texto com caractere inválido")
	ErrAudience         = errors.New("informe all ou to (um dos dois)")
	ErrInvalidRecipient = errors.New("destinatário inválido")
	ErrBusy             = errors.New("já existe um envio em andamento")
	ErrWeakToken        = errors.New("COMUNICADO_TOKEN curto demais")
)

// MinTokenLength: o COMUNICADO_TOKEN é um segredo gerado (openssl rand -hex 32), não uma senha.
const MinTokenLength = 32

// Input: o texto e para quem vai. All manda a toda conta ativa; To, só aos ids
// listados (que também precisam ser de contas ativas). Os dois juntos, ou
// nenhum, é pedido inválido: nada sai por engano.
type Input struct {
	Text string   `json:"text"`
	To   []string `json:"to"`
	All  bool     `json:"all"`
}

// Result: quantas contas receberam e os ids que ficaram sem receber (o envio
// falhou ou o backend desligou antes de chegar neles).
type Result struct {
	Sent   int      `json:"sent"`
	Failed []string `json:"failed"`
}

// ParseToken lê o COMUNICADO_TOKEN do ambiente. Vazio desliga a rota (sem
// erro); curto demais também desliga, com erro para o log.
func ParseToken(env string) (string, error) {
	token := strings.TrimSpace(env)
	if token == "" {
		return "", nil
	}
	if len(token) < MinTokenLength {
		return "", ErrWeakToken
	}
	return token, nil
}
