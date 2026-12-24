// Package interaction é a conversa entre uma pessoa e um bot: ela usa um comando,
// aperta um botão ou manda um modal, o bot recebe um evento e responde em até 3
// segundos (ou avisa que vai demorar e tem 15 minutos). Tudo que está em aberto
// fica em memória, com teto: reiniciar o servidor encerra as interações, com aviso.
//
// open.go abre, deliver.go entrega ao bot (motor sem código, HTTP assinado ou
// gateway), respond.go e followup.go tratam o que ele responde.
package interaction

import (
	"encoding/json"
	"errors"
	"time"

	"gin-quickstart/backend/internal/message"
)

const (
	// AnswerTime: prazo da primeira resposta.
	AnswerTime = 3 * time.Second
	// Lifetime: até quando o bot continua a interação, e quanto dura uma efêmera
	// desde o último uso.
	Lifetime = 15 * time.Minute
	// maxMessages: quantas mensagens uma interação pode render.
	maxMessages = 20

	maxSessions       = 10_000
	maxEphemerals     = 10_000
	maxEphemeralBytes = 32 << 20
	// maxBotEphemeralBytes: o que as efêmeras de um bot só ocupam.
	maxBotEphemeralBytes = 4 << 20
)

// Tipos de interação (contrato público).
const (
	TypeCommand   = "command"
	TypeComponent = "component"
	TypeModal     = "modal"
	TypePing      = "ping"
)

// Tipos de resposta do bot.
const (
	Reply       = "reply"
	Defer       = "defer"
	Update      = "update"
	DeferUpdate = "defer_update"
	OpenModal   = "modal"
)

// Por que uma interação falhou (interaction:failed).
const (
	reasonTimeout     = "timeout"
	reasonUnavailable = "unavailable"
	reasonRestarted   = "restarted"
)

var (
	// Para o bot.
	ErrNotFound        = errors.New("esta interação não existe ou já venceu: a primeira resposta tem 3 segundos, e as seguintes, 15 minutos")
	ErrAlreadyAnswered = errors.New("esta interação já foi respondida: mande outra mensagem em /messages ou edite /messages/@original")
	ErrInvalidType     = errors.New("type precisa ser reply, defer, update, defer_update ou modal")
	ErrNoSource        = errors.New("update e defer_update só valem para botão ou lista (ou modal aberto por um deles)")
	ErrModalInModal    = errors.New("um modal não pode abrir outro modal")
	ErrNoOriginal      = errors.New("esta interação ainda não tem uma mensagem para editar ou apagar")
	ErrTooManyMessages = errors.New("esta interação já mandou mensagens demais")

	// Para quem usa.
	ErrInvalidUse        = errors.New("Pedido inválido.")
	ErrBotGone           = errors.New("Este bot não está mais disponível aqui.")
	ErrComponentNotFound = errors.New("Este botão não existe mais.")
	ErrComponentDisabled = errors.New("Este botão está desligado.")
	ErrExpired           = errors.New("Esta resposta venceu. Use o comando de novo.")
)

// InvalidValue é uma opção do comando, um campo do modal ou a escolha de uma lista
// que não serve; o app mostra Reason no campo.
type InvalidValue struct {
	// Kind: "option", "field" ou "values".
	Kind, Name, Reason string
}

func (e *InvalidValue) Error() string { return e.Reason }

// Event é o que o bot recebe (o data de interaction.create e o corpo do HTTP).
type Event struct {
	ID    string `json:"id"`
	Token string `json:"token"`
	Type  string `json:"type"`
	BotID string `json:"bot_id"`

	ServerID       string `json:"server_id,omitempty"`
	ChannelID      string `json:"channel_id,omitempty"`
	ConversationID string `json:"conversation_id,omitempty"`

	User User `json:"user"`
	// Member: nulo numa DM.
	Member *Member `json:"member"`

	Command   *CommandUse   `json:"command,omitempty"`
	Component *ComponentUse `json:"component,omitempty"`
	Modal     *ModalUse     `json:"modal,omitempty"`
	// Message: a mensagem do botão (também no modal aberto por ele).
	Message *Message `json:"message"`
}

type User struct {
	ID          string `json:"id"`
	Username    string `json:"username"`
	DisplayName string `json:"display_name"`
}

type Member struct {
	Nickname *string  `json:"nickname"`
	RoleIDs  []string `json:"role_ids"`
	// Permissions: as da pessoa neste canal.
	Permissions int64 `json:"permissions"`
}

// CommandUse: só as opções preenchidas; pessoa, canal e cargo vão pelo id.
type CommandUse struct {
	Name    string         `json:"name"`
	Options map[string]any `json:"options"`
}

// ComponentUse: Kind é "button" ou "select"; Values, o que foi escolhido na lista.
type ComponentUse struct {
	CustomID string   `json:"custom_id"`
	Kind     string   `json:"kind"`
	Values   []string `json:"values"`
}

type ModalUse struct {
	CustomID string            `json:"custom_id"`
	Values   map[string]string `json:"values"`
}

// Message é a mensagem como a API a devolve, mais a marca de efêmera.
type Message struct {
	message.Message
	Ephemeral bool `json:"ephemeral,omitempty"`
}

// Callback é a resposta do bot, igual pelos três caminhos.
type Callback struct {
	Type string `json:"type"`
	Data Data   `json:"data"`
}

// Data é uma mensagem ou um modal. Na edição, campo que não veio fica como está.
type Data struct {
	Content         *string         `json:"content,omitempty"`
	Embeds          json.RawMessage `json:"embeds,omitempty"`
	Components      json.RawMessage `json:"components,omitempty"`
	AllowedMentions json.RawMessage `json:"allowed_mentions,omitempty"`
	Ephemeral       bool            `json:"ephemeral,omitempty"`
	// MentionRoleIDs: só do motor sem código (message.RichPost).
	MentionRoleIDs []string `json:"-"`

	CustomID string          `json:"custom_id,omitempty"`
	Title    string          `json:"title,omitempty"`
	Fields   json.RawMessage `json:"fields,omitempty"`
}
