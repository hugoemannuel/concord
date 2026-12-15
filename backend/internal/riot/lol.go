package riot

import (
	"context"
	"fmt"
	"strings"
	"time"

	"gin-quickstart/backend/internal/palpite"
	"gin-quickstart/backend/internal/platform/riotapi"
)

// remakeLimit: partida encerrada antes disso por rendição antecipada é
// refeita (remake) e anula o palpite.
const remakeLimit = 300

// O Service implementa palpite.Resolver (LoL).
var _ palpite.LiveResolver = (*Service)(nil)

// Account: a conta vinculada agora (Riot ID, PUUID e plataforma) e se a
// pessoa tem conta informada. O palpite grava essa conta quando abre e
// segue com ela: trocar ou apagar o vínculo depois não o afeta.
func (s *Service) Account(ctx context.Context, userID string) (palpite.GameAccount, bool, error) {
	a, ok, err := s.store.Get(ctx, userID)
	return palpite.GameAccount{Label: a.RiotID, PUUID: a.PUUID, Platform: a.Platform}, ok, err
}

// Linked: quem destas pessoas tem conta informada, só pelo banco (a lista
// dos palpites usa para oferecer o modo LoL). Integração desligada: ninguém.
func (s *Service) Linked(ctx context.Context, userIDs []string) ([]string, error) {
	if !s.Enabled() {
		return nil, nil
	}
	return s.store.Linked(ctx, userIDs)
}

// Find: a partida em andamento da conta fixada no palpite (liveMatch). Ref
// é o id da partida no match-v5. Partida cujo resultado não sai no
// match-v5 (queues.go) volta marcada como Unsupported.
func (s *Service) Find(ctx context.Context, acc palpite.GameAccount) (palpite.LiveMatch, bool, error) {
	if !s.Enabled() {
		return palpite.LiveMatch{}, false, ErrDisabled
	}
	if acc.PUUID == "" {
		return palpite.LiveMatch{}, false, nil
	}
	g, found, err := s.api.ActiveGame(ctx, acc.Platform, acc.PUUID)
	if err != nil || !found {
		return palpite.LiveMatch{}, false, limited(err)
	}
	m := liveMatch(g, acc.Platform, s.now())
	m.Unsupported = !settlesInMatchV5(g.QueueID, g.GameType)
	return m, true, nil
}

// liveMatch: a partida do spectator (LoL ou TFT) para o palpite. Ref é
// <PLATAFORMA>_<gameId> (a plataforma da conta se a Riot não mandar);
// começo zero (carregando) vira now menos o tempo de jogo.
func liveMatch(g riotapi.Game, accPlatform string, now time.Time) palpite.LiveMatch {
	platform := g.PlatformID
	if platform == "" {
		platform = accPlatform
	}
	started := g.StartedAt
	if started.IsZero() {
		started = now.Add(-time.Duration(g.LengthSeconds) * time.Second)
	}
	return palpite.LiveMatch{
		Ref: fmt.Sprintf("%s_%d", strings.ToUpper(platform), g.ID), StartedAt: started,
		LengthSeconds: g.LengthSeconds, Queue: g.QueueID, GameType: g.GameType,
	}
}

// Result: vitória ou derrota da conta fixada no palpite; partida ainda não
// publicada é pendente; remake, ou partida em que a conta não aparece,
// anula.
func (s *Service) Result(ctx context.Context, acc palpite.GameAccount, ref string) (palpite.Outcome, error) {
	if !s.Enabled() {
		return palpite.OutcomePending, ErrDisabled
	}
	if acc.PUUID == "" {
		return palpite.OutcomeVoid, nil
	}
	m, found, err := s.api.Match(ctx, RegionOf(acc.Platform), ref)
	if err != nil || !found {
		return palpite.OutcomePending, limited(err)
	}
	for _, p := range m.Participants {
		if p.PUUID == acc.PUUID {
			return outcomeOf(p, m.DurationSeconds), nil
		}
	}
	return palpite.OutcomeVoid, nil
}

// outcomeOf: remake anula; senão vitória ou derrota.
func outcomeOf(p riotapi.Participant, duration int) palpite.Outcome {
	switch {
	case p.EarlySurrender && duration < remakeLimit:
		return palpite.OutcomeVoid
	case p.Win:
		return palpite.OutcomeWin
	}
	return palpite.OutcomeLoss
}

// limited: o limite de taxa (da Riot ou do limitador local) vira
// palpite.RateLimitedError com o Retry-After, para o palpite não consultar
// de novo antes disso. Outro erro volta como está.
func limited(err error) error {
	if d := riotapi.RetryAfter(err); d > 0 {
		return &palpite.RateLimitedError{RetryAfter: d, Err: err}
	}
	return err
}
