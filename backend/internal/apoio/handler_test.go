package apoio

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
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

func router(src *fakeSource, secret string) *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	auth := func(c *gin.Context) { c.Set("userID", "ana"); c.Next() }
	Routes(r.Group("/api"), NewHandler(src, secret), auth)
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

func signed(secret, id string) map[string]string {
	m := hmac.New(sha256.New, []byte(secret))
	m.Write([]byte("id:" + strings.ToLower(id) + ";request-id:req-1;ts:123;"))
	return map[string]string{"x-signature": "ts=123,v1=" + hex.EncodeToString(m.Sum(nil)), "x-request-id": "req-1"}
}

const orderBody = `{"action":"order.processed","type":"order","data":{"id":"ORD01ABC"}}`

func TestWebhookAssinaturaInvalida401(t *testing.T) {
	src := &fakeSource{}
	w := do(router(src, "seg"), http.MethodPost, "/api/apoio/webhook/mercadopago?data.id=ORD01ABC&type=order", orderBody, signed("outro", "ORD01ABC"))
	if w.Code != http.StatusUnauthorized || len(src.synced) != 0 {
		t.Fatalf("code = %d, synced = %v", w.Code, src.synced)
	}
}

func TestWebhookIgnoraNaoOrder(t *testing.T) {
	src := &fakeSource{}
	w := do(router(src, "seg"), http.MethodPost, "/api/apoio/webhook/mercadopago?data.id=123&type=payment", `{"type":"payment","data":{"id":"123"}}`, nil)
	if w.Code != http.StatusOK || len(src.synced) != 0 {
		t.Fatalf("code = %d, synced = %v", w.Code, src.synced)
	}
}

func TestWebhookChamaSync(t *testing.T) {
	src := &fakeSource{}
	w := do(router(src, "seg"), http.MethodPost, "/api/apoio/webhook/mercadopago?data.id=ORD01ABC&type=order", orderBody, signed("seg", "ORD01ABC"))
	if w.Code != http.StatusOK || len(src.synced) != 1 || src.synced[0] != "ORD01ABC" {
		t.Fatalf("code = %d, synced = %v", w.Code, src.synced)
	}
}

func TestWebhookLeIdDoCorpoSemQuery(t *testing.T) {
	src := &fakeSource{}
	w := do(router(src, "seg"), http.MethodPost, "/api/apoio/webhook/mercadopago", orderBody, signed("seg", "ORD01ABC"))
	if w.Code != http.StatusOK || len(src.synced) != 1 {
		t.Fatalf("code = %d, synced = %v", w.Code, src.synced)
	}
}

func TestWebhookErroDoSyncDa500(t *testing.T) {
	src := &fakeSource{err: errors.New("mp fora")}
	w := do(router(src, "seg"), http.MethodPost, "/api/apoio/webhook/mercadopago?data.id=ORD01ABC&type=order", orderBody, signed("seg", "ORD01ABC"))
	if w.Code != http.StatusInternalServerError {
		t.Fatalf("code = %d", w.Code)
	}
}

func TestWebhookSemSegredo503(t *testing.T) {
	src := &fakeSource{}
	w := do(router(src, ""), http.MethodPost, "/api/apoio/webhook/mercadopago?data.id=ORD01ABC&type=order", orderBody, signed("", "ORD01ABC"))
	if w.Code != http.StatusServiceUnavailable || len(src.synced) != 0 {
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
