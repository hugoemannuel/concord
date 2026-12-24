// Package webhook é o endereço por canal que escreve sem login, no formato do
// Discord. O autor das mensagens é um usuário escondido (users.bot_kind =
// 'webhook') com o mesmo id do webhook: não é membro do servidor, não aparece em
// busca nem recebe DM. Quem gerencia o servidor cria e cuida (service.go); quem
// tem o endereço usa (use.go). Ver docs/adr, "mensagens ricas e webhooks".
package webhook

import (
	"errors"
	"time"
)

const (
	// MaxPerChannel: quantos webhooks cabem num canal (como no Discord).
	MaxPerChannel = 15
	// MaxName: o nome do webhook; na mensagem, username vai até MaxUsername.
	MaxName     = 64
	MaxUsername = 80
)

var (
	// ErrNotFound: não existe, é de um canal que a pessoa não vê ou o token está
	// errado. É uma resposta só, para o endereço não virar um jeito de descobrir ids.
	ErrNotFound       = errors.New("Webhook não encontrado.")
	ErrForbidden      = errors.New("Só quem gerencia o servidor mexe nos webhooks.")
	ErrChannel        = errors.New("Webhook só funciona em canal de texto comum.")
	ErrOtherServer    = errors.New("O canal precisa ser do mesmo servidor.")
	ErrLimit          = errors.New("Este canal já tem 15 webhooks.")
	ErrName           = errors.New("O nome precisa ter de 1 a 64 letras.")
	ErrThreadNotFound = errors.New("Tópico não encontrado neste canal.")
	ErrThreadLocked   = errors.New("Este tópico está fechado.")
)

// Webhook é o que a API devolve a quem gerencia.
type Webhook struct {
	ID        string  `json:"id"`
	ServerID  string  `json:"server_id"`
	ChannelID string  `json:"channel_id"`
	Name      string  `json:"name"`
	AvatarURL *string `json:"avatar_url"`
	Token     string  `json:"token"`
	// Path é o endereço completo sem a origem: o app soma a da API.
	Path      string    `json:"path"`
	CreatedBy *Creator  `json:"created_by"`
	CreatedAt time.Time `json:"created_at"`
	// LastUsedAt: a última mensagem (com folga de um minuto); nil = nunca usado.
	LastUsedAt *time.Time `json:"last_used_at"`
}

// Creator é quem criou o webhook; nil se a conta foi apagada.
type Creator struct {
	ID          string `json:"id"`
	DisplayName string `json:"display_name"`
}

// creatorID: de quem é a permissão de @all e de cargo nas mensagens ("" = de ninguém).
func (w *Webhook) creatorID() string {
	if w.CreatedBy == nil {
		return ""
	}
	return w.CreatedBy.ID
}
