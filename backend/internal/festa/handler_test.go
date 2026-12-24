package festa

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

func hit(s *Service, method, path string, guest bool) (int, map[string]any) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(s), func(c *gin.Context) {
		c.Set("userID", "eu")
		c.Set("guest", guest)
	})
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(method, path, nil))
	var body map[string]any
	json.Unmarshal(w.Body.Bytes(), &body)
	return w.Code, body
}

func TestRotas(t *testing.T) {
	s, st := serviceAt("2026-12-25T15:00:00Z")
	code, body := hit(s, http.MethodGet, "/api/festas", false)
	list, _ := body["festas"].([]any)
	if code != 200 || len(list) != 2 || body["now"] != "2026-12-25T15:00:00Z" {
		t.Fatalf("lista = %d %v", code, body)
	}
	for _, k := range []string{"id", "kind", "starts_at", "ends_at", "seen"} {
		if _, ok := list[0].(map[string]any)[k]; !ok {
			t.Fatalf("festa sem %q: %v", k, list[0])
		}
	}
	if code, body = hit(s, http.MethodPost, "/api/festas/natal-2026/vista", false); code != 200 || body["first"] != true {
		t.Fatalf("vista = %d %v", code, body)
	}
	if code, body = hit(s, http.MethodPost, "/api/festas/ano-novo-2027/vista", false); code != 409 || body["code"] != "closed" {
		t.Fatalf("cedo = %d %v", code, body)
	}
	if code, body = hit(s, http.MethodPost, "/api/festas/outra/vista", false); code != 404 || body["code"] != "not_found" {
		t.Fatalf("inexistente = %d %v", code, body)
	}
	if code, body = hit(s, http.MethodGet, "/api/festas", true); code != 403 || body["code"] != "not_eligible" {
		t.Fatalf("visitante = %d %v", code, body)
	}
	st.err = errors.New("senha do banco")
	if code, body = hit(s, http.MethodGet, "/api/festas", false); code != 500 || body["error"] != "erro interno" {
		t.Fatalf("banco fora = %d %v", code, body)
	}
}
