package dota

import (
	"context"
	"errors"
	"fmt"
	"log"

	"gin-quickstart/backend/internal/platform/opendota"
)

// store: o que o serviço usa do Repository.
type store interface {
	Get(ctx context.Context, userID string) (Account, bool, error)
	Linked(ctx context.Context, userIDs []string) ([]string, error)
	Save(ctx context.Context, a Account) error
	Delete(ctx context.Context, userID string) error
}

// API: o que o serviço usa do opendota.Client.
type API interface {
	Player(ctx context.Context, accountID int64) (opendota.Player, error)
	RecentMatches(ctx context.Context, accountID int64) ([]opendota.Match, error)
	Refresh(ctx context.Context, accountID int64) error
}

type Service struct {
	store store
	api   API
	// visible: a prévia do time (os palpites); nil = todo mundo.
	visible func(userID string) bool
}

// NewService: api nil (sem OPENDOTA_LIGADO=1) desliga a integração; a conta
// já informada ainda aparece e pode ser apagada.
func NewService(st store, api API) *Service { return &Service{store: st, api: api} }

// WithVisible liga a prévia do time (PREVIA_DO_TIME com palpites): fora
// dela, a integração está desligada (nil = todo mundo vê).
func (s *Service) WithVisible(visible func(userID string) bool) *Service {
	s.visible = visible
	return s
}

// Enabled: a OpenDota está ligada.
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
	v.Linked, v.AccountID, v.Name = true, a.AccountID, a.Name
	return v, nil
}

// Link confere a conta na OpenDota e grava o account_id e o nome.
func (s *Service) Link(ctx context.Context, userID string, in LinkInput) (View, error) {
	if !s.Enabled() || !s.visibleTo(userID) {
		return View{}, ErrDisabled
	}
	id, err := ParseID(in.ID)
	if err != nil {
		return View{}, err
	}
	p, err := s.api.Player(ctx, id)
	if err != nil {
		return View{}, apiErr(err)
	}
	if err := s.store.Save(ctx, Account{UserID: userID, AccountID: id, Name: p.Name}); err != nil {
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

// apiErr traduz os erros da OpenDota para o domínio. Chave recusada é a
// integração desligada; 5xx, rede ou tempo esgotado é a OpenDota fora do
// ar. Os erros do cliente nunca trazem a chave nem a URL.
func apiErr(err error) error {
	switch {
	case errors.Is(err, opendota.ErrNotFound):
		return ErrDotaNotFound
	case errors.Is(err, opendota.ErrRateLimited):
		return fmt.Errorf("%w: %v", ErrRateLimited, err)
	case errors.Is(err, opendota.ErrUnauthorized):
		log.Printf("[dota] a OpenDota recusou a chave (OPENDOTA_API_KEY inválida)")
		return fmt.Errorf("%w: %v", ErrDisabled, err)
	case errors.Is(err, opendota.ErrUnavailable), errors.Is(err, context.DeadlineExceeded):
		log.Printf("[dota] OpenDota fora do ar: %v", err)
		return fmt.Errorf("%w: %v", ErrUnavailable, err)
	}
	return err
}
