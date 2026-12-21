package call

import (
	"context"
	"errors"
	"log"

	"gin-quickstart/backend/internal/permission"
)

// Canal de voz 18+ (ADR 0111): sem confirmar a idade ninguém entra nem fica. As
// permissões do canal já saem zeradas (permission/age.go); aqui ficam só os
// caminhos que não passam por elas.

// requireAge: ErrAgeRestricted se falta confirmar a idade no canal.
func (s *Service) requireAge(ctx context.Context, channelID, userID string) error {
	if s.perms == nil {
		return nil
	}
	if _, err := s.channelPerms(ctx, channelID, userID); errors.Is(err, permission.ErrAgeRestricted) {
		return err
	}
	return nil
}

// canOpenInvite: o convidado entraria agora no canal do convite.
func (s *Service) canOpenInvite(ctx context.Context, callID, userID string) error {
	channelID, _, err := s.channelScope(callID)
	if err != nil {
		return err
	}
	if err := s.requireAge(ctx, channelID, userID); err != nil {
		return err
	}
	return s.requireRoom(ctx, callID, userID)
}

// LeaveIfBarred tira userID da chamada do canal 18+ em que ele está, se ele não
// pode mais (desfez a confirmação ou trocou a data de nascimento).
func (s *Service) LeaveIfBarred(ctx context.Context, userID string) {
	loc, ok := s.voiceLocationOf(userID)
	if !ok || s.requireAge(ctx, loc.channelID, userID) == nil {
		return
	}
	if err := s.kick(ctx, loc.callID, userID); err != nil {
		log.Printf("[call] canal 18+: tirar %s de %s: %v", userID, loc.callID, err)
	}
}
