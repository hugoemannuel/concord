package comunicado

import (
	"context"
	"fmt"
	"log"
	"strings"
	"sync"
	"unicode/utf8"

	"github.com/google/uuid"
)

type accounts interface {
	ActiveAccountIDs(ctx context.Context) ([]string, error)
}

// notifier: o Salinha Bot escrevendo na DM de alguém (tempo real e push
// saem pelo caminho normal das mensagens).
type notifier interface {
	Notify(ctx context.Context, userID, text string) error
}

type Service struct {
	accounts accounts
	bot      notifier
	maxLen   int
	// sending: um envio por vez (o segundo pedido recebe ErrBusy).
	sending sync.Mutex
	// stop fecha quando o backend começa a desligar. Nil: nunca para.
	stop <-chan struct{}
}

// NewService: maxLen é o tamanho máximo de uma mensagem do chat, em letras.
func NewService(accounts accounts, bot notifier, maxLen int) *Service {
	return &Service{accounts: accounts, bot: bot, maxLen: maxLen}
}

// StopOn: quando done fechar (o backend desligando, num deploy), o envio em
// andamento para antes da próxima conta e devolve em Failed quem faltou.
func (s *Service) StopOn(done <-chan struct{}) *Service {
	s.stop = done
	return s
}

// Send manda o texto na DM de cada destinatário. A falha de um não para os
// outros: o id volta em Failed, para repetir só com quem faltou.
func (s *Service) Send(ctx context.Context, in Input) (Result, error) {
	text, err := s.text(in.Text)
	if err != nil {
		return Result{}, err
	}
	// O envio segue mesmo se quem chamou desistir (abaixo); sem esta trava,
	// "mandar de novo" no meio duplicaria a mensagem para todo mundo.
	if !s.sending.TryLock() {
		return Result{}, ErrBusy
	}
	defer s.sending.Unlock()
	ids, err := s.audience(ctx, in)
	if err != nil {
		return Result{}, err
	}
	// Não depende do pedido: se a conexão de quem chamou cair no meio, o
	// resto recebe do mesmo jeito (e o resumo fica no log).
	res := s.deliver(context.WithoutCancel(ctx), ids, text)
	log.Printf("[comunicado] enviado a %d conta(s), %d sem receber", res.Sent, len(res.Failed))
	return res, nil
}

func (s *Service) deliver(ctx context.Context, ids []string, text string) Result {
	res := Result{Failed: []string{}}
	for i, id := range ids {
		if s.stopping() {
			rest := ids[i:]
			log.Printf("[comunicado] o backend está desligando: %d conta(s) ficaram sem receber: %s", len(rest), strings.Join(rest, ","))
			res.Failed = append(res.Failed, rest...)
			break
		}
		if err := s.bot.Notify(ctx, id, text); err != nil {
			log.Printf("[comunicado] %s não recebeu: %v", id, err)
			res.Failed = append(res.Failed, id)
			continue
		}
		res.Sent++
	}
	return res
}

func (s *Service) stopping() bool {
	select {
	case <-s.stop:
		return true
	default:
		return false
	}
}

func (s *Service) text(raw string) (string, error) {
	text := strings.TrimSpace(raw)
	if text == "" {
		return "", ErrEmptyText
	}
	if utf8.RuneCountInString(text) > s.maxLen {
		return "", ErrTextTooLong
	}
	// O Postgres recusa o byte nulo: falharia conta por conta.
	if strings.ContainsRune(text, 0) {
		return "", ErrInvalidText
	}
	return text, nil
}

// audience: quem recebe. Os ids de To passam pelo mesmo filtro de All (conta
// ativa, sem bots nem visitantes): um id errado recusa o pedido inteiro.
func (s *Service) audience(ctx context.Context, in Input) ([]string, error) {
	if in.All == (len(in.To) > 0) {
		return nil, ErrAudience
	}
	wanted, err := explicit(in.To)
	if err != nil {
		return nil, err
	}
	active, err := s.accounts.ActiveAccountIDs(ctx)
	if err != nil {
		return nil, fmt.Errorf("listar as contas: %w", err)
	}
	if in.All {
		return active, nil
	}
	return onlyActive(wanted, active)
}

// explicit confere o formato dos ids pedidos e tira os repetidos, na ordem em
// que vieram.
func explicit(to []string) ([]string, error) {
	seen := make(map[string]bool, len(to))
	out := make([]string, 0, len(to))
	for _, raw := range to {
		parsed, err := uuid.Parse(strings.TrimSpace(raw))
		if err != nil {
			return nil, fmt.Errorf("%w: %q", ErrInvalidRecipient, raw)
		}
		if id := parsed.String(); !seen[id] {
			seen[id] = true
			out = append(out, id)
		}
	}
	return out, nil
}

func onlyActive(wanted, active []string) ([]string, error) {
	is := make(map[string]bool, len(active))
	for _, id := range active {
		is[id] = true
	}
	for _, id := range wanted {
		if !is[id] {
			return nil, fmt.Errorf("%w: %s não é uma conta ativa", ErrInvalidRecipient, id)
		}
	}
	return wanted, nil
}
