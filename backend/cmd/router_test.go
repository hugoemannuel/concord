package main

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/platform/clientgone"
	"gin-quickstart/backend/internal/platform/httpmetrics"

	"github.com/gin-gonic/gin"
)

// O app desktop (file://) pede só o começo de um arquivo de texto com Range:
// o preflight do CORS precisa liberar esse cabeçalho.
func TestRouterCORSAllowsRange(t *testing.T) {
	gin.SetMode(gin.TestMode)
	router, _, _ := newRouter(nil)
	router.GET("/api/media/x", func(c *gin.Context) { c.Status(http.StatusOK) })

	req := httptest.NewRequest(http.MethodOptions, "/api/media/x", nil)
	req.Header.Set("Origin", "null")
	req.Header.Set("Access-Control-Request-Method", "GET")
	req.Header.Set("Access-Control-Request-Headers", "range")
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)

	allowed := strings.ToLower(rec.Header().Get("Access-Control-Allow-Headers"))
	if !strings.Contains(allowed, "range") {
		t.Fatalf("status = %d, Allow-Headers = %q", rec.Code, allowed)
	}
}

// Quem fecha o app no meio do carregamento não vira erro do servidor nas
// métricas (o que os alertas leem); o erro com o cliente esperando, sim.
func TestRouterNaoContaPedidoAbandonadoComo5xx(t *testing.T) {
	gin.SetMode(gin.TestMode)
	router, _, _ := newRouter(nil)
	recorder := httpmetrics.New(httpmetrics.Config{ConnectionRoute: "/ws", Skip: skipMetrics})
	router.Use(recorder.Middleware())
	router.GET("/api/friends", func(c *gin.Context) {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "internal"})
	})
	gone, leave := context.WithCancel(context.Background())
	leave()
	for _, ctx := range []context.Context{gone, gone, context.Background()} {
		router.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodGet, "/api/friends", nil).WithContext(ctx))
	}

	if m := recorder.TakeMinute(); m.Requests != 3 || m.Status5xx != 1 || m.Status4xx != 2 {
		t.Errorf("minuto = %d pedidos, %d 5xx, %d 4xx; quer 3, 1 e 2 (%d)", m.Requests, m.Status5xx, m.Status4xx, clientgone.Status)
	}
	if routes := recorder.TakeRoutes(1); len(routes) != 1 || routes[0].Status5xx != 1 || routes[0].Status4xx != 2 {
		t.Errorf("rotas = %+v; quer 1 5xx e 2 4xx", routes)
	}
}
