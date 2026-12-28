package friendship

import (
	"context"
	"errors"
	"log"
)

// A conversa com o admin: qualquer pessoa escreve para ele, e ele responde a quem
// escreveu (ADR 0144). Só a mensagem é livre; ligar segue a regra de sempre.

// AdminLookup sabe quem é o admin, a conta dona do servidor oficial (oficial.Repository).
type AdminLookup interface {
	IsOwner(ctx context.Context, userID string) (bool, error)
	// WroteToOwner: userID já mandou mensagem direta para ownerID.
	WroteToOwner(ctx context.Context, ownerID, userID string) (bool, error)
}

// SetAdmin liga a consulta de quem é o admin (no boot).
func (s *Service) SetAdmin(admin AdminLookup) { s.admin = admin }

// withAdmin: a mensagem é para o admin, ou é ele respondendo. Sem conseguir saber,
// vale a regra de sempre.
func (s *Service) withAdmin(ctx context.Context, fromID, toID string) bool {
	if s.admin == nil {
		return false
	}
	ok, err := s.reachesAdmin(ctx, fromID, toID)
	if err != nil {
		log.Printf("[friendship] conversa com o admin: %v", err)
	}
	return ok && err == nil
}

func (s *Service) reachesAdmin(ctx context.Context, fromID, toID string) (bool, error) {
	owner, err := s.admin.IsOwner(ctx, toID)
	if err != nil {
		return false, err
	}
	if owner {
		return s.isPerson(ctx, fromID)
	}
	if owner, err = s.admin.IsOwner(ctx, fromID); err != nil || !owner {
		return false, err
	}
	if person, err := s.isPerson(ctx, toID); err != nil || !person {
		return false, err
	}
	return s.admin.WroteToOwner(ctx, fromID, toID)
}

// isPerson: a conta não é de bot. Cada pessoa cria bots à vontade: abertos para eles, a
// conversa não teria bloqueio que resolvesse.
func (s *Service) isPerson(ctx context.Context, userID string) (bool, error) {
	u, err := s.userService.FindByID(ctx, userID)
	if err != nil {
		return false, err
	}
	return !u.IsBot, nil
}

// CallBlocked: a ligação na DM não pode tocar. É o bloqueio entre os dois e, para o
// admin, quem só fala com ele porque a conversa é aberta a todos.
func (s *Service) CallBlocked(ctx context.Context, fromID, toID string) (bool, error) {
	if blocked, err := s.IsBlockedEither(ctx, fromID, toID); err != nil || blocked || s.admin == nil {
		return blocked, err
	}
	if owner, err := s.admin.IsOwner(ctx, toID); err != nil || !owner {
		return false, err
	}
	err := s.CanInviteToCall(ctx, fromID, toID)
	if errors.Is(err, ErrCannotMessage) {
		return true, nil
	}
	return false, err
}
