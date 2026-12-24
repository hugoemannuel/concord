package botgateway

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"gin-quickstart/backend/internal/botapp"
	"gin-quickstart/backend/internal/botevent"
	"gin-quickstart/backend/internal/platform/authctx"
	appws "gin-quickstart/backend/internal/platform/websocket"

	"github.com/coder/websocket"
	"github.com/gin-gonic/gin"
)

type fakes struct {
	mu         sync.Mutex
	dead       bool
	credErr    error
	botErr     error
	serversErr error
	online     int
	changed    chan int
}

func (f *fakes) Alive(context.Context, string) (bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	return !f.dead, f.credErr
}

func (f *fakes) set(credErr error, dead bool) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.credErr, f.dead = credErr, dead
}

func (f *fakes) Self(_ context.Context, id string) (botapp.Bot, error) {
	return botapp.Bot{PublicBot: botapp.PublicBot{ID: id, Name: "Ajudante"}}, f.botErr
}

func (f *fakes) Servers(context.Context, string) ([]botapp.BotServer, error) {
	return []botapp.BotServer{{ID: "s1"}}, f.serversErr
}

func (f *fakes) shift(n int) {
	f.mu.Lock()
	f.online += n
	now := f.online
	f.mu.Unlock()
	f.changed <- now
}
func (f *fakes) BotConnected(string)    { f.shift(1) }
func (f *fakes) BotDisconnected(string) { f.shift(-1) }

type rig struct {
	t       *testing.T
	gateway *Gateway
	fakes   *fakes
	srv     *httptest.Server
}

func newRig(t *testing.T) *rig {
	t.Helper()
	gin.SetMode(gin.TestMode)
	f := &fakes{changed: make(chan int, 16)}
	g := New(f, f, f)
	router := gin.New()
	auth := func(c *gin.Context) {
		c.Set(authctx.UserIDKey, c.GetHeader("X-Bot"))
		authctx.SetCredential(c, authctx.Credential{Kind: authctx.Bot, ID: "c1"})
	}
	Routes(router.Group("/api"), NewHandler(g, ""), auth, func(*gin.Context) {})
	srv := httptest.NewServer(router)
	t.Cleanup(srv.Close)
	return &rig{t, g, f, srv}
}

type ticketReply struct {
	URL       string `json:"url"`
	Ticket    string `json:"ticket"`
	ExpiresIn int    `json:"expires_in"`
}

func (r *rig) ticket(bot string) (int, ticketReply) {
	r.t.Helper()
	req, _ := http.NewRequest(http.MethodGet, r.srv.URL+"/api/bots/@me/gateway", nil)
	req.Header.Set("X-Bot", bot)
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		r.t.Fatal(err)
	}
	defer res.Body.Close()
	var body ticketReply
	_ = json.NewDecoder(res.Body).Decode(&body)
	return res.StatusCode, body
}

func (r *rig) dial(bot string) *websocket.Conn {
	r.t.Helper()
	_, reply := r.ticket(bot)
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	conn, _, err := websocket.Dial(ctx, reply.URL+"?ticket="+reply.Ticket, nil)
	if err != nil {
		r.t.Fatal(err)
	}
	r.t.Cleanup(func() { _ = conn.CloseNow() })
	return conn
}

type inFrame struct {
	Type string          `json:"type"`
	Data json.RawMessage `json:"data"`
	Seq  int64           `json:"seq"`
}

// next lê um quadro; fechou, devolve o código.
func next(conn *websocket.Conn) (inFrame, websocket.StatusCode) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_, raw, err := conn.Read(ctx)
	if err != nil {
		return inFrame{}, websocket.CloseStatus(err)
	}
	var f inFrame
	_ = json.Unmarshal(raw, &f)
	return f, 0
}

func (r *rig) connected(bot string) *websocket.Conn {
	r.t.Helper()
	conn := r.dial(bot)
	if f, code := next(conn); f.Type != "ready" || !strings.Contains(string(f.Data), `"name":"Ajudante"`) || !strings.Contains(string(f.Data), `"servers":[{"id":"s1"`) {
		r.t.Fatalf("primeiro quadro = %+v (%d)", f, code)
	}
	<-r.fakes.changed
	return conn
}

func TestConectaRecebeEventosEFicaOnline(t *testing.T) {
	r := newRig(t)
	if r.gateway.Wants("b1") {
		t.Error("quer eventos sem estar conectado")
	}
	conn := r.connected("b1")
	if !r.gateway.Wants("b1") || r.gateway.Wants("b2") {
		t.Error("Wants")
	}
	for range 2 {
		r.gateway.Deliver("b1", botevent.NewEvent(botevent.RoleCreate, map[string]string{"server_id": "s1"}))
	}
	for seq := int64(1); seq <= 2; seq++ {
		if f, _ := next(conn); f.Type != botevent.RoleCreate || f.Seq != seq || string(f.Data) != `{"server_id":"s1"}` {
			t.Errorf("evento = %+v", f)
		}
	}
	_ = conn.Write(context.Background(), websocket.MessageText, []byte(`{"type":"ping"}`))
	if f, _ := next(conn); f.Type != "pong" || f.Seq != 0 {
		t.Errorf("resposta ao ping = %+v", f)
	}
	_ = conn.Close(websocket.StatusNormalClosure, "")
	if online := <-r.fakes.changed; online != 0 || r.gateway.Wants("b1") {
		t.Errorf("saiu e ficou online %d", online)
	}
}

func TestTicketValeUmaVezEVence(t *testing.T) {
	r := newRig(t)
	status, reply := r.ticket("b1")
	if status != http.StatusOK || reply.ExpiresIn != 30 || !strings.HasPrefix(reply.URL, "ws://") || strings.Contains(reply.URL, reply.Ticket) {
		t.Fatalf("ticket = %d %+v", status, reply)
	}
	dial := func(ticket string) int {
		conn, res, err := websocket.Dial(context.Background(), reply.URL+"?ticket="+ticket, nil)
		if err == nil {
			_ = conn.CloseNow()
			return 0
		}
		return res.StatusCode
	}
	if dial(reply.Ticket) != 0 {
		t.Error("o ticket devia valer")
	}
	for _, bad := range []string{reply.Ticket, "", "inventado"} {
		if got := dial(bad); got != http.StatusUnauthorized {
			t.Errorf("ticket %q = %d; quer 401", bad, got)
		}
	}
	_, late := r.ticket("b1")
	r.gateway.tickets.now = func() time.Time { return time.Now().Add(TicketTTL) }
	if got := dial(late.Ticket); got != http.StatusUnauthorized {
		t.Errorf("vencido = %d", got)
	}
}

func TestMuitosTicketsEmAberto(t *testing.T) {
	r := newRig(t)
	for range maxTickets {
		r.ticket("b1")
	}
	if status, _ := r.ticket("b1"); status != http.StatusTooManyRequests {
		t.Errorf("acima do limite = %d", status)
	}
	if status, _ := r.ticket("b2"); status != http.StatusOK {
		t.Errorf("outro bot = %d", status)
	}
}

func TestNoMaximoDuasConexoes(t *testing.T) {
	r := newRig(t)
	first := r.connected("b1")
	r.connected("b1")
	if _, code := next(r.dial("b1")); code != CloseTooMany {
		t.Errorf("a terceira fechou com %d; quer %d", code, CloseTooMany)
	}
	_ = first.Close(websocket.StatusNormalClosure, "")
	<-r.fakes.changed
	r.connected("b1") // abriu vaga
}

func TestCredencialQueCaiuFechaAConexao(t *testing.T) {
	r := newRig(t)
	conn, other := r.connected("b1"), r.connected("b2")
	r.gateway.Disconnect("b1")
	if _, code := next(conn); code != CloseTokenInvalid {
		t.Errorf("fechou com %d; quer %d", code, CloseTokenInvalid)
	}
	r.gateway.Deliver("b2", botevent.NewEvent("x", nil))
	if f, _ := next(other); f.Type != "x" {
		t.Error("derrubou o outro bot")
	}
	// Trocou o token entre pedir o ticket e conectar.
	r.fakes.dead = true
	if _, code := next(r.dial("b1")); code != CloseTokenInvalid {
		t.Errorf("credencial morta: %d", code)
	}
	r.fakes.dead, r.fakes.credErr = false, errors.New("banco fora")
	if _, code := next(r.dial("b1")); code != websocket.StatusTryAgainLater {
		t.Errorf("banco fora: %d", code)
	}
	r.fakes.credErr, r.fakes.serversErr = nil, errors.New("banco fora")
	if _, code := next(r.dial("b1")); code != websocket.StatusTryAgainLater {
		t.Errorf("sem os servidores: %d", code)
	}
	r.fakes.serversErr, r.fakes.botErr = nil, botapp.ErrNotFound
	if _, code := next(r.dial("b1")); code != CloseTokenInvalid {
		t.Errorf("bot apagado: %d", code)
	}
}

func TestReinicioDoServidorFechaCom1012(t *testing.T) {
	r := newRig(t)
	conn := r.connected("b1")
	_, late := r.ticket("b1")
	done := make(chan struct{})
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		r.gateway.Shutdown(ctx)
		close(done)
	}()
	if _, code := next(conn); code != appws.CloseServiceRestart {
		t.Errorf("fechou com %d; quer 1012", code)
	}
	<-done
	again, _, err := websocket.Dial(context.Background(), late.URL+"?ticket="+late.Ticket, nil)
	if err != nil {
		t.Fatal(err)
	}
	if _, code := next(again); code != appws.CloseServiceRestart {
		t.Errorf("chegou no meio do desligamento: %d; quer 1012", code)
	}
}

func TestShutdownNaoEsperaQuemNaoResponde(t *testing.T) {
	r := newRig(t)
	r.connected("b1") // nunca lê o fechamento
	ctx, cancel := context.WithTimeout(context.Background(), 50*time.Millisecond)
	defer cancel()
	start := time.Now()
	r.gateway.Shutdown(ctx)
	if took := time.Since(start); took > 2*time.Second {
		t.Errorf("esperou %s", took)
	}
}

func TestPingESilencio(t *testing.T) {
	r := newRig(t)
	r.gateway.timing.ping, r.gateway.timing.silence = 20*time.Millisecond, 150*time.Millisecond
	conn := r.connected("b1")
	if f, _ := next(conn); f.Type != "ping" {
		t.Errorf("quadro = %+v; quer ping", f)
	}
	for {
		_, code := next(conn)
		if code == 0 {
			continue // mais pings sem resposta
		}
		if code != CloseSilent {
			t.Errorf("mudo fechou com %d; quer %d", code, CloseSilent)
		}
		return
	}
}

func TestQuadrosDemaisFecham(t *testing.T) {
	r := newRig(t)
	conn := r.connected("b1")
	for range framesPerMinute + 1 {
		_ = conn.Write(context.Background(), websocket.MessageText, []byte(`{"type":"pong"}`))
	}
	if _, code := next(conn); code != CloseAbuse {
		t.Errorf("fechou com %d; quer %d", code, CloseAbuse)
	}
	big := r.connected("b2")
	_ = big.Write(context.Background(), websocket.MessageText, make([]byte, maxFrame+1))
	if _, code := next(big); code != websocket.StatusMessageTooBig {
		t.Errorf("quadro gigante: %d", code)
	}
}

func TestConexaoLentaPerdeEOSeqMostra(t *testing.T) {
	c := newConn(nil, "b1", func() {})
	g := New(nil, nil, nil)
	g.conns["b1"] = []*conn{c}
	for range sendQueue + 3 {
		g.Deliver("b1", botevent.NewEvent("x", nil))
	}
	if g.Dropped() != 3 || c.seq.Load() != sendQueue+3 {
		t.Errorf("perdidos = %d, seq = %d", g.Dropped(), c.seq.Load())
	}
}

func TestEnderecoDoGateway(t *testing.T) {
	plain := httptest.NewRequest(http.MethodGet, "http://casa.local/x", nil)
	proxied := httptest.NewRequest(http.MethodGet, "http://casa.local/x", nil)
	proxied.Header.Set("X-Forwarded-Proto", "https")
	for _, tt := range []struct {
		public string
		req    *http.Request
		want   string
	}{
		{"", plain, "ws://casa.local/api/bots/gateway"},
		{"", proxied, "wss://casa.local/api/bots/gateway"},
		{"https://api.ex.com", plain, "wss://api.ex.com/api/bots/gateway"},
		{"http://localhost:8080", proxied, "ws://localhost:8080/api/bots/gateway"},
	} {
		if got := NewHandler(nil, tt.public).socketURL(tt.req); got != tt.want {
			t.Errorf("socketURL(%q) = %q; quer %q", tt.public, got, tt.want)
		}
	}
}

// O aviso de que a credencial caiu se perdeu: a conferência de tempos em tempos acha.
func TestConexaoAbertaConfereACredencial(t *testing.T) {
	r := newRig(t)
	r.gateway.timing.recheck = 20 * time.Millisecond
	conn := r.connected("b1")
	r.fakes.set(errors.New("banco fora"), true)
	time.Sleep(60 * time.Millisecond)
	if !r.gateway.Wants("b1") {
		t.Fatal("banco fora derrubou a conexão")
	}
	r.fakes.set(nil, true)
	if _, code := next(conn); code != CloseTokenInvalid {
		t.Errorf("fechou com %d; quer %d", code, CloseTokenInvalid)
	}
}

func TestReconexaoEmLacoELimitada(t *testing.T) {
	r := newRig(t)
	for range connectsPerMinute {
		_, reply := r.ticket("b1")
		r.gateway.tickets.redeem(reply.Ticket)
	}
	if status, _ := r.ticket("b1"); status != http.StatusTooManyRequests {
		t.Errorf("a 11ª no mesmo minuto = %d; quer 429", status)
	}
}
