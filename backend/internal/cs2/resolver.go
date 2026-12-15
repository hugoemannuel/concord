package cs2

import (
	"context"
	"slices"
	"time"

	"gin-quickstart/backend/internal/palpite"
	"gin-quickstart/backend/internal/platform/faceit"
)

// Account: a conta vinculada agora (o nickname e o player_id da FACEIT). O
// palpite grava essa conta quando abre e segue com ela.
func (s *Service) Account(ctx context.Context, userID string) (palpite.GameAccount, bool, error) {
	a, ok, err := s.store.Get(ctx, userID)
	return palpite.GameAccount{Label: a.Nickname, PUUID: a.PlayerID}, ok, err
}

// Linked: quem destas pessoas tem conta informada, só pelo banco (a lista
// dos palpites usa para oferecer o modo CS2). Desligado: ninguém.
func (s *Service) Linked(ctx context.Context, userIDs []string) ([]string, error) {
	if !s.Enabled() {
		return nil, nil
	}
	return s.store.Linked(ctx, userIDs)
}

// Finished: a primeira partida de CS2 terminada na FACEIT que começou em
// from ou depois. Ref é o match_id.
func (s *Service) Finished(ctx context.Context, acc palpite.GameAccount, from time.Time) (palpite.FinishedMatch, bool, error) {
	if !s.Enabled() {
		return palpite.FinishedMatch{}, false, ErrDisabled
	}
	if acc.PUUID == "" {
		return palpite.FinishedMatch{}, false, nil
	}
	matches, err := s.api.History(ctx, acc.PUUID, from)
	if err != nil {
		return palpite.FinishedMatch{}, false, limited(err)
	}
	m, ok := firstFinished(matches, from)
	if !ok {
		return palpite.FinishedMatch{}, false, nil
	}
	return palpite.FinishedMatch{Ref: m.ID, StartedAt: m.StartedAt, EndedAt: m.FinishedAt, Outcome: outcomeOf(m, acc.PUUID)}, true, nil
}

// firstFinished: a terminada que começou primeiro, em from ou depois.
func firstFinished(matches []faceit.Match, from time.Time) (faceit.Match, bool) {
	var first faceit.Match
	found := false
	for _, m := range matches {
		if m.FinishedAt.IsZero() || m.StartedAt.Before(from) {
			continue
		}
		if !found || m.StartedAt.Before(first.StartedAt) {
			first, found = m, true
		}
	}
	return first, found
}

// outcomeOf: o vencedor (results.winner) é a chave de um dos times. Vitória
// se é o time da conta; derrota se é o outro; vencedor que não é time
// nenhum (cancelada, sem resultado) ou conta fora da partida anula.
func outcomeOf(m faceit.Match, playerID string) palpite.Outcome {
	side := ""
	for key, players := range m.Teams {
		if slices.Contains(players, playerID) {
			side = key
		}
	}
	_, winnerIsTeam := m.Teams[m.Winner]
	switch {
	case side == "" || m.Winner == "" || !winnerIsTeam:
		return palpite.OutcomeVoid
	case m.Winner == side:
		return palpite.OutcomeWin
	}
	return palpite.OutcomeLoss
}

// limited: o limite de taxa vira palpite.RateLimitedError com a espera.
func limited(err error) error {
	if d := faceit.RetryAfter(err); d > 0 {
		return &palpite.RateLimitedError{RetryAfter: d, Err: err}
	}
	return err
}
