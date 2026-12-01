package badge

import (
	"context"
	"fmt"
)

// GrantBatismo dá o badge Padrinho do Nome a quem sugeriu o nome vencedor da
// votação do novo nome (internal/namevote chama ao fechar) e reavalia na
// hora, com o aviso de badge novo. Rodar de novo não duplica; quem não existe
// mais dá ErrUserNotFound.
func (s *Service) GrantBatismo(ctx context.Context, userID string) error {
	if err := s.store.GrantBatismo(ctx, userID); err != nil {
		return fmt.Errorf("badge do nome para %s: %w", userID, err)
	}
	s.Refresh(ctx, userID)
	return nil
}
