package cs2

import (
	"context"
	"errors"
	"fmt"
	"log"
	"time"

	"gin-quickstart/backend/internal/platform/faceit"
)

// store: o que o serviço usa do Repository.
type store interface {
	Get(ctx context.Context, userID string) (Account, bool, error)
	Linked(ctx context.Context, userIDs []string) ([]string, error)
	Save(ctx context.Context, a Account) error
	Delete(ctx context.Context, userID string) error
}

// API: o que o serviço usa do faceit.Client.
type API interface {
	PlayerByNickname(ctx context.Context, nickname string) (faceit.Player, error)
	History(ctx context.Context, playerID string, from time.Time) ([]faceit.Match, error)
}

type Service struct {
	store store
	api   API
	// visible: a prévia do time (os palpites); nil = todo mundo.
	visible func(userID string) bool
}

// NewService: api nil (sem FACEIT_API_KEY) desliga a integração; a conta
// já informada ainda aparece e pode ser apagada.
func NewService(st store, api API) *Service { return &Service{store: st, api: api} }

// WithVisible liga a prévia do time (PREVIA_DO_TIME com palpites): fora
// dela, a integração está desligada (nil = todo mundo vê).
func (s *Service) WithVisible(visible func(userID string) bool) *Service {
	s.visible = visible
	return s
}

// Enabled: há chave da FACEIT.
func (s *Service) Enabled() bool { return s.api != nil }

func (s *Service) visibleTo(userID string) bool { return s.visible == nil || s.visible(userID) }

// View: a conta informada. Fora da prévia do time, desligada e sem conta.
func (s *Service) View(ctx context.Context, userID string) (View, error) {
	if !s.visibleTo(userID) {
		return View{}, nil
	}
	v := View{Enabled: s.Enabled()}
	a, ok, err := s.store.Get(ctx, userID)
	if err != nil || !ok {
		return v, err
	}
	v.Linked, v.Nickname = true, a.Nickname
	return v, nil
}

// Link confere o nickname na FACEIT e grava o player_id e o nickname como
// a FACEIT devolveu.
func (s *Service) Link(ctx context.Context, userID string, in LinkInput) (View, error) {
	if !s.Enabled() || !s.visibleTo(userID) {
		return View{}, ErrDisabled
	}
	nickname, err := ParseNickname(in.Nickname)
	if err != nil {
		return View{}, err
	}
	p, err := s.api.PlayerByNickname(ctx, nickname)
	if err != nil {
		return View{}, apiErr(err)
	}
	if p.Nickname == "" {
		p.Nickname = nickname
	}
	if err := s.store.Save(ctx, Account{UserID: userID, Nickname: p.Nickname, PlayerID: p.ID}); err != nil {
		return View{}, err
	}
	return s.View(ctx, userID)
}

// Unlink apaga a conta informada (fora da prévia do time, desligada).
func (s *Service) Unlink(ctx context.Context, userID string) (View, error) {
	if !s.visibleTo(userID) {
		return View{}, ErrDisabled
	}
	if err := s.store.Delete(ctx, userID); err != nil {
		return View{}, err
	}
	return s.View(ctx, userID)
}

// apiErr traduz os erros da FACEIT para o domínio. Chave recusada é a
// integração desligada; 5xx, rede ou tempo esgotado é a FACEIT fora do ar.
func apiErr(err error) error {
	switch {
	case errors.Is(err, faceit.ErrNotFound):
		return ErrFaceitNotFound
	case errors.Is(err, faceit.ErrRateLimited):
		return fmt.Errorf("%w: %v", ErrRateLimited, err)
	case errors.Is(err, faceit.ErrUnauthorized):
		log.Printf("[cs2] a FACEIT recusou a chave (FACEIT_API_KEY inválida)")
		return fmt.Errorf("%w: %v", ErrDisabled, err)
	case errors.Is(err, faceit.ErrUnavailable), errors.Is(err, context.DeadlineExceeded):
		log.Printf("[cs2] FACEIT fora do ar: %v", err)
		return fmt.Errorf("%w: %v", ErrUnavailable, err)
	}
	return err
}
