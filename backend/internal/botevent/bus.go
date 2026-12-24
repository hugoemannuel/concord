package botevent

import (
	"context"
	"log"
	"runtime/debug"
	"sync"
	"sync/atomic"
	"time"
)

// Subscriber recebe os eventos dos bots que lhe interessam.
type Subscriber interface {
	// Wants: há algo deste bot a atender (conexão aberta, regras...). Roda para
	// cada evento: precisa ser rápido e não ir ao banco.
	Wants(botID string) bool
	// Deliver roda na goroutine do assinante; se demorar, só ele atrasa.
	Deliver(botID string, ev Event)
}

const (
	// jobQueue: eventos do app à espera de achar os bots.
	jobQueue = 4096
	// subscriberQueue: eventos à espera de um assinante.
	subscriberQueue = 2048
	jobTimeout      = 5 * time.Second
	reloadEvery     = 10 * time.Minute
	dropLogEvery    = time.Minute
)

type delivery struct {
	botID string
	event Event
}

type subscription struct {
	name    string
	sub     Subscriber
	queue   chan delivery
	dropped dropCounter
}

// job acha quem recebe um acontecimento do app e entrega.
type job func(ctx context.Context, r *router)

// Bus distribui os eventos. Antes de Start não faz nada: no boot, os serviços que
// publicam nascem antes do que ele usa para achar os bots.
type Bus struct {
	jobs    chan job
	router  atomic.Pointer[router]
	dropped dropCounter

	mu   sync.RWMutex
	subs []*subscription
}

func NewBus() *Bus { return &Bus{jobs: make(chan job, jobQueue)} }

// Subscribe liga um assinante com fila própria. Chame antes de Start.
func (b *Bus) Subscribe(name string, sub Subscriber) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.subs = append(b.subs, &subscription{name: name, sub: sub, queue: make(chan delivery, subscriberQueue)})
}

// Start carrega as instalações e começa a distribuir até ctx acabar.
func (b *Bus) Start(ctx context.Context, deps Deps) error {
	r := &router{Deps: deps, bus: b, installs: newInstalls(deps.Installs)}
	if err := r.installs.Reload(ctx); err != nil {
		return err
	}
	b.router.Store(r)
	go r.installs.run(ctx, reloadEvery)
	go b.dispatch(ctx, r)
	for _, s := range b.subscriptions() {
		go s.run(ctx)
	}
	return nil
}

func (b *Bus) subscriptions() []*subscription {
	b.mu.RLock()
	defer b.mu.RUnlock()
	return b.subs
}

func (b *Bus) dispatch(ctx context.Context, r *router) {
	for {
		select {
		case <-ctx.Done():
			return
		case j := <-b.jobs:
			b.runJob(ctx, r, j)
		}
	}
}

func (b *Bus) runJob(ctx context.Context, r *router, j job) {
	defer recoverTo("distribuir")
	ctx, cancel := context.WithTimeout(ctx, jobTimeout)
	defer cancel()
	j(ctx, r)
}

func (s *subscription) run(ctx context.Context) {
	for {
		select {
		case <-ctx.Done():
			return
		case d := <-s.queue:
			s.deliver(d)
		}
	}
}

func (s *subscription) deliver(d delivery) {
	defer recoverTo("entregar em " + s.name)
	s.sub.Deliver(d.botID, d.event)
}

func recoverTo(what string) {
	if err := recover(); err != nil {
		log.Printf("[botevent] panic ao %s: %v\n%s", what, err, debug.Stack())
	}
}

// post enfileira sem esperar; fila cheia perde o evento.
func (b *Bus) post(j job) {
	if b.router.Load() == nil {
		return
	}
	select {
	case b.jobs <- j:
	default:
		b.dropped.add("a distribuição")
	}
}

// wants: algum assinante atende este bot.
func (b *Bus) wants(botID string) bool {
	for _, s := range b.subscriptions() {
		if s.sub.Wants(botID) {
			return true
		}
	}
	return false
}

// SendTo entrega um evento a um bot, sem olhar permissão: quem chama já conferiu
// (ex.: interaction.create). false = ninguém atende o bot agora.
func (b *Bus) SendTo(botID string, ev Event) bool {
	sent := false
	for _, s := range b.subscriptions() {
		if !s.sub.Wants(botID) {
			continue
		}
		select {
		case s.queue <- delivery{botID, ev}:
			sent = true
		default:
			s.dropped.add(s.name)
		}
	}
	return sent
}

// Dropped: eventos perdidos desde o boot, na distribuição e em cada assinante.
func (b *Bus) Dropped() map[string]int64 {
	counts := map[string]int64{"bus": b.dropped.total.Load()}
	for _, s := range b.subscriptions() {
		counts[s.name] = s.dropped.total.Load()
	}
	return counts
}

// dropCounter conta os perdidos e avisa no log no máximo uma vez por minuto.
type dropCounter struct {
	total   atomic.Int64
	lastLog atomic.Int64
}

func (d *dropCounter) add(who string) {
	n := d.total.Add(1)
	now := time.Now().UnixNano()
	last := d.lastLog.Load()
	if now-last >= int64(dropLogEvery) && d.lastLog.CompareAndSwap(last, now) {
		log.Printf("[botevent] fila cheia: %s já perdeu %d evento(s) desde o boot", who, n)
	}
}
