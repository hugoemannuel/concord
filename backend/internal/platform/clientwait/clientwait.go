// Package clientwait mede quanto de um pedido foi esperando a internet do
// cliente: o corpo chegando (enviar foto, telemetria) e a resposta grande
// saindo. O Caddy repassa os dois no ritmo da pessoa, então esse tempo não é do
// servidor. Contado como latência, uma foto enviada por 4G lento virava "rota de
// 123 s", e em 30/12/2026 o p95 de POST /api/presence era de 30 s com 30 ms de
// banco (docs/adr/0167).
package clientwait

import (
	"io"
	"net/http"
	"sync/atomic"
	"time"

	"github.com/gin-gonic/gin"
)

const contextKey = "platform/clientwait"

// Waits soma as esperas de um pedido. O zero (e o nil) valem: nada esperado.
type Waits struct{ ns atomic.Int64 }

// Total é quanto já se esperou pelo cliente.
func (w *Waits) Total() time.Duration {
	if w == nil {
		return 0
	}
	return time.Duration(w.ns.Load())
}

func (w *Waits) since(start time.Time) { w.ns.Add(int64(time.Since(start))) }

// Of devolve as esperas do pedido (nil sem o Middleware).
func Of(c *gin.Context) *Waits {
	w, _ := c.Value(contextKey).(*Waits)
	return w
}

// Served é a duração do pedido sem a espera pelo cliente.
func Served(c *gin.Context, total time.Duration) time.Duration {
	return max(0, total-Of(c).Total())
}

// Middleware precisa ficar antes de quem mede a latência.
func Middleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		w := &Waits{}
		c.Set(contextKey, w)
		if c.Request.Body != nil && c.Request.Body != http.NoBody {
			c.Request.Body = &body{ReadCloser: c.Request.Body, waits: w}
		}
		inner := c.Writer
		c.Writer = &writer{ResponseWriter: inner, waits: w}
		// Num panic, o recovery responde pelo writer original.
		defer func() { c.Writer = inner }()
		c.Next()
	}
}

type body struct {
	io.ReadCloser
	waits *Waits
}

func (b *body) Read(p []byte) (int, error) {
	defer b.waits.since(time.Now())
	return b.ReadCloser.Read(p)
}

// writer: escrever só demora quando o que já foi mandado não coube na fila da
// conexão, ou seja, quando o cliente recebe devagar.
type writer struct {
	gin.ResponseWriter
	waits *Waits
}

func (w *writer) Write(p []byte) (int, error) {
	defer w.waits.since(time.Now())
	return w.ResponseWriter.Write(p)
}

func (w *writer) WriteString(s string) (int, error) {
	defer w.waits.since(time.Now())
	return w.ResponseWriter.WriteString(s)
}

// Unwrap: o http.ResponseController acha o writer de baixo.
func (w *writer) Unwrap() http.ResponseWriter { return w.ResponseWriter }
