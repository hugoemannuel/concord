package comunicado

import (
	"context"
	"fmt"
	"strings"
)

// directory: a busca de contas do painel (mandar só a algumas pessoas).
type directory interface {
	SearchAccounts(ctx context.Context, q string, limit int) ([]Account, error)
}

// WithDirectory liga a busca de contas do painel.
func (s *Service) WithDirectory(d directory) *Service {
	s.directory = d
	return s
}

// Test: "mandar só para mim". Vai para a DM de quem pediu e libera, por
// TestValidFor, o envio do mesmo texto pela mesma pessoa.
func (s *Service) Test(ctx context.Context, authorID, text string) (Result, error) {
	in := Input{Text: text, To: []string{authorID}}
	return s.send(ctx, request{Input: in, entry: Entry{AuthorID: authorID, Test: true}})
}

// SendAs: o envio de verdade pedido pelo painel (todas as contas ou uma
// lista), com as travas do guard.
func (s *Service) SendAs(ctx context.Context, authorID string, in Input) (Result, error) {
	return s.send(ctx, request{Input: in, entry: Entry{AuthorID: authorID}})
}

// guard: as travas do painel. A rota interna (sem autor) e o teste passam.
// recipients: quantas contas o pedido alcança agora.
func (s *Service) guard(ctx context.Context, r request, text string, recipients int) error {
	if r.entry.AuthorID == "" || r.entry.Test {
		return nil
	}
	if r.All && r.Expected > 0 && r.Expected != recipients {
		return ErrCountChanged
	}
	now := s.now()
	tested, err := s.journal.TestedSince(ctx, r.entry.AuthorID, text, now.Add(-TestValidFor))
	if err != nil {
		return fmt.Errorf("conferir o teste: %w", err)
	}
	if !tested {
		return ErrNotTested
	}
	if !r.All || r.ConfirmRepeat {
		return nil
	}
	repeated, err := s.journal.SentToAllSince(ctx, text, now.Add(-RepeatWindow))
	if err != nil {
		return fmt.Errorf("conferir o repetido: %w", err)
	}
	if repeated {
		return ErrRepeated
	}
	return nil
}

// Progress: o envio em andamento, ou nil.
func (s *Service) Progress() *Progress { return s.progress.snapshot() }

// Overview: quantas contas "todas" alcança, o andamento e os últimos envios.
func (s *Service) Overview(ctx context.Context) (Overview, error) {
	active, err := s.accounts.ActiveAccountIDs(ctx)
	if err != nil {
		return Overview{}, fmt.Errorf("listar as contas: %w", err)
	}
	history, err := s.journal.Recent(ctx, HistoryLimit)
	if err != nil {
		return Overview{}, fmt.Errorf("ler o histórico: %w", err)
	}
	return Overview{Accounts: len(active), Sending: s.Progress(), History: history}, nil
}

// FindAccounts: contas que "todas" alcança, pelo nome de usuário ou de
// exibição. Termo vazio não consulta.
func (s *Service) FindAccounts(ctx context.Context, q string) ([]Account, error) {
	q = strings.TrimSpace(q)
	if q == "" {
		return []Account{}, nil
	}
	return s.directory.SearchAccounts(ctx, q, SearchLimit)
}

// noDirectory: sem busca ligada.
type noDirectory struct{}

func (noDirectory) SearchAccounts(context.Context, string, int) ([]Account, error) {
	return []Account{}, nil
}
