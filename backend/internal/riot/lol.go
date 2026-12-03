package riot

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"gin-quickstart/backend/internal/palpite"
)

// remakeLimit: partida encerrada antes disso por rendição antecipada é
// refeita (remake) e anula o palpite.
const remakeLimit = 300

// errNoAccount: quem transmite apagou a conta informada no meio do palpite.
var errNoAccount = errors.New("riot: sem conta informada")

// O Service implementa palpite.Resolver (LoL).
var _ palpite.Resolver = (*Service)(nil)

// Label: o Riot ID mostrado no painel e se a pessoa tem conta informada.
func (s *Service) Label(ctx context.Context, userID string) (string, bool, error) {
	a, ok, err := s.store.Get(ctx, userID)
	return a.RiotID, ok, err
}

// Linked: quem destas pessoas tem conta informada, só pelo banco (a lista
// dos palpites usa para oferecer o modo LoL). Integração desligada: ninguém.
func (s *Service) Linked(ctx context.Context, userIDs []string) ([]string, error) {
	if !s.Enabled() {
		return nil, nil
	}
	return s.store.Linked(ctx, userIDs)
}

// Find: a partida em andamento de quem transmite. Ref é o id da partida no
// match-v5 (<PLATAFORMA>_<gameId>); começo zero (carregando) vira agora
// menos o tempo de jogo.
func (s *Service) Find(ctx context.Context, userID string) (palpite.LiveMatch, bool, error) {
	a, err := s.account(ctx, userID)
	if err != nil {
		return palpite.LiveMatch{}, false, ignoreNoAccount(err)
	}
	g, found, err := s.api.ActiveGame(ctx, a.Platform, a.PUUID)
	if err != nil || !found {
		return palpite.LiveMatch{}, false, err
	}
	platform := g.PlatformID
	if platform == "" {
		platform = a.Platform
	}
	started := g.StartedAt
	if started.IsZero() {
		started = s.now().Add(-time.Duration(g.LengthSeconds) * time.Second)
	}
	ref := fmt.Sprintf("%s_%d", strings.ToUpper(platform), g.ID)
	return palpite.LiveMatch{Ref: ref, StartedAt: started, LengthSeconds: g.LengthSeconds}, true, nil
}

// Result: vitória ou derrota de quem transmite; partida ainda não
// publicada é pendente; remake, ou partida em que a conta não aparece
// (trocou de conta no meio), anula.
func (s *Service) Result(ctx context.Context, userID, ref string) (palpite.Outcome, error) {
	a, err := s.account(ctx, userID)
	if errors.Is(err, errNoAccount) {
		return palpite.OutcomeVoid, nil
	}
	if err != nil {
		return palpite.OutcomePending, err
	}
	m, found, err := s.api.Match(ctx, RegionOf(a.Platform), ref)
	if err != nil || !found {
		return palpite.OutcomePending, err
	}
	for _, p := range m.Participants {
		if p.PUUID != a.PUUID {
			continue
		}
		switch {
		case p.EarlySurrender && m.DurationSeconds < remakeLimit:
			return palpite.OutcomeVoid, nil
		case p.Win:
			return palpite.OutcomeWin, nil
		}
		return palpite.OutcomeLoss, nil
	}
	return palpite.OutcomeVoid, nil
}

// ignoreNoAccount: sem conta não há partida para achar (não é erro).
func ignoreNoAccount(err error) error {
	if errors.Is(err, errNoAccount) {
		return nil
	}
	return err
}

// account: a conta de quem transmite (com a integração ligada).
func (s *Service) account(ctx context.Context, userID string) (Account, error) {
	if !s.Enabled() {
		return Account{}, ErrDisabled
	}
	a, ok, err := s.store.Get(ctx, userID)
	if err != nil {
		return Account{}, err
	}
	if !ok {
		return Account{}, errNoAccount
	}
	return a, nil
}
