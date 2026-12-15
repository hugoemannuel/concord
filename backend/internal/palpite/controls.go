package palpite

import (
	"context"
	"errors"
)

// controls: nil se userID é quem abriu ou quem transmite, com conta real
// (nem convidado, nem bot, e-mail confirmado) e ainda com acesso: na call
// ou, fora dela, no lugar da call (o canal do servidor que vê ou a DM).
// Quem só parou de transmitir ou saiu da call segue podendo marcar o
// resultado (os 30 min depois do fim da live). Senão ErrForbidden; erro
// ao ler a conta volta como está.
func (s *Service) controls(ctx context.Context, p Palpite, userID string) error {
	if userID == "" || (userID != p.OpenerID && userID != p.SharerID) {
		return ErrForbidden
	}
	if err := s.requireReal(ctx, userID); err != nil {
		return forbiddenIfIneligible(err)
	}
	if !s.calls.IsParticipant(p.CallID, userID) && !s.calls.BelongsToPlace(ctx, p.CallID, userID) {
		return ErrForbidden
	}
	return nil
}

// forbiddenIfIneligible: conta que não pode palpitar (ou que sumiu) não
// controla o palpite; outro erro (banco fora) volta como está.
func forbiddenIfIneligible(err error) error {
	if errors.Is(err, ErrNotEligible) || errors.Is(err, ErrNotFound) {
		return ErrForbidden
	}
	return err
}

// mayCancel (aberto): quem modera a call sempre; quem abriu ou transmite
// (controls) no manual e, no LoL e no TFT, só enquanto a partida não foi
// achada (depois, quem joga veria a derrota e cancelaria). Por histórico a
// partida só é achada no fim; o que segura quem joga é a trava: travado,
// só quem modera cancela direto e o resto pede ao outro lado
// (cancel_actions.go).
func (s *Service) mayCancel(ctx context.Context, p Palpite, userID string) error {
	if !p.Mode.Automatic() || p.RiotMatch == "" {
		err := s.controls(ctx, p, userID)
		if !errors.Is(err, ErrForbidden) {
			return err
		}
	}
	if s.calls.CanModerate(ctx, p.CallID, userID) {
		return nil
	}
	return ErrForbidden
}
