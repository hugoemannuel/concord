package dota

import (
	"context"
	"log"
	"strconv"
	"time"

	"gin-quickstart/backend/internal/palpite"
	"gin-quickstart/backend/internal/platform/opendota"
)

// Filas que decidem um palpite (lobby_type da OpenDota): normal e
// ranqueada. As outras (prática, torneio, bots, evento, 1x1...) anulam.
// Fonte: odota/dotaconstants, json/lobby_type.json.
var validLobbies = map[int]bool{0: true, 7: true}

// radiantSlots: player_slot abaixo disso é Radiant (128 em diante, Dire).
const radiantSlots = 128

// Account: a conta vinculada agora (o nome e o account_id). O palpite grava
// essa conta quando abre e segue com ela.
func (s *Service) Account(ctx context.Context, userID string) (palpite.GameAccount, bool, error) {
	a, ok, err := s.store.Get(ctx, userID)
	return palpite.GameAccount{Label: a.Name, PUUID: accountRef(a.AccountID, ok)}, ok, err
}

func accountRef(id int64, ok bool) string {
	if !ok {
		return ""
	}
	return strconv.FormatInt(id, 10)
}

// Linked: quem destas pessoas tem conta informada, só pelo banco (a lista
// dos palpites usa para oferecer o modo Dota). Desligado: ninguém.
func (s *Service) Linked(ctx context.Context, userIDs []string) ([]string, error) {
	if !s.Enabled() {
		return nil, nil
	}
	return s.store.Linked(ctx, userIDs)
}

// Finished: a primeira partida recente da conta que começou em from ou
// depois (a OpenDota lista as 20 últimas, só as públicas). Ref é o
// match_id.
func (s *Service) Finished(ctx context.Context, acc palpite.GameAccount, from time.Time) (palpite.FinishedMatch, bool, error) {
	if !s.Enabled() {
		return palpite.FinishedMatch{}, false, ErrDisabled
	}
	id, err := strconv.ParseInt(acc.PUUID, 10, 64)
	if err != nil {
		return palpite.FinishedMatch{}, false, nil
	}
	matches, err := s.api.RecentMatches(ctx, id)
	if err != nil {
		return palpite.FinishedMatch{}, false, limited(err)
	}
	m, ok := firstFrom(matches, from)
	if !ok {
		return palpite.FinishedMatch{}, false, nil
	}
	ended := m.StartedAt.Add(time.Duration(m.DurationSeconds) * time.Second)
	return palpite.FinishedMatch{Ref: strconv.FormatInt(m.ID, 10), StartedAt: m.StartedAt, EndedAt: ended, Outcome: outcomeOf(m)}, true, nil
}

// firstFrom: a partida que começou primeiro, em from ou depois.
func firstFrom(matches []opendota.Match, from time.Time) (opendota.Match, bool) {
	var first opendota.Match
	found := false
	for _, m := range matches {
		if !m.StartedAt.Before(from) && (!found || m.StartedAt.Before(first.StartedAt)) {
			first, found = m, true
		}
	}
	return first, found
}

// outcomeOf: fila fora da lista ou partida sem resultado anula; senão,
// vitória se o lado da conta (Radiant ou Dire) é o que venceu.
func outcomeOf(m opendota.Match) palpite.Outcome {
	if !validLobbies[m.LobbyType] || m.RadiantWin == nil {
		return palpite.OutcomeVoid
	}
	if (m.PlayerSlot < radiantSlots) == *m.RadiantWin {
		return palpite.OutcomeWin
	}
	return palpite.OutcomeLoss
}

// Watch: o palpite abriu; pede à OpenDota para atualizar o histórico da
// conta. Falha não impede nada (só o log).
func (s *Service) Watch(ctx context.Context, acc palpite.GameAccount) {
	id, err := strconv.ParseInt(acc.PUUID, 10, 64)
	if !s.Enabled() || err != nil {
		return
	}
	if err := s.api.Refresh(ctx, id); err != nil {
		log.Printf("[dota] atualizar o histórico na OpenDota: %v", err)
	}
}

// limited: o limite de taxa vira palpite.RateLimitedError com a espera,
// para o palpite não consultar de novo antes disso.
func limited(err error) error {
	if d := opendota.RetryAfter(err); d > 0 {
		return &palpite.RateLimitedError{RetryAfter: d, Err: err}
	}
	return err
}
