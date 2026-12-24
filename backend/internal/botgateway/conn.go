package botgateway

import (
	"context"
	"encoding/json"
	"sync/atomic"
	"time"

	appws "gin-quickstart/backend/internal/platform/websocket"

	"github.com/coder/websocket"
)

const (
	// sendQueue: eventos à espera de um bot lento; cheia, ele perde (e vê o furo no seq).
	sendQueue = 256
	writeWait = 10 * time.Second
	// O bot só manda ping e pong: nada grande nem muitos.
	maxFrame        = 4 << 10
	framesPerMinute = 120
)

type conn struct {
	ws     *websocket.Conn
	botID  string
	cancel context.CancelFunc
	send   chan []byte
	// seq do último evento; o perdido também conta.
	seq atomic.Int64
}

func newConn(ws *websocket.Conn, botID string, cancel context.CancelFunc) *conn {
	return &conn{ws: ws, botID: botID, cancel: cancel, send: make(chan []byte, sendQueue)}
}

type outFrame struct {
	Type string          `json:"type"`
	Data json.RawMessage `json:"data,omitempty"`
	Seq  int64           `json:"seq,omitempty"`
}

func frame(typ string, data json.RawMessage, seq int64) []byte {
	raw, _ := json.Marshal(outFrame{Type: typ, Data: data, Seq: seq})
	return raw
}

var (
	pingFrame = frame("ping", nil, 0)
	pongFrame = frame("pong", nil, 0)
)

// event enfileira; false = a conexão está lenta e perdeu este. Deliver é o único
// que chama, uma vez de cada vez, então seq e fila seguem a mesma ordem.
func (c *conn) event(typ string, data json.RawMessage) bool {
	return c.trySend(frame(typ, data, c.seq.Add(1)))
}

func (c *conn) trySend(raw []byte) bool {
	select {
	case c.send <- raw:
		return true
	default:
		return false
	}
}

var closeReasons = map[websocket.StatusCode]string{
	CloseTokenInvalid:             "o token deste bot não vale mais",
	CloseTooMany:                  "este bot já tem 2 conexões",
	CloseSilent:                   "sem resposta aos pings",
	CloseAbuse:                    "quadros demais",
	appws.CloseServiceRestart:     "servidor reiniciando",
	websocket.StatusTryAgainLater: "tente de novo",
	websocket.StatusNormalClosure: "",
}

func (c *conn) close(code websocket.StatusCode) { _ = c.ws.Close(code, closeReasons[code]) }

// write manda o ready, depois os eventos e um ping a cada every.
func (c *conn) write(ctx context.Context, ready []byte, every time.Duration) {
	ticker := time.NewTicker(every)
	defer ticker.Stop()
	next := ready
	for {
		if !c.writeFrame(ctx, next) {
			c.cancel()
			return
		}
		select {
		case <-ctx.Done():
			return
		case next = <-c.send:
		case <-ticker.C:
			next = pingFrame
		}
	}
}

func (c *conn) writeFrame(ctx context.Context, raw []byte) bool {
	ctx, cancel := context.WithTimeout(ctx, writeWait)
	defer cancel()
	return c.ws.Write(ctx, websocket.MessageText, raw) == nil
}

// read fica até a conexão acabar. Qualquer quadro conta como sinal de vida.
func (c *conn) read(ctx context.Context, silence time.Duration) {
	c.ws.SetReadLimit(maxFrame)
	alive := time.AfterFunc(silence, func() { c.close(CloseSilent) })
	defer alive.Stop()
	window, frames := time.Now(), 0
	for {
		_, raw, err := c.ws.Read(ctx)
		if err != nil {
			_ = c.ws.CloseNow()
			return
		}
		alive.Reset(silence)
		if time.Since(window) > time.Minute {
			window, frames = time.Now(), 0
		}
		if frames++; frames > framesPerMinute {
			c.close(CloseAbuse)
			return
		}
		var in struct {
			Type string `json:"type"`
		}
		if json.Unmarshal(raw, &in) == nil && in.Type == "ping" {
			c.trySend(pongFrame)
		}
	}
}
