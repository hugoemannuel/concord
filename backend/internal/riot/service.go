package riot

import (
	"context"
	"errors"
	"fmt"
	"log"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"gin-quickstart/backend/internal/platform/riotapi"
)

// store: o que o serviço usa do Repository.
type store interface {
	Get(ctx context.Context, userID string) (Account, bool, error)
	Linked(ctx context.Context, userIDs []string) ([]string, error)
	Save(ctx context.Context, a Account) error
	Delete(ctx context.Context, userID string) error
}

// API: o que o serviço usa do riotapi.Client.
type API interface {
	AccountByRiotID(ctx context.Context, region, gameName, tagLine string) (riotapi.Account, error)
	ActiveGame(ctx context.Context, platform, puuid string) (riotapi.Game, bool, error)
	Match(ctx context.Context, region, matchID string) (riotapi.Match, bool, error)
}

type Service struct {
	store store
	api   API
	now   func() time.Time
	// visible: a prévia do time (previa.go); nil = todo mundo.
	visible func(userID string) bool
}

// NewService: api nil (sem RIOT_API_KEY) desliga a integração; a conta
// já informada ainda aparece e pode ser apagada.
func NewService(st store, api API, now func() time.Time) *Service {
	if now == nil {
		now = time.Now
	}
	return &Service{store: st, api: api, now: now}
}

// Enabled: há chave da Riot.
func (s *Service) Enabled() bool { return s.api != nil }

// View: a conta informada. Fora da prévia do time, desligada e sem conta.
func (s *Service) View(ctx context.Context, userID string) (View, error) {
	v := View{Enabled: s.Enabled(), Platform: DefaultPlatform, Platforms: Platforms()}
	if !s.visibleTo(userID) {
		v.Enabled = false
		return v, nil
	}
	a, ok, err := s.store.Get(ctx, userID)
	if err != nil || !ok {
		return v, err
	}
	v.Linked, v.RiotID, v.Platform = true, a.RiotID, a.Platform
	return v, nil
}

// Link confere nome#tag na rota regional da plataforma e grava a conta com
// o Riot ID como a Riot devolveu.
func (s *Service) Link(ctx context.Context, userID string, in LinkInput) (View, error) {
	if !s.Enabled() || !s.visibleTo(userID) {
		return View{}, ErrDisabled
	}
	name, tag, err := ParseRiotID(in.RiotID)
	if err != nil {
		return View{}, err
	}
	platform := strings.ToLower(strings.TrimSpace(in.Platform))
	if platform == "" {
		platform = DefaultPlatform
	}
	region := RegionOf(platform)
	if region == "" {
		return View{}, ErrInvalidRiotID
	}
	acc, err := s.api.AccountByRiotID(ctx, region, name, tag)
	if err != nil {
		return View{}, apiErr(err)
	}
	a := Account{UserID: userID, RiotID: acc.GameName + "#" + acc.TagLine, PUUID: acc.PUUID, Platform: platform}
	if err := s.store.Save(ctx, a); err != nil {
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

// ParseRiotID separa "nome#tag": nome de 3 a 16 caracteres, tag de 3 a 5
// letras ou números, sem caractere de controle.
func ParseRiotID(raw string) (string, string, error) {
	name, tag, ok := strings.Cut(strings.TrimSpace(raw), "#")
	name, tag = strings.TrimSpace(name), strings.TrimSpace(tag)
	n, t := utf8.RuneCountInString(name), utf8.RuneCountInString(tag)
	if !ok || n < 3 || n > 16 || t < 3 || t > 5 || strings.ContainsRune(tag, '#') ||
		strings.IndexFunc(name, unicode.IsControl) >= 0 || strings.IndexFunc(tag, notAlnum) >= 0 {
		return "", "", ErrInvalidRiotID
	}
	return name, tag, nil
}

func notAlnum(r rune) bool { return !unicode.IsLetter(r) && !unicode.IsDigit(r) }

// apiErr traduz os erros do cliente da Riot para o domínio. Chave recusada
// (401/403, como a chave vencida) é a integração desligada; 5xx, rede ou
// tempo esgotado é a Riot fora do ar. Os erros do cliente nunca trazem a
// chave nem a URL.
func apiErr(err error) error {
	switch {
	case errors.Is(err, riotapi.ErrNotFound):
		return ErrRiotNotFound
	case errors.Is(err, riotapi.ErrRateLimited):
		return fmt.Errorf("%w: %v", ErrRateLimited, err)
	case errors.Is(err, riotapi.ErrUnauthorized):
		log.Printf("[riot] a Riot recusou a chave (RIOT_API_KEY vencida ou inválida): a integração fica desligada até trocar a chave")
		return fmt.Errorf("%w: %v", ErrDisabled, err)
	case errors.Is(err, riotapi.ErrUnavailable), errors.Is(err, context.DeadlineExceeded):
		log.Printf("[riot] Riot fora do ar: %v", err)
		return fmt.Errorf("%w: %v", ErrRiotUnavailable, err)
	}
	return err
}
