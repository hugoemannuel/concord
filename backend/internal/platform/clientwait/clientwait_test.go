package clientwait

import (
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
	"testing/synctest"
	"time"

	"github.com/gin-gonic/gin"
)

// slowBody: o corpo chega em pedaços, um por segundo.
type slowBody struct{ left int }

func (b *slowBody) Read(p []byte) (int, error) {
	if b.left == 0 {
		return 0, io.EOF
	}
	time.Sleep(time.Second)
	b.left--
	return copy(p, "x"), nil
}

func (*slowBody) Close() error { return nil }

// slowWriter: o cliente recebe devagar.
type slowWriter struct{ *httptest.ResponseRecorder }

func (w slowWriter) Write(p []byte) (int, error) {
	time.Sleep(2 * time.Second)
	return w.ResponseRecorder.Write(p)
}

func TestTempoDoClienteFicaDeForaDoPedido(t *testing.T) {
	gin.SetMode(gin.TestMode)
	synctest.Test(t, func(t *testing.T) {
		var total, served time.Duration
		e := gin.New()
		e.Use(Middleware(), func(c *gin.Context) {
			start := time.Now()
			c.Next()
			total = time.Since(start)
			served = Served(c, total)
		})
		e.POST("/foto", func(c *gin.Context) {
			data, _ := io.ReadAll(c.Request.Body)
			time.Sleep(50 * time.Millisecond) // o trabalho do servidor
			c.Data(http.StatusOK, "image/png", data)
		})
		w := slowWriter{httptest.NewRecorder()}
		req := httptest.NewRequest(http.MethodPost, "/foto", nil)
		req.Body = &slowBody{left: 3}
		e.ServeHTTP(w, req)

		if w.Code != http.StatusOK || w.Body.String() != "xxx" {
			t.Fatalf("resposta = %d %q; o embrulho não pode mudar nada", w.Code, w.Body)
		}
		if total != 5050*time.Millisecond || served != 50*time.Millisecond {
			t.Errorf("total = %v e do servidor = %v; quer 5,05 s e 50 ms", total, served)
		}
	})
}

func TestSemOMiddlewareNadaMuda(t *testing.T) {
	c, _ := gin.CreateTestContext(httptest.NewRecorder())
	if got := Served(c, time.Second); got != time.Second {
		t.Errorf("sem medir a espera = %v, quer o tempo todo", got)
	}
}
