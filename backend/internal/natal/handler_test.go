package natal

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

// newHTTP: as rotas com um login de mentira (X-User; X-Guest marca visitante,
// como o memberOrGuest).
func newHTTP(r *rig) http.Handler {
	gin.SetMode(gin.TestMode)
	e := gin.New()
	Routes(e.Group("/api"), NewHandler(r.s), func(c *gin.Context) {
		c.Set("userID", c.GetHeader("X-User"))
		c.Set("guest", c.GetHeader("X-Guest") == "1")
	})
	return e
}

func call(h http.Handler, user, method, path string, guest bool) (int, map[string]any) {
	w := httptest.NewRecorder()
	req := httptest.NewRequest(method, path, nil)
	req.Header.Set("X-User", user)
	if guest {
		req.Header.Set("X-Guest", "1")
	}
	h.ServeHTTP(w, req)
	var out map[string]any
	json.Unmarshal(w.Body.Bytes(), &out)
	return w.Code, out
}

func TestHandlerFlow(t *testing.T) {
	r := newRig()
	r.rand.next = []int{500, 0, 7} // um raro
	h := newHTTP(r)

	code, st := call(h, "ana", http.MethodGet, "/api/natal/presentes", false)
	boost, _ := st["boost"].(map[string]any)
	if code != 200 || st["total"] != float64(0) || st["open"] != true || boost["percent"] != float64(100) || boost["earned"] != false || boost["active"] != false {
		t.Fatalf("GET = %d %v", code, st)
	}
	code, leva := call(h, "ana", http.MethodPost, "/api/natal/presentes/leva", false)
	gifts, _ := leva["gifts"].([]any)
	if code != 200 || leva["santa"] != false || len(gifts) != 1 {
		t.Fatalf("leva = %d %v", code, leva)
	}
	gift := gifts[0].(map[string]any)
	if gift["kind"] != KindRaro || gift["id"] == "" {
		t.Fatalf("presente = %v", gift)
	}
	code, got := call(h, "ana", http.MethodPost, "/api/natal/presentes/"+gift["id"].(string)+"/pegar", false)
	if code != 200 || got["gained"] != float64(3) || got["total"] != float64(3) {
		t.Fatalf("pegar = %d %v", code, got)
	}
	code, out := call(h, "ana", http.MethodPost, "/api/natal/presentes/"+gift["id"].(string)+"/pegar", false)
	if code != 404 || out["code"] != "not_found" {
		t.Fatalf("pegar de novo = %d %v", code, out)
	}
	code, out = call(h, "ana", http.MethodPost, "/api/natal/presentes/leva", false)
	if code != 429 || out["code"] != "too_soon" || out["retry_in"] != float64(110) {
		t.Fatalf("leva cedo = %d %v", code, out)
	}
}

func TestHandlerErrors(t *testing.T) {
	r := newRig()
	r.store.notReal["bot"] = true
	h := newHTTP(r)
	for _, path := range []string{"/api/natal/presentes/leva", "/api/natal/presentes/x/pegar"} {
		if code, out := call(h, "bot", http.MethodPost, path, false); code != 403 || out["code"] != "not_eligible" {
			t.Errorf("bot %s = %d %v", path, code, out)
		}
		if code, out := call(h, "visita", http.MethodPost, path, true); code != 403 || out["code"] != "not_eligible" {
			t.Errorf("visitante %s = %d %v", path, code, out)
		}
	}
	if code, out := call(h, "visita", http.MethodGet, "/api/natal/presentes", true); code != 403 || out["code"] != "not_eligible" {
		t.Errorf("visitante GET = %d %v", code, out)
	}
	r.clock.set(brt(2027, 1, 6, 0, 0))
	if code, out := call(h, "ana", http.MethodPost, "/api/natal/presentes/leva", false); code != 409 || out["code"] != "closed" {
		t.Errorf("fora da temporada = %d %v", code, out)
	}
	r.store.fail = true
	if code, _ := call(h, "ana", http.MethodGet, "/api/natal/presentes", false); code != 500 {
		t.Errorf("banco fora = %d", code)
	}
}
