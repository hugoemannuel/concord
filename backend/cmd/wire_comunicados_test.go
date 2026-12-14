package main

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/comunicado"

	"github.com/gin-gonic/gin"
)

func comunicadoStatus(t *testing.T, token string) int {
	t.Helper()
	t.Setenv("COMUNICADO_TOKEN", token)
	gin.SetMode(gin.TestMode)
	router := gin.New()
	a := &app{ctx: context.Background()}
	a.wireComunicados()
	a.registerRoutes(router)
	req := httptest.NewRequest(http.MethodPost, comunicado.Path, strings.NewReader(`{}`))
	req.RemoteAddr = "203.0.113.7:443"
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	return rec.Code
}

// Sem COMUNICADO_TOKEN (ou com um fraco) a rota nem existe: quem hospeda a
// própria Salinha não ganha uma porta para mandar DM em nome do bot.
func TestComunicadosSoComToken(t *testing.T) {
	tests := []struct {
		name  string
		token string
		want  int
	}{
		{"sem token", "", http.StatusNotFound},
		{"token fraco", "123456", http.StatusNotFound},
		{"com token: a rota existe e recusa quem vem de fora", strings.Repeat("a", comunicado.MinTokenLength), http.StatusForbidden},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := comunicadoStatus(t, tt.token); got != tt.want {
				t.Fatalf("status = %d, quer %d", got, tt.want)
			}
		})
	}
}
