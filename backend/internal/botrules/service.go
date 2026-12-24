package botrules

import (
	"context"
	"encoding/json"
	"errors"
	"slices"
	"strconv"
	"sync"
	"time"

	"gin-quickstart/backend/internal/botcommand"
	"gin-quickstart/backend/internal/richmessage"

	"github.com/google/uuid"
)

func itoa(n int) string { return strconv.Itoa(n) }

// ruleStore grava e lista as regras (Repository).
type ruleStore interface {
	List(ctx context.Context, botID string) ([]Rule, error)
	ForeignIDs(ctx context.Context, botID string, ids []string) ([]string, error)
	Replace(ctx context.Context, botID string, rules []Rule, next func(t Trigger) *time.Time) error
}

// Service lê, confere e salva as regras. Quem chama já conferiu de quem é o bot.
type Service struct {
	store  ruleStore
	engine *Engine
	// setCommands troca os comandos com barra que vêm das regras (botcommand.Service).
	setCommands func(ctx context.Context, botID string, commands []botcommand.Command) error
	// saving: gravar, religar o motor e trocar os comandos andam juntos.
	saving sync.Mutex
}

func NewService(store ruleStore, engine *Engine, setCommands func(ctx context.Context, botID string, commands []botcommand.Command) error) *Service {
	return &Service{store: store, engine: engine, setCommands: setCommands}
}

func (s *Service) List(ctx context.Context, botID string) ([]Rule, error) {
	return s.store.List(ctx, botID)
}

// Save troca a lista inteira. O erro de formato é *richmessage.Error.
func (s *Service) Save(ctx context.Context, botID string, raw json.RawMessage) ([]Rule, error) {
	rules, err := Parse(raw)
	if err != nil {
		return nil, err
	}
	s.saving.Lock()
	defer s.saving.Unlock()
	if err := s.keepIDs(ctx, botID, rules); err != nil {
		return nil, err
	}
	now := s.engine.now()
	if err := s.store.Replace(ctx, botID, rules, func(t Trigger) *time.Time { return nextRun(t, now) }); err != nil {
		return nil, err
	}
	// Já está gravado: o motor e os comandos acompanham mesmo que o pedido caia.
	ctx = context.WithoutCancel(ctx)
	if err := errors.Join(s.engine.Reload(ctx, botID), s.setCommands(ctx, botID, Commands(rules))); err != nil {
		return nil, err
	}
	return s.store.List(ctx, botID)
}

// keepIDs: a regra sem id, ou com o de uma regra de outro bot (importada), ganha um
// novo. O id que ninguém usa fica: quem salva pode criá-lo e, se a resposta se
// perder, mandar de novo sem duplicar a regra.
func (s *Service) keepIDs(ctx context.Context, botID string, rules []Rule) error {
	ids := []string{}
	for _, r := range rules {
		if r.ID != "" {
			ids = append(ids, r.ID)
		}
	}
	foreign, err := s.store.ForeignIDs(ctx, botID, ids)
	if err != nil {
		return err
	}
	for i := range rules {
		if rules[i].ID == "" || slices.Contains(foreign, rules[i].ID) {
			rules[i].ID = uuid.NewString()
		}
	}
	return nil
}

// Report é o resultado de conferir sem salvar.
type Report struct {
	Valid    bool                  `json:"valid"`
	Errors   []richmessage.Problem `json:"errors"`
	Warnings []richmessage.Problem `json:"warnings"`
}

// Validate confere as regras. readsMessages: o bot pede para ler as mensagens.
func Validate(raw json.RawMessage, readsMessages bool) (Report, error) {
	rules, err := Parse(raw)
	var invalid *richmessage.Error
	switch {
	case errors.As(err, &invalid):
		return Report{Errors: invalid.Problems, Warnings: []richmessage.Problem{}}, nil
	case err != nil:
		return Report{}, err
	}
	return Report{Valid: true, Errors: []richmessage.Problem{}, Warnings: review(rules, readsMessages)}, nil
}
