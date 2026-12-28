package websocket

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

// countingViewers conta quantas vezes o banco seria consultado.
type countingViewers struct {
	fakeViewers
	asked *int
}

func (v countingViewers) PresenceAudience(ctx context.Context, id string) ([]string, error) {
	*v.asked++
	return v.fakeViewers.PresenceAudience(ctx, id)
}

func askPresence(t *testing.T, h *Hub, method, target, body string) (int, map[string]string) {
	t.Helper()
	gin.SetMode(gin.TestMode)
	router := gin.New()
	handler := &Handler{hub: h}
	as := func(c *gin.Context) { c.Set("userID", "bia") }
	router.GET("/presence", as, handler.Presence)
	router.POST("/presence", as, handler.Presence)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, httptest.NewRequest(method, target, strings.NewReader(body)))
	var got map[string]string
	_ = json.Unmarshal(rec.Body.Bytes(), &got)
	return rec.Code, got
}

func TestPresencaDeUmServidorGrandeNumPedidoSo(t *testing.T) {
	h, _, _ := anaEBia(t)
	asked := 0
	h.SetPresenceAudience(countingViewers{fakeViewers{"bia": {"ana"}}, &asked})
	h.Register(newTestClient(h, "ana"))
	asked = 0 // só o que o pedido consulta

	ids := make([]string, 900)
	for i := range ids {
		ids[i] = "alguem"
	}
	ids[899] = "ana"
	body, _ := json.Marshal(map[string][]string{"ids": ids})
	code, got := askPresence(t, h, http.MethodPost, "/presence", string(body))
	if code != http.StatusOK || got["ana"] != "online" || got["alguem"] != "offline" {
		t.Fatalf("resposta = %d %v", code, got)
	}
	if asked != 1 {
		t.Errorf("consultou quem a pessoa vê %d vezes; quer 1", asked)
	}
}

func TestPresencaRecusaPedidoSemIds(t *testing.T) {
	h, _, _ := anaEBia(t)
	for _, c := range []struct{ method, target, body string }{
		{http.MethodGet, "/presence", ""},
		{http.MethodPost, "/presence", `{"ids":[]}`},
		{http.MethodPost, "/presence", `oi`},
		{http.MethodPost, "/presence", `{"ids":["` + strings.Repeat("a", maxAskedIDsBody) + `"]}`},
	} {
		if code, _ := askPresence(t, h, c.method, c.target, c.body); code != http.StatusBadRequest {
			t.Errorf("%s %s = %d; quer 400", c.method, c.target, code)
		}
	}
	if code, got := askPresence(t, h, http.MethodGet, "/presence?ids=bia", ""); code != http.StatusOK || len(got) != 1 {
		t.Errorf("GET = %d %v", code, got)
	}
}
