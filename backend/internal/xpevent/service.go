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
	// maxManual: o disparo manual dura no máximo um dia.
	maxManual = 24 * time.Hour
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
	// LatestDrawn: o último sorteado (cancelado ou não; nil = nenhum).
	LatestDrawn(ctx context.Context) (*Event, error)
	// Pending: os não cancelados que ainda não acabaram.
	Pending(ctx context.Context, now time.Time) ([]Event, error)
	Insert(ctx context.Context, e Event) (Event, error)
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
	if err := s.Refresh(ctx); err != nil {
		log.Printf("[xpevent] agendamento: %v", err)
	}
	s.announce()
}

// Refresh garante o próximo sorteado gravado e recarrega o agendado.
func (s *Service) Refresh(ctx context.Context) error {
	now := s.now()
	last, err := s.store.LatestDrawn(ctx)
	if err != nil {
		return fmt.Errorf("último sorteado: %w", err)
	}
	// O próximo é sorteado assim que o último começa: durante um evento já
	// existe o seguinte para mostrar.
	if last == nil || !last.StartsAt.After(now) {
		if _, err := s.store.Insert(ctx, Draw(s.rng, nextEarliest(now, last), s.loc)); err != nil {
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

// eventKey identifica o evento nos avisos ("" = nenhum).
func eventKey(e *Event) string {
	if e == nil {
		return ""
	}
	return fmt.Sprintf("%s@%d", e.Kind, e.StartsAt.Unix())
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

// Start dispara um evento agora (time tech), pelo tempo pedido.
func (s *Service) Start(ctx context.Context, kind Kind, d time.Duration) (Event, error) {
	if !kind.valid() || d <= 0 || d > maxManual {
		return Event{}, ErrInvalid
	}
	now := s.now()
	ev := newEvent(kind, now, now.Add(d))
	ev.Manual = true
	ev, err := s.store.Insert(ctx, ev)
	if err != nil {
		return Event{}, fmt.Errorf("gravar disparo: %w", err)
	}
	s.tick(ctx)
	return ev, nil
}

// CancelActive encerra o evento valendo agora (time tech).
func (s *Service) CancelActive(ctx context.Context) error {
	cur, ok := s.current(s.now())
	if !ok {
		return ErrNoActive
	}
	if cur.ID == 0 {
		return ErrHoliday
	}
	if err := s.store.Cancel(ctx, cur.ID); err != nil {
		return fmt.Errorf("cancelar: %w", err)
	}
	s.tick(ctx)
	return nil
}
