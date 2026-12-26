// Package clientgone separa o pedido que o cliente abandonou do erro do servidor.
//
// Quem fecha o app no meio do carregamento corta a conexão: o contexto do pedido
// é cancelado, a consulta volta com context.Canceled e cada handler responde 500
// para ninguém. Contado como 5xx, isso suja as métricas, o resumo diário e o
// alerta api_errors (docs/adr/0067, emenda de 2026-12-26).
package clientgone

import (
	"context"
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
)

// Status é o 499 do nginx e do Caddy ("client closed request"). Ninguém o
// recebe: ele existe para o log de pedidos e para as métricas.
const Status = 499

// Middleware troca por 499 a resposta 5xx de quem já foi embora. Fica depois do
// recovery (panic continua 500) e antes de quem deriva o contexto do pedido: só
// conta o cancelamento da conexão. Prazo esgotado e cancelamento feito pelo
// próprio servidor continuam sendo erro.
func Middleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		inner := c.Writer
		c.Writer = &writer{ResponseWriter: inner, conn: c.Request.Context()}
		// Num panic, o recovery responde pelo writer original.
		defer func() { c.Writer = inner }()
		c.Next()
	}
}

type writer struct {
	gin.ResponseWriter
	conn context.Context
}

func (w *writer) WriteHeader(code int) {
	if code >= http.StatusInternalServerError && errors.Is(w.conn.Err(), context.Canceled) {
		code = Status
	}
	w.ResponseWriter.WriteHeader(code)
}

// Unwrap: o http.ResponseController acha o writer de baixo.
func (w *writer) Unwrap() http.ResponseWriter { return w.ResponseWriter }
