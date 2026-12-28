package main

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"gin-quickstart/backend/internal/platform/apptrace"

	"github.com/gin-gonic/gin"
)

// O /ws só responde quando a conexão fecha: medido como pedido, virava uma rota
// de horas e estragava o p95 e o "tempo total" da aba Desempenho.
func TestDesempenhoNaoMedeConexaoAberta(t *testing.T) {
	gin.SetMode(gin.TestMode)
	recorder := apptrace.NewRecorder(apptrace.Config{Skip: skipApmTrace})
	router := gin.New()
	router.Use(recorder.Middleware())
	ok := func(c *gin.Context) { c.Status(http.StatusOK) }
	for _, path := range []string{"/ws", "/api/obs/render", "/api/admin/desempenho/resumo", "/api/channels/:id"} {
		router.GET(path, ok)
	}
	for _, path := range []string{"/ws", "/api/obs/render", "/api/admin/desempenho/resumo", "/api/channels/1"} {
		router.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodGet, path, nil))
	}
	got := recorder.TakeMinute(10)
	if got.Total.Requests != 1 || got.Endpoints[0].Route != "GET /api/channels/:id" {
		t.Fatalf("medidos = %+v, quer só GET /api/channels/:id", got.Endpoints)
	}
}
