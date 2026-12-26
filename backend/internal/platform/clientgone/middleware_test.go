package clientgone

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
)

// recorded monta o router como no servidor (quem mede por fora, o recovery e o
// clientgone) e devolve onde fica o status que o log e as métricas leem.
func recorded(handler gin.HandlerFunc) (*gin.Engine, chan int) {
	gin.SetMode(gin.TestMode)
	status := make(chan int, 1)
	r := gin.New()
	r.Use(func(c *gin.Context) {
		c.Next()
		status <- c.Writer.Status()
	})
	r.Use(gin.CustomRecovery(func(c *gin.Context, _ any) { c.AbortWithStatus(http.StatusInternalServerError) }))
	r.Use(Middleware())
	r.GET("/lista", handler)
	return r, status
}

// serve responde um pedido cujo contexto de conexão é ctx.
func serve(ctx context.Context, handler gin.HandlerFunc) int {
	r, status := recorded(handler)
	r.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodGet, "/lista", nil).WithContext(ctx))
	return <-status
}

func gone() context.Context {
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	return ctx
}

func fail(code int) gin.HandlerFunc {
	return func(c *gin.Context) { c.JSON(code, gin.H{"error": "internal"}) }
}

// O caso da produção: o app fecha no meio da consulta, ela volta com
// context.Canceled e o handler responde 500 para ninguém.
func TestClienteQueFechaAConexaoNaoEErroDoServidor(t *testing.T) {
	started := make(chan struct{})
	r, status := recorded(func(c *gin.Context) {
		close(started)
		<-c.Request.Context().Done()
		c.JSON(http.StatusInternalServerError, gin.H{"error": "internal"})
	})
	srv := httptest.NewServer(r)
	defer srv.Close()

	ctx, leave := context.WithCancel(context.Background())
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, srv.URL+"/lista", nil)
	if err != nil {
		t.Fatal(err)
	}
	go func() {
		<-started
		leave()
	}()
	if resp, err := http.DefaultClient.Do(req); err == nil {
		resp.Body.Close()
		t.Fatal("o cliente devia ter desistido")
	}
	select {
	case got := <-status:
		if got != Status {
			t.Errorf("status = %d, quer %d", got, Status)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("o handler não terminou")
	}
}

func TestClienteForaTrocaTodo5xx(t *testing.T) {
	for _, code := range []int{500, 502, 503, 504} {
		if got := serve(gone(), fail(code)); got != Status {
			t.Errorf("%d com o cliente fora = %d, quer %d", code, got, Status)
		}
	}
	abort := func(c *gin.Context) { c.AbortWithStatus(http.StatusServiceUnavailable) }
	if got := serve(gone(), abort); got != Status {
		t.Errorf("AbortWithStatus com o cliente fora = %d, quer %d", got, Status)
	}
}

func TestErroDeVerdadeContinuaErro(t *testing.T) {
	expired, cancel := context.WithDeadline(context.Background(), time.Now().Add(-time.Second))
	defer cancel()
	cases := map[string]struct {
		conn    context.Context
		handler gin.HandlerFunc
	}{
		"erro do banco com o cliente esperando": {context.Background(), fail(500)},
		"prazo da conexão esgotado":             {expired, fail(504)},
		"prazo do próprio handler": {context.Background(), func(c *gin.Context) {
			ctx, cancel := context.WithTimeout(c.Request.Context(), time.Nanosecond)
			defer cancel()
			<-ctx.Done()
			c.JSON(http.StatusInternalServerError, gin.H{"error": ctx.Err().Error()})
		}},
		// Como o lifecycle.Streams no desligamento: quem cancela é o servidor.
		"cancelamento interno": {context.Background(), func(c *gin.Context) {
			ctx, cancel := context.WithCancel(c.Request.Context())
			c.Request = c.Request.WithContext(ctx)
			cancel()
			c.JSON(http.StatusInternalServerError, gin.H{"error": c.Request.Context().Err().Error()})
		}},
	}
	for name, tc := range cases {
		if got := serve(tc.conn, tc.handler); got < 500 {
			t.Errorf("%s = %d, quer 5xx", name, got)
		}
	}
}

// Panic é bug nosso mesmo que ninguém esteja mais esperando a resposta.
func TestPanicComOClienteForaContinua500(t *testing.T) {
	if got := serve(gone(), func(*gin.Context) { panic(errors.New("bug")) }); got != http.StatusInternalServerError {
		t.Errorf("panic com o cliente fora = %d, quer 500", got)
	}
}

func TestOutrosStatusFicamComoEstao(t *testing.T) {
	for _, code := range []int{200, 204, 304, 401, 404, 429} {
		if got := serve(gone(), func(c *gin.Context) { c.Status(code) }); got != code {
			t.Errorf("%d com o cliente fora = %d", code, got)
		}
	}
}

// http.ResponseController (SSE, WebSocket, proxy) chega ao writer de baixo.
func TestWriterContinuaAlcancavel(t *testing.T) {
	r, _ := recorded(func(c *gin.Context) {
		if err := http.NewResponseController(c.Writer).Flush(); err != nil {
			t.Errorf("Flush = %v", err)
		}
		if _, ok := c.Writer.(interface{ Unwrap() http.ResponseWriter }); !ok {
			t.Error("o writer não tem Unwrap")
		}
	})
	r.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodGet, "/lista", nil))
}
