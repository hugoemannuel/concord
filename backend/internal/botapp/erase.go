package botapp

import (
	"context"
	"log"
)

// Apagar o bot: a pedido do dono ou porque a conta do dono saiu ou foi suspensa.

// Delete apaga o bot de todos os servidores.
func (s *Service) Delete(ctx context.Context, bot Bot) error { return s.erase(ctx, bot.ID) }

func (s *Service) erase(ctx context.Context, botID string) error {
	if _, already := s.erasing.LoadOrStore(botID, true); already {
		return nil
	}
	defer s.erasing.Delete(botID)
	left := func() {}
	if s.leaving != nil {
		left = s.leaving(ctx, botID)
	}
	err := s.Eraser.Delete(ctx, botID)
	// Mesmo se falhar: na dúvida, o token é conferido de novo e as conexões caem.
	s.Tokens.Forget(botID)
	s.Access.Forget(botID)
	if err != nil {
		return err
	}
	left()
	return nil
}

// AccountDeleted: uma conta foi excluída; os bots dela ficaram sem dono. O usuário
// de um bot que Delete está apagando também passa por aqui, e não tem bots.
func (s *Service) AccountDeleted(ctx context.Context, userID string) {
	if _, isBot := s.erasing.Load(userID); !isBot {
		s.DeleteOrphans(ctx)
	}
}

// DeleteOrphans apaga os bots sem dono (o token deles já não vale).
func (s *Service) DeleteOrphans(ctx context.Context) {
	ids, err := s.Store.Orphans(ctx)
	if err != nil {
		log.Printf("[botapp] bots sem dono: %v", err)
		return
	}
	for _, id := range ids {
		if err := s.erase(ctx, id); err != nil {
			log.Printf("[botapp] apagar %s, sem dono: %v", id, err)
		}
	}
}

// OwnerRevoked: as sessões do dono acabaram. Se foi suspensão, os bots dele
// param agora, sem esperar o cache dos tokens.
func (s *Service) OwnerRevoked(ctx context.Context, ownerID string) {
	ids, err := s.Store.BlockedByOwner(ctx, ownerID)
	if err != nil {
		log.Printf("[botapp] bots de %s: %v", ownerID, err)
		return
	}
	for _, id := range ids {
		s.Tokens.Forget(id)
	}
}
