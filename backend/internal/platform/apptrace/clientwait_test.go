package apptrace

import (
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
	"testing/synctest"
	"time"

	"gin-quickstart/backend/internal/platform/clientwait"

	"github.com/gin-gonic/gin"
)

type lateBody struct{ sent bool }

func (b *lateBody) Read(p []byte) (int, error) {
	if b.sent {
		return 0, io.EOF
	}
	time.Sleep(time.Minute)
	b.sent = true
	return copy(p, "{}"), nil
}

func (*lateBody) Close() error { return nil }

// Um corpo que levou 1 min para chegar não é uma rota de 1 min, e a consulta
// feita depois dele aparece no começo da sequência, dentro do pedido.
func TestEsperaPeloClienteNaoContaNoPedido(t *testing.T) {
	gin.SetMode(gin.TestMode)
	synctest.Test(t, func(t *testing.T) {
		r := NewRecorder(Config{})
		e := gin.New()
		e.Use(clientwait.Middleware(), r.Middleware())
		e.POST("/envio", func(c *gin.Context) {
			_, _ = io.ReadAll(c.Request.Body)
			end := StartSpan(c.Request.Context(), KindApp, "gravar")
			time.Sleep(20 * time.Millisecond)
			end(nil)
			c.Status(http.StatusNoContent)
		})
		req := httptest.NewRequest(http.MethodPost, "/envio", nil)
		req.Body = &lateBody{}
		e.ServeHTTP(httptest.NewRecorder(), req)

		slowest := r.TakeTraces(1)[0]
		if slowest.TotalMs != 20 || slowest.Spans[0].OffsetMs != 0 {
			t.Errorf("pedido = %v ms com o trecho em %v ms; quer 20 ms e 0", slowest.TotalMs, slowest.Spans[0].OffsetMs)
		}
	})
}
