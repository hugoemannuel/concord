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
// tempo de jogo quando foi consultada.
type LiveMatch struct {
	Ref           string
	StartedAt     time.Time
	LengthSeconds int
}

// Resolver é quem sabe da partida de quem transmite (riot.Service no LoL).
// Erro (Riot fora do ar, limite de taxa) só adia: o palpite espera e tenta
// de novo.
type Resolver interface {
	// Label: a conta mostrada no painel ("Mugis#BR1") e se a pessoa tem conta vinculada.
	Label(ctx context.Context, userID string) (string, bool, error)
	Find(ctx context.Context, userID string) (LiveMatch, bool, error)
	Result(ctx context.Context, userID, ref string) (Outcome, error)
}

// prepareAuto: o modo lol precisa do Resolver e da conta vinculada de quem
// transmite. Com a partida já em andamento: mais de 5 min de jogo recusa;
// menos, os palpites fecham no 5º minuto ou no fim da janela. Sem partida
// (ou com a Riot fora do ar), o tick espera por ela.
func (s *Service) prepareAuto(ctx context.Context, p Palpite, now time.Time) (Palpite, error) {
	if s.resolver == nil {
		return p, ErrAutoUnavailable
	}
	label, linked, err := s.resolver.Label(ctx, p.SharerID)
	if err != nil || !linked {
		if err != nil {
			log.Printf("[palpite] conta da Riot de %s: %v", p.SharerID, err)
		}
		return p, ErrAutoUnavailable
	}
	p.RiotLabel = label
	m, found, err := s.resolver.Find(ctx, p.SharerID)
	if err != nil {
		log.Printf("[palpite] partida de %s: %v (o tick tenta de novo)", p.SharerID, err)
		return p, nil
	}
	if !found {
		return p, nil
	}
	return withMatch(p, m)
}

// followAuto acompanha a partida de um palpite lol (Task B6).
func (s *Service) followAuto(_ context.Context, _ Palpite, _ time.Time) error {
	return nil
}

// withMatch grava a partida achada no palpite (ainda aberto) e fecha os
// palpites no 5º minuto do jogo, se vier antes da janela.
func withMatch(p Palpite, m LiveMatch) (Palpite, error) {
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
