package main

import (
	"context"
	"encoding/base64"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"sync"
	"testing"
	"time"

	"gin-quickstart/backend/internal/creditos"
	"gin-quickstart/backend/internal/platform/stripe"
)

// stripeAPI: um Stripe falso que guarda os pedidos e responde por caminho
// (o prefixo mais longo); "{base}" no corpo vira o endereço dele (a imagem
// do QR mora no mesmo servidor falso).
type stripeAPI struct {
	srv    *httptest.Server
	mu     sync.Mutex
	routes map[string]string
	status map[string]int
	calls  []string
	forms  map[string]url.Values
}

func newStripeAPI(t *testing.T, routes map[string]string) *stripeAPI {
	t.Helper()
	a := &stripeAPI{routes: routes, status: map[string]int{}, forms: map[string]url.Values{}}
	a.srv = httptest.NewServer(http.HandlerFunc(a.serve))
	t.Cleanup(a.srv.Close)
	return a
}

func (a *stripeAPI) serve(w http.ResponseWriter, r *http.Request) {
	_ = r.ParseForm()
	a.mu.Lock()
	defer a.mu.Unlock()
	a.calls = append(a.calls, r.Method+" "+r.URL.Path)
	a.forms[r.URL.Path] = r.PostForm
	best := ""
	for prefix := range a.routes {
		if strings.HasPrefix(r.URL.Path, prefix) && len(prefix) > len(best) {
			best = prefix
		}
	}
	if best == "" {
		w.WriteHeader(http.StatusNotFound)
		return
	}
	if code := a.status[best]; code != 0 {
		w.WriteHeader(code)
	}
	_, _ = w.Write([]byte(strings.ReplaceAll(a.routes[best], "{base}", a.srv.URL)))
}

func (a *stripeAPI) client() *stripe.Client {
	return stripe.NewWithBase("sk_test_x", a.srv.URL, a.srv.Client())
}

func (a *stripeAPI) called(call string) bool {
	a.mu.Lock()
	defer a.mu.Unlock()
	for _, c := range a.calls {
		if c == call {
			return true
		}
	}
	return false
}

const qrPNG = "\x89PNG\r\n\x1a\nqr"

func pixIntent(status, extra string) string {
	return `{"id":"pi_1","status":"` + status + `","amount":1000,"currency":"brl","metadata":{"recarga_id":"r1"}` + extra + `}`
}

const pixAction = `,"next_action":{"type":"pix_display_qr_code","pix_display_qr_code":{"data":"000201pix","expires_at":1796492774,
	"hosted_instructions_url":"https://payments.stripe.com/qr/instructions/abc","image_url_png":"{base}/qr/test_abc.png"}}`

func TestPixCreateChargeEntregaOQRComoDataURL(t *testing.T) {
	api := newStripeAPI(t, map[string]string{"/v1/payment_intents": pixIntent("requires_action", pixAction), "/qr/": qrPNG})
	p := pixProvider{client: api.client()}
	ch, err := p.CreateCharge(context.Background(), creditos.ChargeRequest{TopUpID: "r1", AmountCents: 1000, ExpiresAt: time.Now().Add(31 * time.Minute)})
	if err != nil {
		t.Fatal(err)
	}
	wantQR := "data:image/png;base64," + base64.StdEncoding.EncodeToString([]byte(qrPNG))
	if ch.Ref != "pi_1" || ch.URL != "https://payments.stripe.com/qr/instructions/abc" || !ch.ExpiresAt.Equal(time.Unix(1796492774, 0)) ||
		ch.Pix == nil || ch.Pix.Code != "000201pix" || ch.Pix.QR != wantQR || ch.Pay != nil {
		t.Fatalf("cobrança = %+v (pix %+v)", ch, ch.Pix)
	}
	form := api.forms["/v1/payment_intents"]
	if form.Get("payment_method_options[pix][expires_after_seconds]") != "1800" || form.Get("description") != creditosProductName || form.Get("metadata[recarga_id]") != "r1" {
		t.Fatalf("formulário = %v", form)
	}
}

// Sem a imagem, o Pix segue com o código e o link (o QR fica vazio).
func TestPixSemImagemSegueComOCodigo(t *testing.T) {
	api := newStripeAPI(t, map[string]string{"/v1/payment_intents": pixIntent("requires_action", pixAction), "/qr/": "não é png"})
	ch, err := pixProvider{client: api.client()}.CreateCharge(context.Background(), creditos.ChargeRequest{TopUpID: "r1", AmountCents: 1000})
	if err != nil || ch.Pix == nil || ch.Pix.Code != "000201pix" || ch.Pix.QR != "" {
		t.Fatalf("cobrança = %+v, %v", ch, err)
	}
}

func TestPixSemQRNaRespostaFalha(t *testing.T) {
	api := newStripeAPI(t, map[string]string{"/v1/payment_intents": pixIntent("requires_payment_method", "")})
	if _, err := (pixProvider{client: api.client()}).CreateCharge(context.Background(), creditos.ChargeRequest{TopUpID: "r1", AmountCents: 1000}); err == nil {
		t.Fatal("sem o QR do Pix a criação devia falhar")
	}
}

func TestPixStatus(t *testing.T) {
	casos := []struct {
		status, errCode string
		want            creditos.Status
	}{
		{"succeeded", "", creditos.StatusPaid},
		{"requires_action", "", creditos.StatusPending},
		{"processing", "", creditos.StatusPending},
		{"canceled", "", creditos.StatusExpired},
		{"expired", "", creditos.StatusExpired},
		{"requires_payment_method", "payment_intent_payment_attempt_expired", creditos.StatusExpired},
		{"requires_payment_method", "payment_intent_payment_attempt_failed", creditos.StatusFailed},
		{"requires_payment_method", "", creditos.StatusFailed},
	}
	for _, c := range casos {
		extra := ""
		if c.errCode != "" {
			extra = `,"last_payment_error":{"code":"` + c.errCode + `"}`
		}
		api := newStripeAPI(t, map[string]string{"/v1/payment_intents": pixIntent(c.status, extra), "/v1/refunds": emptyList, "/v1/disputes": emptyList})
		st, err := pixProvider{client: api.client()}.GetCharge(context.Background(), "pi_1")
		if err != nil || st.Status != c.want {
			t.Errorf("%s/%s = %q, %v; quer %q", c.status, c.errCode, st.Status, err, c.want)
		}
	}
}

func TestPixGetChargePagoComEstornoEDisputa(t *testing.T) {
	api := newStripeAPI(t, map[string]string{
		"/v1/payment_intents": pixIntent("succeeded", `,"latest_charge":{"id":"py_1","created":1790000000,"payment_method_details":{"type":"pix"}}`),
		"/v1/refunds":         `{"data":[{"id":"re_1","status":"succeeded","amount":400}]}`,
		"/v1/disputes":        `{"data":[{"id":"dp_1","status":"needs_response","amount":1000}]}`,
	})
	st, err := pixProvider{client: api.client()}.GetCharge(context.Background(), "pi_1")
	if err != nil {
		t.Fatal(err)
	}
	if st.TopUpID != "r1" || st.AmountCents != 1000 || st.Currency != "brl" || st.PaymentRef != "pi_1" || st.Method != "pix" ||
		st.PaidAt == nil || !st.PaidAt.Equal(time.Unix(1790000000, 0)) {
		t.Fatalf("estado = %+v", st)
	}
	if len(st.Refunds) != 1 || st.Refunds[0] != (creditos.Refund{Ref: "re_1", Cents: 400, State: creditos.RefundDone}) || st.Dispute == nil || st.Dispute.Ref != "dp_1" {
		t.Fatalf("estornos %+v, disputa %+v", st.Refunds, st.Dispute)
	}
}

func TestCancelarNoStripe(t *testing.T) {
	api := newStripeAPI(t, map[string]string{"/v1/payment_intents/pi_1/cancel": `{"id":"pi_1","status":"canceled"}`, "/v1/checkout/sessions/cs_1/expire": `{"id":"cs_1","status":"expired"}`})
	if err := (pixProvider{client: api.client()}).CancelCharge(context.Background(), "pi_1"); err != nil || !api.called("POST /v1/payment_intents/pi_1/cancel") {
		t.Fatalf("PaymentIntent: %v, %v", err, api.calls)
	}
	if err := (stripeProvider{client: api.client()}).CancelCharge(context.Background(), "cs_1"); err != nil || !api.called("POST /v1/checkout/sessions/cs_1/expire") {
		t.Fatalf("sessão: %v, %v", err, api.calls)
	}
	var _ creditos.Canceler = pixProvider{}
	var _ creditos.Canceler = stripeProvider{}
	if _, ok := any(nowProvider{}).(creditos.Canceler); ok {
		t.Fatal("a NOWPayments não cancela na API")
	}
}

func TestCartaoRestringeAPagina(t *testing.T) {
	api := newStripeAPI(t, map[string]string{"/v1/checkout/sessions": session("open", "unpaid", "requires_payment_method")})
	p := stripeProvider{client: api.client()}
	if _, err := p.CreateCharge(context.Background(), creditos.ChargeRequest{TopUpID: "r1", AmountCents: 1000, Method: creditos.MethodCard}); err != nil {
		t.Fatal(err)
	}
	form := api.forms["/v1/checkout/sessions"]
	if form.Get("allowed_payment_method_types[0]") != "card" || form.Has("payment_method_options[pix][expires_after_seconds]") {
		t.Fatalf("cartão: %v", form)
	}
	if _, err := p.CreateCharge(context.Background(), creditos.ChargeRequest{TopUpID: "r2", AmountCents: 1000}); err != nil {
		t.Fatal(err)
	}
	form = api.forms["/v1/checkout/sessions"]
	if form.Has("allowed_payment_method_types[0]") || form.Get("payment_method_options[pix][expires_after_seconds]") != "1800" {
		t.Fatalf("página antiga (Pix e cartão): %v", form)
	}
}

func TestCreditosProvidersComPixNoApp(t *testing.T) {
	providers, _ := creditosProviders("sk_test_x", "", "")
	if _, ok := providers[creditos.ProviderStripePix].(pixProvider); !ok || len(providers) != 2 {
		t.Fatalf("com STRIPE_SECRET_KEY devia ter o Pix no app: %v", providers)
	}
}
