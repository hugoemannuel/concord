package badge

import (
	"context"
	"fmt"
	"log"
	"sync"
	"time"

	"gin-quickstart/backend/internal/call"

	"github.com/jackc/pgx/v5"
)

// Conta real (anti-farm do Festeiro, do Amigos, do Dono, da Primeira mensagem
// e do "outra conta real ouvindo" do tempo de call, do Barulhento e do DJ):
// não é bot e confirmou o e-mail, sem prazo de idade da conta. Vale só para o
// que uma conta rende às OUTRAS: quem não confirmou ganha os próprios badges
// como todo mundo (decisão do dono, 2026-12-27).

// contaRealSQL é a condição "u é conta real" (alias da tabela de users).
func contaRealSQL(alias string) string {
	return fmt.Sprintf("(NOT %[1]s.is_bot AND %[1]s.email_verified_at IS NOT NULL)", alias)
}

// pessoaSQL é a condição "u é uma pessoa com conta" (nem bot, nem visitante),
// com ou sem o e-mail confirmado: o que vale para o que a conta rende a si
// mesma e ao servidor. A função SQL server_level_real (migration 000311) tem a
// mesma regra; contareal_test.go trava as duas.
func pessoaSQL(alias string) string {
	return fmt.Sprintf("(NOT %[1]s.is_bot AND NOT %[1]s.is_guest)", alias)
}

// RealAccountSource diz quais destes usuários são contas reais (Repository).
type RealAccountSource interface {
	RealAccounts(ctx context.Context, userIDs []string) (map[string]bool, error)
}

const (
	// Quem confirma o e-mail vira conta real em até 10 min.
	realAccountTTL     = 10 * time.Minute
	realAccountTimeout = 2 * time.Second
	realAccountErrLog  = 10 * time.Minute
)

// RealAccountCache guarda se cada usuário é conta real e quando foi conferido.
// O tick da call e cada mensagem do chat (level.ChatXP, uma goroutine por
// mensagem) usam ao mesmo tempo: em 30/12/2026, sem o mutex, duas mensagens
// juntas derrubaram o processo ("concurrent map writes"). Também serve ao nível
// do servidor (NewPeopleCache).
type RealAccountCache struct {
	src RealAccountSource

	// mu protege checked e errAt; a consulta ao banco roda fora dele.
	mu      sync.Mutex
	checked map[string]realEntry
	errAt   time.Time
}

type realEntry struct {
	real bool
	at   time.Time
}

// WithRealAccounts liga o filtro de contas reais do Festeiro. Sem ele, todo
// mundo conta.
func (s *Service) WithRealAccounts(src RealAccountSource) *Service {
	s.real = NewRealAccountCache(src)
	return s
}

// NewRealAccountCache monta o cache sobre a fonte (o Repository).
func NewRealAccountCache(src RealAccountSource) *RealAccountCache {
	return &RealAccountCache{src: src, checked: make(map[string]realEntry)}
}

// peopleSource responde com quem é pessoa, em vez de conta real.
type peopleSource struct{ repository *Repository }

func (p peopleSource) RealAccounts(ctx context.Context, userIDs []string) (map[string]bool, error) {
	return p.repository.People(ctx, userIDs)
}

// NewPeopleCache é o mesmo cache para quem conta qualquer pessoa com conta,
// mesmo sem o e-mail confirmado (nível do servidor).
func NewPeopleCache(repository *Repository) *RealAccountCache {
	return NewRealAccountCache(peopleSource{repository})
}

// realAccountsIn: as contas reais entre quem está ouvindo nas calls com mais
// de uma pessoa (Festeiro e o "outra conta real ouvindo" do tempo de call).
// nil = filtro desligado.
func (s *Service) realAccountsIn(ctx context.Context, snaps []call.CallSnapshot, now time.Time) map[string]bool {
	if s.real == nil {
		return nil
	}
	var ids []string
	for _, snap := range snaps {
		if len(snap.Participants) >= 2 {
			ids = append(ids, snap.Listeners...)
		}
	}
	return s.real.Lookup(ctx, ids, now)
}

// Lookup consulta o banco só para quem não foi conferido nos últimos 10 min.
// Banco fora do ar: vale a última conferência, e quem nunca foi conferido não
// conta desta vez. Quem não é perguntado há 10 min sai do cache.
func (r *RealAccountCache) Lookup(ctx context.Context, ids []string, now time.Time) map[string]bool {
	if stale := r.stale(ids, now); len(stale) > 0 {
		r.refresh(ctx, stale, now)
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	out := make(map[string]bool, len(ids))
	for _, id := range ids {
		out[id] = r.checked[id].real
	}
	for id, e := range r.checked {
		if _, asked := out[id]; !asked && now.Sub(e.at) >= realAccountTTL {
			delete(r.checked, id)
		}
	}
	return out
}

// stale: quem nunca foi conferido ou foi há 10 min ou mais.
func (r *RealAccountCache) stale(ids []string, now time.Time) []string {
	r.mu.Lock()
	defer r.mu.Unlock()
	var out []string
	for _, id := range ids {
		if e, ok := r.checked[id]; !ok || now.Sub(e.at) >= realAccountTTL {
			out = append(out, id)
		}
	}
	return out
}

func (r *RealAccountCache) refresh(ctx context.Context, ids []string, now time.Time) {
	cctx, cancel := context.WithTimeout(ctx, realAccountTimeout)
	defer cancel()
	real, err := r.src.RealAccounts(cctx, ids)
	r.mu.Lock()
	defer r.mu.Unlock()
	if err != nil {
		if now.Sub(r.errAt) >= realAccountErrLog {
			r.errAt = now
			log.Printf("[contas reais] %v", err)
		}
		return
	}
	for _, id := range ids {
		r.checked[id] = realEntry{real: real[id], at: now}
	}
}

// RealAccounts: quais destes usuários são contas reais.
func (r *Repository) RealAccounts(ctx context.Context, userIDs []string) (map[string]bool, error) {
	return r.usersWhere(ctx, contaRealSQL("u"), userIDs)
}

// People: quais destes usuários são pessoas com conta (nem bot, nem
// visitante), com ou sem o e-mail confirmado.
func (r *Repository) People(ctx context.Context, userIDs []string) (map[string]bool, error) {
	return r.usersWhere(ctx, pessoaSQL("u"), userIDs)
}

// usersWhere: quais destes usuários passam na condição (com o alias u).
func (r *Repository) usersWhere(ctx context.Context, condition string, userIDs []string) (map[string]bool, error) {
	// Erro do Query volta pelo CollectRows (idioma do pgx).
	rows, _ := r.db.Query(ctx, `SELECT u.id::text FROM users u WHERE u.id = ANY($1::uuid[]) AND `+condition, userIDs)
	ids, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return nil, fmt.Errorf("contas que valem: %w", err)
	}
	return idSet(ids), nil
}

func idSet(ids []string) map[string]bool {
	out := make(map[string]bool, len(ids))
	for _, id := range ids {
		out[id] = true
	}
	return out
}
