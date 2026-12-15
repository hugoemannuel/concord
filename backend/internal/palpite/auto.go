package palpite

import (
	"context"
	"log"
	"time"
)

// Outcome: o resultado de uma partida para quem transmite.
type Outcome int

const (
	// OutcomePending: a partida ainda não terminou ou não foi publicada.
	OutcomePending Outcome = iota
	OutcomeWin
	OutcomeLoss
	// OutcomeVoid: partida refeita (remake) ou que não serve: cancela.
	OutcomeVoid
)

// LiveMatch: a partida em andamento de quem transmite. Ref identifica a
// partida para o Result; StartedAt é o início do jogo; LengthSeconds o
// tempo de jogo quando foi consultada. Queue e GameType são a fila e o
// tipo da partida (vão para o log); Unsupported diz que o resultado dela
// não sai para o Result (fila fora da lista ou partida personalizada):
// o modo automático não serve.
type LiveMatch struct {
	Ref           string
	StartedAt     time.Time
	LengthSeconds int
	Queue         int
	GameType      string
	Unsupported   bool
}

// GameAccount: a conta de quem transmite, fixada no palpite quando ele abre
// (Label é o que o painel mostra, "Mugis#BR1"). PUUID é o id da conta no
// serviço do modo (o PUUID na Riot, o account_id no Dota, o player_id na
// FACEIT) e Platform, a plataforma da Riot (vazia nos outros). Trocar ou
// apagar o vínculo depois não muda o palpite.
type GameAccount struct {
	Label    string
	PUUID    string
	Platform string
}

// Resolver é quem sabe da conta de quem transmite, um por modo automático.
// Além disso, cada um é um LiveResolver (partida ao vivo: riot.Service no
// LoL, riot.TFT no TFT) ou um HistoryResolver (histórico, auto_history.go:
// Dota 2 e CS2). Erro (serviço fora do ar, limite de taxa) só adia: o
// palpite espera e tenta de novo.
type Resolver interface {
	// Account: a conta vinculada agora e se a pessoa tem conta vinculada
	// (só o Open consulta; depois vale a conta gravada no palpite).
	Account(ctx context.Context, userID string) (GameAccount, bool, error)
	// Linked: quem destas pessoas tem conta vinculada (só o banco, sem o
	// serviço do jogo).
	Linked(ctx context.Context, userIDs []string) ([]string, error)
}

// LiveResolver acha a partida em andamento e depois lê o resultado dela.
type LiveResolver interface {
	Resolver
	Find(ctx context.Context, acc GameAccount) (LiveMatch, bool, error)
	Result(ctx context.Context, acc GameAccount, ref string) (Outcome, error)
}

// riotAccount: a conta fixada no palpite quando ele abriu.
func (p Palpite) riotAccount() GameAccount {
	return GameAccount{Label: p.RiotLabel, PUUID: p.RiotPUUID, Platform: p.RiotPlatform}
}

// prepareAuto: o modo automático precisa do Resolver dele e da conta
// vinculada de quem transmite, que fica gravada no palpite. Por histórico,
// só isso (prepareHistory); ao vivo, procura a partida (prepareLive).
func (s *Service) prepareAuto(ctx context.Context, p Palpite, now time.Time) (Palpite, error) {
	r := s.resolverFor(p.Mode)
	if r == nil {
		return p, ErrAutoUnavailable
	}
	acc, linked, err := r.Account(ctx, p.SharerID)
	if err != nil || !linked {
		if err != nil {
			log.Printf("[palpite] conta de jogo de %s: %v", p.SharerID, err)
		}
		return p, ErrAutoUnavailable
	}
	p.RiotLabel, p.RiotPUUID, p.RiotPlatform = acc.Label, acc.PUUID, acc.Platform
	if p.Mode.History() {
		return s.prepareHistory(r, p, acc)
	}
	live, ok := r.(LiveResolver)
	if !ok {
		return p, ErrAutoUnavailable
	}
	return prepareLive(ctx, live, p, acc)
}

// prepareLive: com a partida já em andamento, mais de 5 min de jogo
// recusa; menos, os palpites fecham no 5º minuto ou no fim da janela. Sem
// partida (ou com a Riot fora do ar), o tick espera por ela.
func prepareLive(ctx context.Context, r LiveResolver, p Palpite, acc GameAccount) (Palpite, error) {
	m, found, err := r.Find(ctx, acc)
	if err != nil {
		log.Printf("[palpite] partida de %s: %v (o tick tenta de novo)", p.SharerID, err)
		return p, nil
	}
	if !found {
		return p, nil
	}
	return withMatch(p, m)
}

// autoTimeout: prazo de cada consulta ao Resolver no tick (a Riot lenta
// não segura os outros palpites).
const autoTimeout = 5 * time.Second

// followAuto acompanha um palpite automático (pelo Resolver do modo). Por
// histórico, followHistory. Ao vivo: sem partida por 15 min ou sem
// resultado 3 h depois do início, cancela; senão, no máximo a cada 30 s,
// procura a partida ou confere o resultado. Erro do Resolver (Riot fora do
// ar, 429) só adia para a próxima conferência; limite de taxa com
// Retry-After segura as consultas desse palpite até lá (waitIfLimited).
func (s *Service) followAuto(ctx context.Context, p Palpite, now time.Time) error {
	if p.Mode.History() {
		return s.followHistory(ctx, p, now)
	}
	if autoExpired(p, now) || p.SharerID == "" {
		return ignoreClosed(s.cancel(ctx, p))
	}
	r, _ := s.resolverFor(p.Mode).(LiveResolver)
	if r == nil || !riotDue(p, now, AutoEvery) {
		return nil
	}
	if err := s.store.TouchRiot(ctx, p.ID, now); err != nil {
		return err
	}
	rctx, cancel := context.WithTimeout(ctx, autoTimeout)
	defer cancel()
	if p.RiotMatch == "" {
		return s.waitIfLimited(ctx, p, now, s.findMatch(ctx, rctx, r, p, now))
	}
	return s.waitIfLimited(ctx, p, now, s.checkResult(ctx, rctx, r, p))
}

// autoExpired: esperou a partida 15 min (sem contar a espera pelo limite de
// taxa da Riot), ou ela começou há 3 h.
func autoExpired(p Palpite, now time.Time) bool {
	if p.RiotMatch == "" || p.RiotStarted == nil {
		return !now.Before(p.CreatedAt.Add(MatchWait + p.RiotWaited))
	}
	return !now.Before(p.RiotStarted.Add(AutoGiveUp))
}

// findMatch: achou a partida, grava e fecha os palpites no 5º minuto. Se
// os palpites ficaram abertos depois do 5º minuto do jogo (a partida
// apareceu tarde), cancela: alguém pode ter palpitado sabendo do jogo.
// Partida sem resultado automático (unsupported) também cancela.
func (s *Service) findMatch(ctx, rctx context.Context, r LiveResolver, p Palpite, now time.Time) error {
	m, found, err := r.Find(rctx, p.riotAccount())
	if err != nil || !found {
		return err
	}
	if unsupported(m) || betsClosedAt(p, now).After(m.StartedAt.Add(MaxGameAge)) {
		return ignoreClosed(s.cancel(ctx, p))
	}
	closes := m.StartedAt.Add(MaxGameAge)
	if err := s.store.SetMatch(ctx, p.ID, m.Ref, m.StartedAt, closes); err != nil {
		return err
	}
	s.publishUpdate(ctx, p.ID)
	return nil
}

// betsClosedAt: até quando deu para palpitar: agora, se ainda está
// aberto; senão a janela ou a trava, o que veio antes.
func betsClosedAt(p Palpite, now time.Time) time.Time {
	end := now
	if p.ClosesAt.Before(end) {
		end = p.ClosesAt
	}
	if p.LockedAt != nil && p.LockedAt.Before(end) {
		end = *p.LockedAt
	}
	return end
}

// checkResult: o resultado da partida achada (settleOutcome); pendente
// espera.
func (s *Service) checkResult(ctx, rctx context.Context, r LiveResolver, p Palpite) error {
	out, err := r.Result(rctx, p.riotAccount(), p.RiotMatch)
	if err != nil || out == OutcomePending {
		return err
	}
	return s.settleOutcome(ctx, p, out)
}

// settleOutcome: vitória → opção a; derrota → b; anulada → cancela. Aberto
// trava antes.
func (s *Service) settleOutcome(ctx context.Context, p Palpite, out Outcome) error {
	if out == OutcomeVoid {
		return ignoreClosed(s.cancel(ctx, p))
	}
	if p.Status == StatusOpen {
		if _, err := s.lock(ctx, p.ID, s.now()); err != nil {
			return err
		}
	}
	winner := OptionA
	if out == OutcomeLoss {
		winner = OptionB
	}
	return ignoreClosed(s.settle(ctx, p, StatusLocked, StatusResolved, winner))
}

// withMatch grava a partida achada no palpite (ainda aberto) e fecha os
// palpites no 5º minuto do jogo, se vier antes da janela. Partida sem
// resultado automático recusa.
func withMatch(p Palpite, m LiveMatch) (Palpite, error) {
	if unsupported(m) {
		return p, ErrAutoUnavailable
	}
	if time.Duration(m.LengthSeconds)*time.Second > MaxGameAge {
		return p, ErrGameTooOld
	}
	started := m.StartedAt
	p.RiotMatch, p.RiotStarted = m.Ref, &started
	if closes := started.Add(MaxGameAge); closes.Before(p.ClosesAt) {
		p.ClosesAt = closes
	}
	return p, nil
}

// unsupported: a partida não terá resultado para o Result (fila fora da
// lista ou personalizada); deixa uma linha no log com a fila e o tipo.
func unsupported(m LiveMatch) bool {
	if m.Unsupported {
		log.Printf("[palpite] partida %s na fila %d (%s) sem resultado automático", m.Ref, m.Queue, m.GameType)
	}
	return m.Unsupported
}
