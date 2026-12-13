package messagepurge

import (
	"context"
	"errors"
	"sync"
	"time"

	"gin-quickstart/backend/internal/audit"
)

// ErrEmptyScope: o alcance não tem nenhuma mensagem da pessoa.
var ErrEmptyScope = errors.New("nenhuma mensagem nesse alcance")

// markBatchSize: mensagens marcadas por instrução.
const markBatchSize = 5000

type repository interface {
	Targets(ctx context.Context, userID string, now time.Time) (Targets, error)
	Count(ctx context.Context, userID string, s Scope, now time.Time) (int, error)
	Mark(ctx context.Context, userID string, s Scope, now time.Time, batch int) (MarkResult, error)
	Remaining(ctx context.Context, userID string) (int, error)
}

// AuditRecorder grava no registro de auditoria do servidor (audit.Recorder).
type AuditRecorder interface {
	Record(ctx context.Context, e audit.Event)
}

type Service struct {
	repo  repository
	audit AuditRecorder
	now   func() time.Time

	mu     sync.Mutex
	totals map[string]int // total do pedido em andamento, por pessoa
}

func NewService(repo repository, rec AuditRecorder, now func() time.Time) *Service {
	return &Service{repo: repo, audit: rec, now: now, totals: map[string]int{}}
}

func (s *Service) Targets(ctx context.Context, userID string) (Targets, error) {
	return s.repo.Targets(ctx, userID, s.now())
}

func (s *Service) Count(ctx context.Context, userID string, sc Scope) (int, error) {
	if err := sc.Validate(); err != nil {
		return 0, err
	}
	return s.repo.Count(ctx, userID, sc, s.now())
}

// Start marca o alcance para o apagador e grava uma linha de auditoria por
// servidor afetado (só a quantidade, nunca o conteúdo).
func (s *Service) Start(ctx context.Context, userID string, sc Scope) (int, error) {
	if err := sc.Validate(); err != nil {
		return 0, err
	}
	res, err := s.repo.Mark(ctx, userID, sc, s.now(), markBatchSize)
	if err != nil {
		return 0, err
	}
	if res.Total == 0 {
		return 0, ErrEmptyScope
	}
	for serverID, n := range res.PerServer {
		s.audit.Record(ctx, audit.Event{
			ServerID: serverID, ActorID: userID, Action: audit.MessagePurge,
			TargetType: audit.TargetMember, TargetID: userID,
			Changes: []audit.Change{{Field: "count", After: n}},
		})
	}
	s.mu.Lock()
	s.totals[userID] = res.Total
	s.mu.Unlock()
	return res.Total, nil
}

// Progress: quantas faltam e, se o pedido é desta execução do backend, o total.
func (s *Service) Progress(ctx context.Context, userID string) (Progress, error) {
	n, err := s.repo.Remaining(ctx, userID)
	if err != nil {
		return Progress{}, err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if n == 0 {
		delete(s.totals, userID)
		return Progress{}, nil
	}
	p := Progress{Remaining: n}
	if total, ok := s.totals[userID]; ok {
		p.Total = &total
	}
	return p, nil
}
