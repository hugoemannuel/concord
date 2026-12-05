package creditos

import (
	"context"
	"net/http"
	"testing"

	"github.com/gin-gonic/gin"
)

func (f *fakeSource) CancelTopUp(_ context.Context, userID, id string) (TopUp, error) {
	f.gotUser, f.gotID = userID, id
	return f.topUp, f.err
}

func (f *fakeSource) SyncByPaymentIntent(_ context.Context, id string) error {
	f.intentOf = append(f.intentOf, id)
	return f.syncErr
}

func TestRotaDeCancelar(t *testing.T) {
	src := &fakeSource{topUp: TopUp{ID: "r1", Provider: ProviderStripePix, Method: MethodPix, AmountCents: 1000, Status: StatusExpired, Reason: ReasonCanceled}}
	r := newRouter(src, "", "")
	w := do(r, http.MethodPost, "/api/creditos/recargas/r1/cancelar", "", nil)
	if w.Code != http.StatusOK || src.gotID != "r1" || src.gotUser != "u1" {
		t.Fatalf("cancelar: %d %s", w.Code, w.Body.String())
	}
	if body := decode(t, w); body["status"] != "expired" || body["reason"] != "canceled" || body["method"] != "pix" {
		t.Fatalf("corpo = %v", body)
	}
	src.err = ErrNotFound
	if w := do(r, http.MethodPost, "/api/creditos/recargas/r2/cancelar", "", nil); w.Code != http.StatusNotFound || decode(t, w)["code"] != "not_found" {
		t.Fatalf("de outra pessoa: %d %s", w.Code, w.Body.String())
	}
}

func TestCancelarExigeLoginEPrevia(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(&fakeSource{}, "", ""), func(c *gin.Context) { c.AbortWithStatus(http.StatusUnauthorized) })
	if w := do(r, http.MethodPost, "/api/creditos/recargas/r1/cancelar", "", nil); w.Code != http.StatusUnauthorized {
		t.Fatalf("sem login: %d", w.Code)
	}
	e, _, _, c := previaEnv(t)
	r = gin.New()
	Routes(r.Group("/api"), NewHandler(e.svc, "", ""), func(ctx *gin.Context) { ctx.Set("userID", c); ctx.Next() })
	if w := do(r, http.MethodPost, "/api/creditos/recargas/r1/cancelar", "", nil); w.Code != http.StatusNotFound || decode(t, w)["code"] != "disabled" {
		t.Fatalf("fora da prévia: %d %s", w.Code, w.Body.String())
	}
}

func TestWebhookDoStripeComPaymentIntent(t *testing.T) {
	const path = "/api/creditos/webhook/stripe"
	src := &fakeSource{}
	r := newRouter(src, stripeSecret, "")
	for _, typ := range []string{"payment_intent.succeeded", "payment_intent.payment_failed", "payment_intent.canceled"} {
		ev := stripeEvent(typ, `{"id":"pi_9","object":"payment_intent"}`)
		if w := do(r, http.MethodPost, path, ev, stripeHeader(ev)); w.Code != http.StatusOK {
			t.Fatalf("%s: %d", typ, w.Code)
		}
	}
	if len(src.intentOf) != 3 || src.intentOf[0] != "pi_9" || len(src.paymentOf)+len(src.providerOf) != 0 {
		t.Fatalf("syncs = %v / %v / %v", src.intentOf, src.paymentOf, src.providerOf)
	}
}
