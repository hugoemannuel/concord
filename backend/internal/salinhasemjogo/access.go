package salinhasemjogo

import (
	"context"
	"errors"
	"log"

	"gin-quickstart/backend/internal/guest"
)

// grantAccess dá a quem pegou o lugar o acesso de visitante à call (membro do
// servidor não precisa) e manda a DM com o link da partida. Sem acesso, o lugar
// é devolvido e o erro sobe; a DM falhar só fica no log (o painel também
// oferece "Entrar na call").
func (s *Service) grantAccess(ctx context.Context, m *Match, userID, origin string) error {
	if m.Audience == AudienceServer {
		return nil
	}
	passID, err := s.deps.Access.IssuePass(ctx, guest.IssueInput{
		ServerID: m.ServerID, ChannelID: m.ChannelID, UserID: userID, IssuedBy: m.CreatedBy, ExpiresAt: m.endsAt(),
	})
	if err != nil {
		if _, relErr := s.store.Release(ctx, m.ID, userID); relErr != nil {
			log.Printf("[salinhas] devolver lugar de %s em %s: %v", userID, m.ID, relErr)
		}
		return mapAccessErr(err)
	}
	if passID != "" {
		if err := s.store.SetPass(ctx, m.ID, userID, passID); err != nil {
			log.Printf("[salinhas] guardar acesso de %s em %s: %v", userID, m.ID, err)
		}
	}
	s.dm(ctx, userID, confirmedText(*m, s.channelName(ctx, m.ChannelID), s.serverName(ctx, m.ServerID), origin+MatchPath+m.ID))
	return nil
}

func mapAccessErr(err error) error {
	switch {
	case errors.Is(err, guest.ErrNotFound):
		return ErrBanned
	case errors.Is(err, guest.ErrNotVoiceChannel):
		return ErrInvalidChannel
	case errors.Is(err, guest.ErrAgeRestricted):
		return ErrAgeRestricted
	}
	return err
}

// endAccess encerra o acesso de visitante do lugar, se havia.
func (s *Service) endAccess(ctx context.Context, seat Seat) {
	if seat.GuestPassID != nil {
		s.deps.Access.EndPassByID(ctx, *seat.GuestPassID, guest.EndRevoked)
	}
}

// dm manda a mensagem do Salinha Bot; falha só vai para o log.
func (s *Service) dm(ctx context.Context, userID, text string) {
	if err := s.deps.Notify.Notify(ctx, userID, text); err != nil {
		log.Printf("[salinhas] DM para %s: %v", userID, err)
	}
}

func (s *Service) channelName(ctx context.Context, channelID string) string {
	ch, err := s.deps.Channels.FindByID(ctx, channelID)
	if err != nil {
		return ""
	}
	return ch.Name
}
