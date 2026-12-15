package comunicado

import (
	"context"
	"fmt"
	"log"
	"time"
)

// journal: o histórico dos envios (comunicado_envios, ADR 0098).
type journal interface {
	Open(ctx context.Context, e Entry, at time.Time) (id string, err error)
	Close(ctx context.Context, id string, res Result, at time.Time) error
	Recent(ctx context.Context, limit int) ([]Envio, error)
	TestedSince(ctx context.Context, authorID, text string, since time.Time) (bool, error)
	SentToAllSince(ctx context.Context, text string, since time.Time) (bool, error)
}

// WithJournal liga o histórico. Ligado, nada sai sem a linha aberta antes.
func (s *Service) WithJournal(j journal) *Service {
	s.journal = j
	return s
}

// record abre a linha, manda (com o andamento visível) e fecha com o
// resultado. A falha ao fechar só vai para o log: as DMs já saíram.
func (s *Service) record(ctx context.Context, e Entry, ids []string) (Result, error) {
	started := s.now()
	id, err := s.journal.Open(ctx, e, started)
	if err != nil {
		return Result{}, fmt.Errorf("abrir o histórico: %w", err)
	}
	s.progress.start(Progress{ID: id, All: e.All, Test: e.Test, Recipients: e.Recipients, StartedAt: started})
	res := s.deliver(ctx, ids, e.Text)
	// O andamento some só depois do resultado gravado: quem olha a aba e
	// recarrega o histórico ao ver o fim já encontra a linha fechada.
	if err := s.journal.Close(ctx, id, res, s.now()); err != nil {
		log.Printf("[comunicado] fechar o histórico %s: %v", id, err)
	}
	s.progress.done()
	s.audited(ctx, e, id, res)
	log.Printf("[comunicado] enviado a %d conta(s), %d sem receber (autor %q, teste %v)", res.Sent, len(res.Failed), e.AuthorID, e.Test)
	return res, nil
}

// noJournal: sem histórico (testes antigos e quem não liga).
type noJournal struct{}

func (noJournal) Open(context.Context, Entry, time.Time) (string, error) { return "", nil }
func (noJournal) Close(context.Context, string, Result, time.Time) error { return nil }
func (noJournal) Recent(context.Context, int) ([]Envio, error)           { return []Envio{}, nil }
func (noJournal) TestedSince(context.Context, string, string, time.Time) (bool, error) {
	return false, nil
}
func (noJournal) SentToAllSince(context.Context, string, time.Time) (bool, error) { return false, nil }
