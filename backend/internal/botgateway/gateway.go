// Package botgateway é o WebSocket dos bots: o bot troca o token por um ticket,
// conecta e recebe os eventos do barramento (botevent). Só entrega; mandar
// mensagem e o resto é pela API.
package botgateway

import (
	"context"
	"log"
	"net/http"
	"sync"
	"sync/atomic"
	"time"

	"gin-quickstart/backend/internal/botapp"
	"gin-quickstart/backend/internal/botevent"
	appws "gin-quickstart/backend/internal/platform/websocket"

	"github.com/coder/websocket"
	"github.com/gin-gonic/gin"
)

// Códigos de fechamento (contrato com quem faz bots).
const (
	// CloseTokenInvalid: o token foi trocado, o bot foi apagado ou suspenso. Não reconecte com ele.
	CloseTokenInvalid websocket.StatusCode = 4001
	// CloseTooMany: o bot já tem 2 conexões.
	CloseTooMany websocket.StatusCode = 4002
	// CloseSilent: o bot não respondeu aos pings. Reconecte.
	CloseSilent websocket.StatusCode = 4003
	// CloseAbuse: quadros demais ou grandes demais.
	CloseAbuse websocket.StatusCode = 4004
)

// MaxConnections por bot (trocar de versão sem ficar fora do ar pede duas).
const MaxConnections = 2

// Presence mostra o bot online enquanto está conectado (websocket.Hub).
type Presence interface {
	BotConnected(botID string)
	BotDisconnected(botID string)
}

// Credentials confere se a credencial ainda vale (apicredential.Service).
type Credentials interface {
	Alive(ctx context.Context, id string) (bool, error)
}

// Bots monta o ready (botapp.Service).
type Bots interface {
	Self(ctx context.Context, botID string) (botapp.Bot, error)
	Servers(ctx context.Context, botID string) ([]botapp.BotServer, error)
}

type Gateway struct {
	creds    Credentials
	bots     Bots
	presence Presence
	tickets  *tickets
	timing   timing
	dropped  atomic.Int64

	mu    sync.RWMutex
	conns map[string][]*conn
	// closing: o servidor está desligando; ninguém mais entra.
	closing bool
}

// timing: trocável nos testes.
// recheck: de quanto em quanto tempo a conexão aberta confere a credencial, para
// o caso de um aviso de que ela caiu ter se perdido.
type timing struct{ ping, silence, recheck time.Duration }

func New(creds Credentials, bots Bots, presence Presence) *Gateway {
	return &Gateway{
		creds: creds, bots: bots, presence: presence, tickets: newTickets(),
		timing: timing{ping: 30 * time.Second, silence: 75 * time.Second, recheck: 5 * time.Minute},
		conns:  map[string][]*conn{},
	}
}

var _ botevent.Subscriber = (*Gateway)(nil)

// Wants: o bot está conectado.
func (g *Gateway) Wants(botID string) bool {
	g.mu.RLock()
	defer g.mu.RUnlock()
	return len(g.conns[botID]) > 0
}

// Deliver manda o evento a cada conexão do bot, sem esperar nenhuma.
func (g *Gateway) Deliver(botID string, ev botevent.Event) {
	g.mu.RLock()
	defer g.mu.RUnlock()
	for _, c := range g.conns[botID] {
		if !c.event(ev.Type, ev.JSON()) {
			g.dropped.Add(1)
		}
	}
}

// Dropped: eventos que conexões lentas perderam desde o boot.
func (g *Gateway) Dropped() int64 { return g.dropped.Load() }

// admit registra a conexão. O código diz por que não (0 = entrou).
func (g *Gateway) admit(c *conn) websocket.StatusCode {
	g.mu.Lock()
	defer g.mu.Unlock()
	if g.closing {
		return appws.CloseServiceRestart
	}
	if len(g.conns[c.botID]) >= MaxConnections {
		return CloseTooMany
	}
	g.conns[c.botID] = append(g.conns[c.botID], c)
	return 0
}

func (g *Gateway) release(c *conn) {
	g.mu.Lock()
	defer g.mu.Unlock()
	kept := make([]*conn, 0, MaxConnections)
	for _, other := range g.conns[c.botID] {
		if other != c {
			kept = append(kept, other)
		}
	}
	if len(kept) == 0 {
		delete(g.conns, c.botID)
		return
	}
	g.conns[c.botID] = kept
}

// Disconnect fecha as conexões do bot: a credencial dele deixou de valer.
func (g *Gateway) Disconnect(botID string) {
	g.mu.RLock()
	conns := g.conns[botID]
	g.mu.RUnlock()
	for _, c := range conns {
		// Fechar espera o "ok" do outro lado: fora do caminho de quem chamou.
		go c.close(CloseTokenInvalid)
	}
}

// Shutdown fecha tudo com 1012 (o servidor está reiniciando), para os bots
// voltarem no processo novo. Espera até ctx acabar.
func (g *Gateway) Shutdown(ctx context.Context) {
	g.mu.Lock()
	g.closing = true
	var all []*conn
	for _, conns := range g.conns {
		all = append(all, conns...)
	}
	g.mu.Unlock()
	var wg sync.WaitGroup
	for _, c := range all {
		wg.Go(func() { c.close(appws.CloseServiceRestart) })
	}
	done := make(chan struct{})
	go func() { wg.Wait(); close(done) }()
	select {
	case <-done:
	case <-ctx.Done():
		for _, c := range all {
			c.cancel()
		}
	}
}

// Serve: GET /api/bots/gateway?ticket=.
func (g *Gateway) Serve(c *gin.Context) {
	t, ok := g.tickets.redeem(c.Query("ticket"))
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "ticket inválido ou vencido", "code": "ticket_invalid"})
		return
	}
	// Sem cookie e com ticket de uso único: a origem não importa.
	ws, err := websocket.Accept(c.Writer, c.Request, &websocket.AcceptOptions{InsecureSkipVerify: true})
	if err != nil {
		return
	}
	g.run(c.Request.Context(), ws, t)
}

func (g *Gateway) run(parent context.Context, ws *websocket.Conn, t ticket) {
	ctx, cancel := context.WithCancel(parent)
	defer cancel()
	c := newConn(ws, t.botID, cancel)
	if code := g.admit(c); code != 0 {
		c.close(code)
		return
	}
	defer g.release(c)
	ready, code := g.ready(ctx, t)
	if code != 0 {
		c.close(code)
		return
	}
	g.presence.BotConnected(t.botID)
	defer g.presence.BotDisconnected(t.botID)
	go c.write(ctx, ready, g.timing.ping)
	go g.recheck(ctx, c, t.credentialID)
	c.read(ctx, g.timing.silence)
}

// recheck fecha a conexão se a credencial deixou de valer. Banco fora não derruba.
func (g *Gateway) recheck(ctx context.Context, c *conn, credentialID string) {
	ticker := time.NewTicker(g.timing.recheck)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			if alive, err := g.creds.Alive(ctx, credentialID); err == nil && !alive {
				c.close(CloseTokenInvalid)
				return
			}
		}
	}
}

// ready confere a credencial de novo, já registrado: se ela cair entre o ticket e
// aqui, ou o Disconnect acha a conexão, ou esta conferência recusa.
func (g *Gateway) ready(ctx context.Context, t ticket) ([]byte, websocket.StatusCode) {
	alive, err := g.creds.Alive(ctx, t.credentialID)
	if err != nil {
		return nil, websocket.StatusTryAgainLater
	}
	if !alive {
		return nil, CloseTokenInvalid
	}
	bot, err := g.bots.Self(ctx, t.botID)
	if err != nil {
		return nil, CloseTokenInvalid
	}
	servers, err := g.bots.Servers(ctx, t.botID)
	if err != nil {
		log.Printf("[botgateway] servidores de %s: %v", t.botID, err)
		return nil, websocket.StatusTryAgainLater
	}
	return frame("ready", botevent.NewEvent("ready", Ready{Bot: bot, Servers: servers}).JSON(), 0), 0
}

// Ready é o data do primeiro quadro.
type Ready struct {
	Bot     botapp.Bot         `json:"bot"`
	Servers []botapp.BotServer `json:"servers"`
}
