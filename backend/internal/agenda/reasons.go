package agenda

import (
	"errors"
	"fmt"

	"gin-quickstart/backend/internal/message"
)

// Por que a mensagem agendada não saiu. O app escreve o texto de cada motivo
// (frontend e mobile, features/agenda/lib/failReason.ts); o push usa failText.
const (
	ReasonRoomGone     = "room_gone"     // canal ou conversa apagada, ou que a pessoa não vê mais
	ReasonNoPermission = "no_permission" // saiu do servidor ou perdeu a permissão de escrever
	ReasonDMClosed     = "dm_closed"     // bloqueio, fim da amizade
	ReasonSlowmode     = "slowmode"
	ReasonReplyGone    = "reply_gone" // a mensagem respondida foi apagada
	ReasonInvalid      = "invalid"
	ReasonLate         = "late" // o servidor voltou tarde demais
)

var reasonByError = []struct {
	err    error
	reason string
}{
	{message.ErrRoomNotFound, ReasonRoomGone},
	{message.ErrNoRoomAccess, ReasonNoPermission},
	{message.ErrBlocked, ReasonDMClosed},
	{message.ErrCannotMessage, ReasonDMClosed},
	{message.ErrBotConversation, ReasonDMClosed},
	{message.ErrInvalidReply, ReasonReplyGone},
	{message.ErrContentRequired, ReasonInvalid},
	{message.ErrContentTooLong, ReasonInvalid},
}

// reasonOf: o motivo de uma recusa conhecida; "" = erro passageiro (banco), em
// que vale tentar de novo.
func reasonOf(err error) string {
	var slow *message.SlowmodeError
	if errors.As(err, &slow) {
		return ReasonSlowmode
	}
	for _, r := range reasonByError {
		if errors.Is(err, r.err) {
			return r.reason
		}
	}
	return ""
}

var failTexts = map[string]string{
	ReasonRoomGone:     "A conversa foi apagada ou você não tem mais acesso a ela.",
	ReasonNoPermission: "Você não pode mais mandar mensagem nesse canal ou tópico.",
	ReasonDMClosed:     "Você não pode mais mandar mensagem nessa conversa.",
	ReasonSlowmode:     "O canal está em modo lento e ainda não era a sua vez.",
	ReasonReplyGone:    "A mensagem que você respondia foi apagada.",
	ReasonLate:         "Não deu para enviar na hora marcada.",
}

// failText: o corpo do push da mensagem que não saiu, sem o texto dela.
func failText(reason string) string {
	if text, ok := failTexts[reason]; ok {
		return text
	}
	return "Abra a Salinha para copiar o texto ou reagendar."
}

// RefusedError: a mensagem não pode sair agora, com o motivo.
type RefusedError struct {
	Reason string
	Err    error
}

func (e *RefusedError) Error() string { return "message refused: " + e.Reason }
func (e *RefusedError) Unwrap() error { return e.Err }

// refused embrulha a recusa conhecida; o erro passageiro vira um erro comum.
func refused(err error) error { return refusedFor(reasonOf(err), err) }

func refusedFor(reason string, err error) error {
	if reason == "" {
		// Sem %w: a recusa não se confirmou, e quem lê não pode tomá-la por uma.
		return fmt.Errorf("envio não confirmado: %v", err)
	}
	return &RefusedError{Reason: reason, Err: err}
}
