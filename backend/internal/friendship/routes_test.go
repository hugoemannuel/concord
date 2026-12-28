package friendship

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

// Sem limite, uma conta nova pediria amizade a todo mundo do servidor oficial.
func TestPedidosDeAmizadeTemLimitePorPessoa(t *testing.T) {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	FriendRoutes(router.Group(""), &Handler{}, func(c *gin.Context) { c.Set("userID", c.GetHeader("X-User")) })
	ask := func(who string) int {
		req := httptest.NewRequest(http.MethodPost, "/friends/request", strings.NewReader("{"))
		req.Header.Set("X-User", who)
		res := httptest.NewRecorder()
		router.ServeHTTP(res, req)
		return res.Code
	}
	for i := range requestsPerHour {
		if code := ask("ana"); code != http.StatusBadRequest {
			t.Fatalf("pedido %d: %d", i+1, code)
		}
	}
	if code := ask("ana"); code != http.StatusTooManyRequests {
		t.Errorf("pedido além do limite: %d", code)
	}
	if code := ask("bia"); code != http.StatusBadRequest {
		t.Errorf("o limite de uma pessoa pegou outra: %d", code)
	}
}
