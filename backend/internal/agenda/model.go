// Package agenda: o que a pessoa deixou marcado para depois (ADR 0116):
// mensagens agendadas e lembretes de mensagem. Tudo é só dela, e um varredor
// só (sweeper.go) cuida das duas coisas.
package agenda

import (
	"context"
	"errors"
	"time"

	"gin-quickstart/backend/internal/message"
)

const (
	// MaxScheduled: mensagens agendadas pendentes por pessoa.
	MaxScheduled = 25
	// MaxReminders: lembretes pendentes por pessoa.
	MaxReminders = 100
	// MaxScheduleAhead: até quando dá para agendar.
	MaxScheduleAhead = 30 * 24 * time.Hour
	// MaxRemindAhead: até quando dá para pedir lembrete (1 ano, contando o bissexto).
	MaxRemindAhead = 366 * 24 * time.Hour
	// MaxLateness: o servidor voltou depois disso, a mensagem não sai mais.
	MaxLateness = time.Hour

	// timeSlack: folga do limite para o relógio do aparelho e a viagem do pedido.
	timeSlack = 5 * time.Minute
)

var (
	ErrInvalidTime  = errors.New("invalid time")
	ErrInvalidInput = errors.New("invalid request")
	ErrFull         = errors.New("pending limit reached")
	ErrNotFound     = errors.New("not found")
	// ErrSending: a mensagem está saindo agora; não dá mais para mexer.
	ErrSending = errors.New("message is being sent")
)

// Situação da mensagem agendada. A que saiu não fica: a linha é apagada.
const (
	StatusPending = "pending"
	StatusSending = "sending"
	StatusFailed  = "failed"
)

// Scheduled é uma mensagem agendada, como a pessoa a vê.
type Scheduled struct {
	ID             string     `json:"id"`
	ChannelID      *string    `json:"channel_id,omitempty"`
	ConversationID *string    `json:"conversation_id,omitempty"`
	Content        string     `json:"content"`
	ReplyToID      *string    `json:"reply_to_id,omitempty"`
	MentionRoleIDs []string   `json:"mention_role_ids"`
	SendAt         time.Time  `json:"send_at"`
	Status         string     `json:"status"`
	FailReason     *string    `json:"fail_reason,omitempty"`
	SeenAt         *time.Time `json:"seen_at,omitempty"`
	// Origin: para onde vai. Ausente quando a sala sumiu ou a pessoa não a vê mais.
	Origin *message.FavoriteOrigin `json:"origin,omitempty"`
	userID string
}

func (m Scheduled) room() message.Room {
	return message.Room{ChannelID: orEmpty(m.ChannelID), ConversationID: orEmpty(m.ConversationID)}
}

func (m Scheduled) outgoing() message.Outgoing {
	return message.Outgoing{
		ID: m.ID, Room: m.room(), AuthorID: m.userID, Content: m.Content,
		ReplyToID: m.ReplyToID, MentionRoleIDs: m.MentionRoleIDs,
	}
}

// Situação da mensagem de um lembrete.
const (
	StateOK = "ok"
	// StateDeleted: a mensagem foi apagada (ou venceu, nas temporárias).
	StateDeleted = "deleted"
	// StateNoAccess: a pessoa não lê mais a sala.
	StateNoAccess = "no_access"
)

// Reminder é um lembrete. Message e Origin só vêm com StateOK.
type Reminder struct {
	ID        string                  `json:"id"`
	MessageID *string                 `json:"message_id,omitempty"`
	RemindAt  time.Time               `json:"remind_at"`
	FiredAt   *time.Time              `json:"fired_at,omitempty"`
	SeenAt    *time.Time              `json:"seen_at,omitempty"`
	State     string                  `json:"state"`
	Message   *message.Message        `json:"message,omitempty"`
	Origin    *message.FavoriteOrigin `json:"origin,omitempty"`
	userID    string
}

// Notice é um aviso para o celular da pessoa.
type Notice struct {
	UserID string
	Title  string
	Body   string
	Data   map[string]string
}

// Pusher manda o aviso para os aparelhos (push.Notifier).
type Pusher interface {
	Push(n Notice)
}

// publisher fala só com as conexões da própria pessoa (o Hub).
type publisher interface {
	SendToUser(userID string, event []byte)
}

// messageReader lê as mensagens dos lembretes, sem o conteúdo das salas que a
// pessoa não lê mais (message.FavoriteService).
type messageReader interface {
	Preview(ctx context.Context, userID string, messageIDs []string) ([]message.Favorite, error)
}

// checkTime: no futuro e até max à frente.
func checkTime(at, now time.Time, max time.Duration) error {
	if !at.After(now) || at.After(now.Add(max+timeSlack)) {
		return ErrInvalidTime
	}
	return nil
}

func orEmpty(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}
