package message

import (
	"context"
	"errors"

	"gin-quickstart/backend/internal/permission"
)

// Canal 18+ (ADR 0111): quem não confirmou a idade não lê nem escreve, porque as
// permissões do canal já saem zeradas (permission/age.go). Aqui ficam o erro que
// o app reconhece e a regra que as permissões não cobrem: o conteúdo de um canal
// 18+ não sai dele por encaminhamento.

// ageError é um "sem acesso à sala" com motivo próprio: quem só confere
// ErrNoRoomAccess (servir anexo, favoritas) segue tratando como sem acesso.
type ageError struct{}

func (ageError) Error() string { return permission.ErrAgeRestricted.Error() }

func (ageError) Is(target error) bool {
	return target == ErrNoRoomAccess || target == permission.ErrAgeRestricted
}

// ErrAgeRestricted: canal 18+ e a pessoa não confirmou a idade.
var ErrAgeRestricted error = ageError{}

// ErrForwardAgeRestricted: mensagem de canal 18+ só vai para outro canal 18+.
var ErrForwardAgeRestricted = errors.New("Mensagem de canal 18+ só pode ser encaminhada para outro canal 18+.")

// AgeRestrictedChannels diz se um canal é 18+ (permission.Service).
type AgeRestrictedChannels interface {
	ChannelAgeRestricted(ctx context.Context, channelID string) (bool, error)
}

// CanLeave: a mensagem pode ir da origem para o destino. A de canal 18+ não vai
// para DM nem para canal comum, onde quem não confirmou a idade a veria.
func (r *ForwardRooms) CanLeave(ctx context.Context, origin, target Room) error {
	if origin.ChannelID == "" {
		return nil
	}
	restricted, err := r.ages.ChannelAgeRestricted(ctx, origin.ChannelID)
	if err != nil || !restricted {
		return err
	}
	if target.ChannelID != "" {
		if ok, err := r.ages.ChannelAgeRestricted(ctx, target.ChannelID); err != nil || ok {
			return err
		}
	}
	return ErrForwardAgeRestricted
}
