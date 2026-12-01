package namevote

import (
	"context"
	"errors"
	"log"
	"time"

	"gin-quickstart/backend/internal/platform/wsevent"
)

type store interface {
	Tally(ctx context.Context) (Tally, error)
	Mine(ctx context.Context, userID string) (*string, int, error)
	FindByKey(ctx context.Context, key string) (string, bool, error)
	Insert(ctx context.Context, name, key, authorID string) (string, error)
	CountByAuthor(ctx context.Context, userID string) (int, error)
	SetVote(ctx context.Context, userID, suggestionID string) error
	DeleteVote(ctx context.Context, userID string) error
	Delete(ctx context.Context, id string) error
	MarkNotified(ctx context.Context, endsAt time.Time) (bool, error)
}

// Notifier: o Salinha Bot escrevendo na DM de alguém.
type Notifier interface {
	Notify(ctx context.Context, userID, text string) error
}

type Publisher interface {
	BroadcastAll(event []byte)
}

const (
	OutcomeAdded         = "added"
	OutcomeVotedExisting = "voted_existing"
	closeEvery           = time.Minute
)

type SuggestResult struct {
	Outcome  string `json:"outcome"`
	OptionID string `json:"option_id"`
	View     View   `json:"view"`
}

type Service struct {
	store    store
	pub      Publisher
	notifier Notifier     // nil: ninguém é avisado
	invites  Invites      // nil: sem convite na DM
	badge    BadgeGranter // nil: ninguém ganha o badge do nome (badge.go)
	endsAt   *time.Time
	tech     []string
	now      func() time.Time
}

// NewService: endsAt nil desliga a votação; techIDs (TECH_TEAM_USER_IDS)
// moderam e recebem o resultado.
func NewService(st store, pub Publisher, endsAt *time.Time, techIDs []string) *Service {
	return &Service{store: st, pub: pub, endsAt: endsAt, tech: techIDs, now: time.Now}
}

func (s *Service) WithNotifier(n Notifier) *Service {
	s.notifier = n
	return s
}

func (s *Service) isTech(userID string) bool {
	for _, id := range s.tech {
		if id == userID {
			return true
		}
	}
	return false
}

func (s *Service) closed() bool { return !s.now().Before(*s.endsAt) }

// open confere que dá para mexer: votação ligada e ainda aberta.
func (s *Service) open() error {
	if s.endsAt == nil {
		return ErrDisabled
	}
	if s.closed() {
		return ErrClosed
	}
	return nil
}

func (s *Service) View(ctx context.Context, userID string) (View, error) {
	if s.endsAt == nil {
		return View{}, ErrDisabled
	}
	t, err := s.store.Tally(ctx)
	if err != nil {
		return View{}, err
	}
	vote, n, err := s.store.Mine(ctx, userID)
	if err != nil {
		return View{}, err
	}
	return View{EndsAt: *s.endsAt, Closed: s.closed(), Tally: t, MyVote: vote, MySuggestions: n, CanModerate: s.isTech(userID)}, nil
}

// Suggest grava o nome; se ele já está na lista (ou alguém acabou de
// sugeri-lo), o voto da pessoa vai para ele.
func (s *Service) Suggest(ctx context.Context, userID, raw string) (SuggestResult, error) {
	if err := s.open(); err != nil {
		return SuggestResult{}, err
	}
	name, err := CleanName(raw)
	if err != nil {
		return SuggestResult{}, err
	}
	id, outcome, err := s.addOrFind(ctx, userID, name)
	if err != nil {
		return SuggestResult{}, err
	}
	if outcome == OutcomeVotedExisting {
		if err := s.store.SetVote(ctx, userID, id); err != nil {
			return SuggestResult{}, err
		}
	}
	v, err := s.changed(ctx, userID)
	return SuggestResult{Outcome: outcome, OptionID: id, View: v}, err
}

func (s *Service) addOrFind(ctx context.Context, userID, name string) (string, string, error) {
	key := NameKey(name)
	if id, ok, err := s.store.FindByKey(ctx, key); err != nil || ok {
		return id, OutcomeVotedExisting, err
	}
	n, err := s.store.CountByAuthor(ctx, userID)
	if err != nil {
		return "", "", err
	}
	if n >= MaxSuggestions {
		return "", "", ErrLimit
	}
	id, err := s.store.Insert(ctx, name, key, userID)
	if errors.Is(err, ErrNameTaken) {
		id, _, err = s.store.FindByKey(ctx, key)
		return id, OutcomeVotedExisting, err
	}
	return id, OutcomeAdded, err
}

func (s *Service) Vote(ctx context.Context, userID, suggestionID string) (View, error) {
	if err := s.open(); err != nil {
		return View{}, err
	}
	if err := s.store.SetVote(ctx, userID, suggestionID); err != nil {
		return View{}, err
	}
	return s.changed(ctx, userID)
}

func (s *Service) Unvote(ctx context.Context, userID string) (View, error) {
	if err := s.open(); err != nil {
		return View{}, err
	}
	if err := s.store.DeleteVote(ctx, userID); err != nil {
		return View{}, err
	}
	return s.changed(ctx, userID)
}

// Remove: o time tech tira um nome (ofensivo, por exemplo); os votos nele somem.
func (s *Service) Remove(ctx context.Context, userID, suggestionID string) (View, error) {
	if s.endsAt == nil {
		return View{}, ErrDisabled
	}
	if !s.isTech(userID) {
		return View{}, ErrForbidden
	}
	if err := s.store.Delete(ctx, suggestionID); err != nil {
		return View{}, err
	}
	return s.changed(ctx, userID)
}

// changed avisa todo mundo da contagem nova e devolve a visão de quem mexeu.
func (s *Service) changed(ctx context.Context, userID string) (View, error) {
	v, err := s.View(ctx, userID)
	if err != nil {
		return View{}, err
	}
	s.publish(v)
	return v, nil
}

// publish manda a contagem (sem o voto de ninguém) para todos os apps.
func (s *Service) publish(v View) {
	payload := struct {
		EndsAt time.Time `json:"ends_at"`
		Closed bool      `json:"closed"`
		Tally
	}{v.EndsAt, v.Closed, v.Tally}
	if data := wsevent.Marshal("name_vote:update", payload); data != nil {
		s.pub.BroadcastAll(data)
	}
}

// CloseDue: passada a data, avisa o time tech uma vez (gravado no banco, vale
// também depois de reiniciar), manda a contagem final aos apps e dá o badge
// a quem sugeriu o nome vencedor (badge.go).
func (s *Service) CloseDue(ctx context.Context) error {
	if s.endsAt == nil || !s.closed() {
		return nil
	}
	first, err := s.store.MarkNotified(ctx, *s.endsAt)
	if err != nil || !first {
		return err
	}
	// Só a contagem: não há "quem pediu" (o voto de "" nem é um uuid válido).
	t, err := s.store.Tally(ctx)
	if err != nil {
		return err
	}
	s.publish(View{EndsAt: *s.endsAt, Closed: true, Tally: t})
	s.notifyTech(ctx, resultMessage(t)+s.grantBadge(ctx, t))
	return nil
}

func (s *Service) notifyTech(ctx context.Context, text string) {
	if s.notifier == nil {
		return
	}
	for _, id := range s.tech {
		if err := s.notifier.Notify(ctx, id, text); err != nil {
			log.Printf("[namevote] aviso para %s: %v", id, err)
		}
	}
}

// Run fecha a votação na hora (confere a cada minuto) até ctx acabar.
func (s *Service) Run(ctx context.Context) {
	if s.endsAt == nil {
		return
	}
	ticker := time.NewTicker(closeEvery)
	defer ticker.Stop()
	for {
		if err := s.CloseDue(ctx); err != nil {
			log.Printf("[namevote] fechar: %v", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}
