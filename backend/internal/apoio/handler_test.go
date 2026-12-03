package apoio

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

type fakeSource struct {
	err      error
	view     View
	synced   []string
	gotCents int
	gotID    string
}

func (f *fakeSource) View(context.Context, string) (View, error) { return f.view, f.err }
func (f *fakeSource) Donate(_ context.Context, _ string, cents int) (ChargeView, error) {
	f.gotCents = cents
	return ChargeView{ID: "d1"}, f.err
}
func (f *fakeSource) Charge(_ context.Context, _, id string) (ChargeView, error) {
	f.gotID = id
	return ChargeView{ID: id}, f.err
}
func (f *fakeSource) Sync(_ context.Context, id string) error {
	f.synced = append(f.synced, id)
	return f.err
}

func router(src *fakeSource, _ string) *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	auth := func(c *gin.Context) { c.Set("userID", "ana"); c.Next() }
	Routes(r.Group("/api"), NewHandler(src, abacateSecret), auth)
	return r
}

func do(r *gin.Engine, method, path, body string, headers map[string]string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	return w
}

const abacateSecret = "segredo-do-webhook-da-abacatepay-123"

const abacateBody = `{"id":"log_1","event":"transparent.completed","apiVersion":2,"devMode":true,"data":{"transparent":{"id":"pix_char_1","status":"PAID"}}}`

func TestWebhookAbacateSegredoErrado401(t *testing.T) {
	src := &fakeSource{}
	w := do(router(src, "seg"), http.MethodPost, "/api/apoio/webhook/abacatepay", abacateBody, map[string]string{"X-Webhook-Secret": "errado"})
	if w.Code != http.StatusUnauthorized || len(src.synced) != 0 {
		t.Fatalf("code = %d, synced = %v", w.Code, src.synced)
	}
}

func TestWebhookAbacateChamaSync(t *testing.T) {
	src := &fakeSource{}
	w := do(router(src, "seg"), http.MethodPost, "/api/apoio/webhook/abacatepay", abacateBody, map[string]string{"X-Webhook-Secret": abacateSecret})
	if w.Code != http.StatusOK || len(src.synced) != 1 || src.synced[0] != "pix_char_1" {
		t.Fatalf("code = %d, synced = %v", w.Code, src.synced)
	}
}

func TestWebhookAbacateAceitaSegredoNaQuery(t *testing.T) {
	src := &fakeSource{}
	w := do(router(src, "seg"), http.MethodPost, "/api/apoio/webhook/abacatepay?webhookSecret="+abacateSecret, abacateBody, nil)
	if w.Code != http.StatusOK || len(src.synced) != 1 {
		t.Fatalf("code = %d", w.Code)
	}
}

func TestWebhookAbacateIgnoraOutroEvento(t *testing.T) {
	src := &fakeSource{}
	body := `{"event":"subscription.completed","data":{"transparent":{"id":"pix_char_1"}}}`
	w := do(router(src, "seg"), http.MethodPost, "/api/apoio/webhook/abacatepay", body, map[string]string{"X-Webhook-Secret": abacateSecret})
	if w.Code != http.StatusOK || len(src.synced) != 0 {
		t.Fatalf("code = %d, synced = %v", w.Code, src.synced)
	}
}

func TestWebhookAbacateErroDoSyncDa500(t *testing.T) {
	src := &fakeSource{err: errors.New("fora")}
	w := do(router(src, "seg"), http.MethodPost, "/api/apoio/webhook/abacatepay", abacateBody, map[string]string{"X-Webhook-Secret": abacateSecret})
	if w.Code != http.StatusInternalServerError {
		t.Fatalf("code = %d", w.Code)
	}
}

func TestWebhookSemSegredo503(t *testing.T) {
	src := &fakeSource{}
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(src, ""), func(c *gin.Context) { c.Next() })
	w := do(r, http.MethodPost, "/api/apoio/webhook/abacatepay", abacateBody, map[string]string{"X-Webhook-Secret": ""})
	if w.Code != http.StatusServiceUnavailable || len(src.synced) != 0 {
		t.Fatalf("code = %d", w.Code)
	}
}

func TestWebhookDoMercadoPagoNaoExisteMais(t *testing.T) {
	w := do(router(&fakeSource{}, "seg"), http.MethodPost, "/api/apoio/webhook/mercadopago", "{}", nil)
	if w.Code != http.StatusNotFound {
		t.Fatalf("code = %d", w.Code)
	}
}

func TestDoacaoMandaValor(t *testing.T) {
	src := &fakeSource{}
	w := do(router(src, "seg"), http.MethodPost, "/api/apoio/doacoes", `{"amount_cents":2500}`, nil)
	if w.Code != http.StatusCreated || src.gotCents != 2500 {
		t.Fatalf("code = %d, cents = %d", w.Code, src.gotCents)
	}
}

func TestDoacaoDeOutroDa404(t *testing.T) {
	src := &fakeSource{err: ErrNotFound}
	w := do(router(src, "seg"), http.MethodGet, "/api/apoio/doacoes/d9", "", nil)
	if w.Code != http.StatusNotFound || src.gotID != "d9" {
		t.Fatalf("code = %d", w.Code)
	}
}

func TestErrosViramCodigos(t *testing.T) {
	cases := map[error]int{
		ErrDisabled: 404, ErrClosed: 409, ErrInvalidAmount: 400, ErrNotEligible: 403, ErrTooManyPending: 429, errors.New("x"): 500,
	}
	for err, code := range cases {
		w := do(router(&fakeSource{err: err}, "seg"), http.MethodPost, "/api/apoio/doacoes", `{"amount_cents":2500}`, nil)
		if w.Code != code {
			t.Errorf("%v: code = %d, want %d", err, w.Code, code)
		}
	}
}

func TestViewDevolve200(t *testing.T) {
	src := &fakeSource{view: View{Closed: true, Top: []RankEntry{{UserID: "ana", Position: 1}}}}
	w := do(router(src, ""), http.MethodGet, "/api/apoio", "", nil)
	if w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"closed":true`) {
		t.Fatalf("code = %d, body = %s", w.Code, w.Body)
	}
}
