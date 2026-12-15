package palpite

import (
	"context"
	"log"
	"time"
)

// Modo automático por histórico (Dota 2 e CS2, ADR 0104): esses jogos não
// têm API de partida ao vivo para um jogador qualquer. O servidor só fica
// sabendo da partida depois que ela termina, pelo histórico do jogador num
// serviço de terceiros, e confere então se o palpite foi justo: a partida
// começou até 15 min depois de abrir, os palpites fecharam até o 5º minuto
// dela e antes de ela terminar. Nada roda na máquina de quem joga.

// FinishedMatch: uma partida terminada da conta. Ref identifica a partida no
// serviço; StartedAt é o início do jogo e EndedAt o fim (zero se o serviço
// não diz); Outcome, o resultado para a conta (OutcomeVoid: fila que não
// vale, conta fora da partida).
type FinishedMatch struct {
	Ref       string
	StartedAt time.Time
	EndedAt   time.Time
	Outcome   Outcome
}

// HistoryResolver lê o histórico da conta: Finished devolve a PRIMEIRA
// partida terminada que começou em from ou depois (false se ainda não há).
type HistoryResolver interface {
	Resolver
	Finished(ctx context.Context, acc GameAccount, from time.Time) (FinishedMatch, bool, error)
}

// HistoryWatcher (opcional): o resolvedor fica sabendo que um palpite abriu
// para a conta (a OpenDota atualiza o histórico dela). Falha não impede
// nada: fica no log de quem implementa.
type HistoryWatcher interface {
	Watch(ctx context.Context, acc GameAccount)
}

// watchTimeout: prazo do aviso ao resolvedor quando o palpite abre.
const watchTimeout = 10 * time.Second

// prepareHistory: o modo por histórico não procura partida ao abrir (os
// palpites fecham como no manual); só confere o resolvedor e o avisa, sem
// segurar a resposta.
func (s *Service) prepareHistory(r Resolver, p Palpite, acc GameAccount) (Palpite, error) {
	if _, ok := r.(HistoryResolver); !ok {
		return p, ErrAutoUnavailable
	}
	if w, ok := r.(HistoryWatcher); ok {
		go func() {
			ctx, cancel := context.WithTimeout(context.Background(), watchTimeout)
			defer cancel()
			w.Watch(ctx, acc)
		}()
	}
	return p, nil
}

// followHistory acompanha um palpite por histórico: sem partida até 15 min
// + 3 h depois de abrir, cancela; senão, a partir de 10 min depois de abrir
// e no máximo a cada 60 s, procura a primeira partida terminada que começou
// até 5 min antes de abrir (checkFinished). Erro do serviço só adia; limite
// de taxa com Retry-After segura as consultas até lá.
func (s *Service) followHistory(ctx context.Context, p Palpite, now time.Time) error {
	if historyExpired(p, now) || p.SharerID == "" {
		return ignoreClosed(s.cancel(ctx, p))
	}
	h, _ := s.resolverFor(p.Mode).(HistoryResolver)
	if h == nil || !historyDue(p, now) {
		return nil
	}
	if err := s.store.TouchRiot(ctx, p.ID, now); err != nil {
		return err
	}
	rctx, cancel := context.WithTimeout(ctx, autoTimeout)
	defer cancel()
	return s.waitIfLimited(ctx, p, now, s.checkFinished(ctx, rctx, h, p, now))
}

// historyExpired: nenhuma partida até MatchWait + AutoGiveUp depois de abrir.
func historyExpired(p Palpite, now time.Time) bool {
	return !now.Before(p.CreatedAt.Add(MatchWait + AutoGiveUp))
}

// historyDue: 10 min depois de abrir, a cada 60 s e fora da espera pelo
// limite de taxa.
func historyDue(p Palpite, now time.Time) bool {
	return !now.Before(p.CreatedAt.Add(HistoryFirstCheck)) && riotDue(p, now, HistoryEvery)
}

// checkFinished: achou a partida, grava no palpite e resolve; partida
// injusta (unfairMatch) ou anulada cancela.
func (s *Service) checkFinished(ctx, rctx context.Context, h HistoryResolver, p Palpite, now time.Time) error {
	m, found, err := h.Finished(rctx, p.riotAccount(), p.CreatedAt.Add(-MaxGameAge))
	if err != nil || !found || m.Outcome == OutcomePending {
		return err
	}
	if err := s.store.SetMatch(ctx, p.ID, m.Ref, m.StartedAt, p.ClosesAt); err != nil {
		return err
	}
	if why := unfairMatch(p, m, now); why != "" {
		log.Printf("[palpite] %s: partida %s %s; cancela", p.ID, m.Ref, why)
		return ignoreClosed(s.cancel(ctx, p))
	}
	return s.settleOutcome(ctx, p, m.Outcome)
}

// unfairMatch: por que a partida não decide o palpite ("" se decide). Ela
// começou mais de 15 min depois de abrir (a espera do LoL), os palpites
// ficaram abertos depois do 5º minuto dela (alguém pode ter palpitado vendo
// o jogo; a mesma conta do findMatch), ou ela terminou com os palpites
// ainda abertos (partida curta ou W.O.: quem palpitou depois do fim já
// sabia o resultado, mesmo dentro dos 5 min).
func unfairMatch(p Palpite, m FinishedMatch, now time.Time) string {
	closed := betsClosedAt(p, now)
	switch {
	case m.StartedAt.After(p.CreatedAt.Add(MatchWait)):
		return "começou mais de 15 min depois de abrir"
	case closed.After(m.StartedAt.Add(MaxGameAge)):
		return "teve palpites abertos depois do 5º minuto"
	case !m.EndedAt.IsZero() && m.EndedAt.Before(closed):
		return "terminou com os palpites ainda abertos"
	}
	return ""
}
