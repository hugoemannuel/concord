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
	return comunicadoCall(t, token, comunicado.Path)
}

func comunicadoCall(t *testing.T, token, path string) int {
	t.Helper()
	t.Setenv("COMUNICADO_TOKEN", token)
	gin.SetMode(gin.TestMode)
	router := gin.New()
	a := &app{ctx: context.Background()}
	a.authMiddleware = func(c *gin.Context) { c.AbortWithStatus(http.StatusUnauthorized) }
	a.wireComunicados()
	a.registerRoutes(router)
	req := httptest.NewRequest(http.MethodPost, path, strings.NewReader(`{}`))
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

// A aba do painel existe com ou sem o token: ela usa a sessão do time, não o
// COMUNICADO_TOKEN (ADR 0098).
func TestComunicadosPainelSemToken(t *testing.T) {
	for _, token := range []string{"", strings.Repeat("a", comunicado.MinTokenLength)} {
		if got := comunicadoCall(t, token, "/api"+comunicado.AdminPath); got != http.StatusUnauthorized {
			t.Fatalf("token %q: status = %d, quer 401 (a rota existe e pede login)", token, got)
		}
	}
}
