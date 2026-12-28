package xpevent

import (
	"context"
	"errors"
	"fmt"
	"log"
	"sync"
	"time"

	"gin-quickstart/backend/internal/platform/wsevent"
)

const (
	// tickEvery: de quanto em quanto tempo confere o agendamento e os avisos.
	tickEvery = 30 * time.Second
	// maxManual: o disparo manual dura no máximo 7 dias.
	maxManual = 7 * 24 * time.Hour
	// wsType: o aviso para todo mundo quando um evento começa ou acaba.
	wsType = "xp:event"
)

var (
	ErrInvalid  = errors.New("evento inválido")
	ErrNoActive = errors.New("nenhum evento ativo")
	ErrHoliday  = errors.New("feriado não se cancela")
)

// store é o que o serviço usa do banco (Repository).
type store interface {
	// LatestNonCancelledDrawn: o último sorteado não cancelado (nil = nenhum).
	LatestNonCancelledDrawn(ctx context.Context) (*Event, error)
	// LatestStartedDrawn: o último sorteado que já começou (âncora do minGap).
	LatestStartedDrawn(ctx context.Context, now time.Time) (*Event, error)
	// Pending: os não cancelados que ainda não acabaram.
	Pending(ctx context.Context, now time.Time) ([]Event, error)
	FindByID(ctx context.Context, id int64) (*Event, error)
	History(ctx context.Context, now time.Time, limit int) ([]Event, error)
	Insert(ctx context.Context, e Event) (Event, error)
	Update(ctx context.Context, e Event) (Event, error)
	Cancel(ctx context.Context, id int64) error
}

// Publisher manda o aviso a todos os conectados (websocket.Hub).
type Publisher interface {
	BroadcastAll(event []byte)
}

// Service agenda os eventos sorteados, diz o multiplicador de agora e avisa
// quando um evento começa ou acaba.
type Service struct {
	store store
	pub   Publisher
	rng   RNG
	loc   *time.Location
	now   func() time.Time
	audit auditor
	// every: de quanto em quanto tempo o Run confere (tickEvery; os testes encurtam).
	every time.Duration

	// tickMu: um tick por vez (o do Run e os do disparo manual), para não
	// sortear dois.
	tickMu sync.Mutex
	mu     sync.RWMutex
	// pending: cópia em memória do que está agendado (o tick de XP lê daqui).
	pending []Event
	// announced: chave do evento avisado por último ("" = nenhum).
	announced string
	primed    bool
}

func NewService(st store, pub Publisher, rng RNG) *Service {
	return &Service{store: st, pub: pub, rng: rng, loc: saoPaulo(), now: time.Now, every: tickEvery}
}

// Run confere o agendamento e os avisos a cada 30 s até ctx acabar.
func (s *Service) Run(ctx context.Context) {
	ticker := time.NewTicker(s.every)
	defer ticker.Stop()
	for {
		s.tick(ctx)
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

func (s *Service) tick(ctx context.Context) {
	s.tickMu.Lock()
	defer s.tickMu.Unlock()
	s.refreshAndAnnounceLocked(ctx)
}

func (s *Service) refreshAndAnnounceLocked(ctx context.Context) {
	if err := s.refreshLocked(ctx); err != nil {
		log.Printf("[xpevent] agendamento: %v", err)
	}
	s.announce()
}

// Refresh garante o próximo sorteado gravado e recarrega o agendado.
func (s *Service) Refresh(ctx context.Context) error {
	s.tickMu.Lock()
	defer s.tickMu.Unlock()
	return s.refreshLocked(ctx)
}

func (s *Service) refreshLocked(ctx context.Context) error {
	now := s.now()
	last, err := s.store.LatestNonCancelledDrawn(ctx)
	if err != nil {
		return fmt.Errorf("último sorteado: %w", err)
	}
	// O próximo é sorteado assim que o último começa (ou se o futuro foi
	// cancelado): durante um evento já existe o seguinte para mostrar.
	if last == nil || !last.StartsAt.After(now) {
		anchor, err := s.store.LatestStartedDrawn(ctx, now)
		if err != nil {
			return fmt.Errorf("âncora do sorteio: %w", err)
		}
		existing, err := s.store.Pending(ctx, now)
		if err != nil {
			return fmt.Errorf("agendados: %w", err)
		}
		if _, err := s.store.Insert(ctx, DrawAvoiding(s.rng, nextEarliest(now, anchor), s.loc, existing)); err != nil {
			return fmt.Errorf("gravar sorteio: %w", err)
		}
	}
	pending, err := s.store.Pending(ctx, now)
	if err != nil {
		return fmt.Errorf("agendados: %w", err)
	}
	s.mu.Lock()
	s.pending = pending
	s.mu.Unlock()
	return nil
}

// current: o evento valendo em now. Manual ganha do feriado, que ganha do
// sorteado (nunca dois ao mesmo tempo para quem vê).
func (s *Service) current(now time.Time) (Event, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	var drawn *Event
	for i := range s.pending {
		e := s.pending[i]
		if !e.activeAt(now) {
			continue
		}
		if e.Manual {
			return e, true
		}
		drawn = &e
	}
	if h, ok := holidayEvent(now, s.loc); ok {
		return h, true
	}
	if drawn != nil {
		return *drawn, true
	}
	return Event{}, false
}

// Multiplier: o multiplicador do evento em now, em % (100 = sem evento).
func (s *Service) Multiplier(now time.Time) int {
	if e, ok := s.current(now); ok {
		return e.Percent
	}
	return 100
}

// Active: o evento ativo agora e o próximo.
func (s *Service) Active() ActiveView {
	now := s.now()
	var view ActiveView
	if e, ok := s.current(now); ok {
		view.Active = &e
	}
	if e, ok := s.next(now); ok {
		view.Next = &e
	}
	return view
}

// eventKey identifica o evento, título, multiplicador e duração nos avisos ("" = nenhum).
func eventKey(e *Event) string {
	if e == nil {
		return ""
	}
	return fmt.Sprintf("%s@%d@%d@%d@%s", e.Kind, e.Percent, e.StartsAt.Unix(), e.EndsAt.Unix(), e.Title)
}

// announce avisa todo mundo quando o evento valendo ou o próximo muda. O
// primeiro depois do boot só registra: quem reconecta busca pelo GET.
func (s *Service) announce() {
	view := s.Active()
	key := eventKey(view.Active) + "|" + eventKey(view.Next)
	s.mu.Lock()
	changed := s.primed && key != s.announced
	s.announced, s.primed = key, true
	s.mu.Unlock()
	if changed {
		s.pub.BroadcastAll(wsevent.Marshal(wsType, view))
	}
}

// Start dispara um evento agora (compatibilidade sem ator).
func (s *Service) Start(ctx context.Context, kind Kind, d time.Duration) (Event, error) {
	return s.StartBy(ctx, "", kind, d)
}

// StartBy dispara um evento agora (time tech), gravando quem fez na auditoria.
func (s *Service) StartBy(ctx context.Context, actorID string, kind Kind, d time.Duration) (Event, error) {
	ev, err := s.Schedule(ctx, actorID, ScheduleInput{Kind: kind, Duration: d})
	if err != nil {
		return Event{}, err
	}
	return Event{
		ID:       ev.ID,
		Kind:     ev.Kind,
		Title:    ev.Title,
		Percent:  ev.Percent,
		StartsAt: ev.StartsAt,
		EndsAt:   ev.EndsAt,
		Manual:   ev.Manual,
	}, nil
}

// CancelActive encerra o evento valendo agora (compatibilidade sem ator).
func (s *Service) CancelActive(ctx context.Context) error {
	return s.CancelActiveBy(ctx, "")
}

// CancelActiveBy encerra o evento valendo agora (time tech), gravando quem fez.
func (s *Service) CancelActiveBy(ctx context.Context, actorID string) error {
	s.tickMu.Lock()
	defer s.tickMu.Unlock()
	cur, ok := s.current(s.now())
	if !ok {
		return ErrNoActive
	}
	return s.cancelByIDLocked(ctx, actorID, cur.ID)
}
