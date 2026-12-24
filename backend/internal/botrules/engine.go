package botrules

import (
	"context"
	"hash/fnv"
	"log"
	"runtime/debug"
	"sync"
	"time"

	"gin-quickstart/backend/internal/botevent"
	"gin-quickstart/backend/internal/interaction"
	"gin-quickstart/backend/internal/platform/ratelimit"
)

const (
	// ActionsPerMinute por bot e servidor.
	ActionsPerMinute = 60
	// dmsPerMinute por bot e pessoa: um bot não enche o privado de ninguém.
	dmsPerMinute = 5
	limiterKeys  = 20_000

	// lanes e laneQueue: poucas filas; o mesmo servidor cai sempre na mesma, então
	// as ações saem na ordem e uma regra lenta só atrasa quem divide a fila.
	lanes       = 4
	laneQueue   = 256
	runTimeout  = 15 * time.Second
	reloadEvery = 10 * time.Minute
)

// Engine roda as regras. Assina o barramento dos bots (botevent.Subscriber) e
// responde comandos e botões (interaction.Engine).
type Engine struct {
	Deps
	index     index
	cooldowns *cooldowns
	actions   *ratelimit.Limiter
	dms       *ratelimit.Limiter
	responder Responder
	queues    [lanes]chan job
	now       func() time.Time

	// loading: uma leitura das regras por vez, para a mais nova valer.
	loading sync.Mutex
	// online: os bots que este motor mostra online.
	presence sync.Mutex
	online   map[string]bool
}

type job struct {
	rule *liveRule
	occ  *occurrence
}

var (
	_ botevent.Subscriber = (*Engine)(nil)
	_ interaction.Engine  = (*Engine)(nil)
)

func NewEngine(deps Deps) *Engine {
	e := &Engine{
		Deps: deps, index: index{bots: map[string]*botRules{}}, cooldowns: newCooldowns(), now: time.Now, online: map[string]bool{},
		actions: ratelimit.New(ActionsPerMinute, time.Minute, limiterKeys),
		dms:     ratelimit.New(dmsPerMinute, time.Minute, limiterKeys),
	}
	for i := range e.queues {
		e.queues[i] = make(chan job, laneQueue)
	}
	return e
}

// SetResponder liga as interações (no boot; elas nascem depois do barramento).
func (e *Engine) SetResponder(r Responder) { e.responder = r }

// Start lê as regras e começa a rodar até ctx acabar. A agenda vai à parte (Schedule).
func (e *Engine) Start(ctx context.Context) error {
	if err := e.load(ctx); err != nil {
		return err
	}
	go e.syncPresence(e.index.ids())
	go e.refresh(ctx)
	for _, queue := range e.queues {
		go e.lane(ctx, queue)
	}
	return nil
}

func (e *Engine) load(ctx context.Context) error {
	e.loading.Lock()
	defer e.loading.Unlock()
	bots, err := e.Store.Running(ctx, "")
	if err == nil {
		e.index.replace(bots)
	}
	return err
}

// refresh relê tudo de tempos em tempos: cobre o que muda sem aviso (a conta do
// dono que deixou de estar suspensa).
func (e *Engine) refresh(ctx context.Context) {
	ticker := time.NewTicker(reloadEvery)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			before := e.index.ids()
			if err := e.load(ctx); err != nil && ctx.Err() == nil {
				log.Printf("[botrules] reler as regras: %v", err)
			}
			e.syncPresence(append(before, e.index.ids()...))
		}
	}
}

// Reload relê as regras de um bot: salvou, foi suspenso ou apagado. Na dúvida
// (banco fora), o bot para até a próxima leitura.
func (e *Engine) Reload(ctx context.Context, botID string) error {
	e.loading.Lock()
	bots, err := e.Store.Running(ctx, botID)
	e.index.set(botID, bots[botID])
	e.loading.Unlock()
	e.syncPresence([]string{botID})
	return err
}

// Revoked é o Reload de quem perdeu a credencial (apicredential.OnRevoked).
func (e *Engine) Revoked(userID string) {
	if e.index.of(userID) == nil {
		return // não é bot com regra: nada a parar
	}
	ctx, cancel := context.WithTimeout(context.Background(), runTimeout)
	defer cancel()
	if err := e.Reload(ctx, userID); err != nil {
		log.Printf("[botrules] reler %s: %v", userID, err)
	}
}

// Installed: o bot entrou num servidor; se era o primeiro, as regras começam agora.
func (e *Engine) Installed(botID string) {
	ctx, cancel := context.WithTimeout(context.Background(), runTimeout)
	defer cancel()
	if err := e.Reload(ctx, botID); err != nil {
		log.Printf("[botrules] ler as regras de %s: %v", botID, err)
	}
}

// syncPresence acerta quem aparece online com quem tem regra em vigor agora.
func (e *Engine) syncPresence(botIDs []string) {
	e.presence.Lock()
	defer e.presence.Unlock()
	for _, id := range botIDs {
		running := e.index.of(id) != nil
		switch {
		case running && !e.online[id]:
			e.online[id] = true
			e.Presence.BotConnected(id)
		case !running && e.online[id]:
			delete(e.online, id)
			e.Presence.BotDisconnected(id)
		}
	}
}

func (e *Engine) lane(ctx context.Context, queue chan job) {
	for {
		select {
		case <-ctx.Done():
			return
		case j := <-queue:
			e.runJob(ctx, j)
		}
	}
}

func (e *Engine) runJob(ctx context.Context, j job) {
	defer recovered("rodar a regra " + j.rule.ID)
	ctx, cancel := context.WithTimeout(ctx, runTimeout)
	defer cancel()
	e.run(ctx, j.rule, j.occ)
}

func recovered(what string) {
	if err := recover(); err != nil {
		log.Printf("[botrules] pânico ao %s: %v\n%s", what, err, debug.Stack())
	}
}

// enqueue não espera: fila cheia perde a vez, e isso vai para o log.
func (e *Engine) enqueue(rule *liveRule, occ *occurrence) {
	h := fnv.New32a()
	_, _ = h.Write([]byte(occ.place()))
	select {
	case e.queues[h.Sum32()%lanes] <- job{rule, occ}:
	default:
		log.Printf("[botrules] fila cheia: a regra %s de %s perdeu a vez", rule.ID, occ.botID)
	}
}
