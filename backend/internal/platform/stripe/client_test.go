package stripe

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"
)

const testKey = "sk_test_segredo"

type captured struct {
	method, path, query, idem, version, user, pass string
	basic                                          bool
	form                                           url.Values
}

func fakeStripe(t *testing.T, status int, body string) (*Client, *captured) {
	t.Helper()
	got := &captured{}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		got.method, got.path, got.query = r.Method, r.URL.Path, r.URL.RawQuery
		got.idem, got.version = r.Header.Get("Idempotency-Key"), r.Header.Get("Stripe-Version")
		got.user, got.pass, got.basic = r.BasicAuth()
		raw, _ := io.ReadAll(r.Body)
		got.form, _ = url.ParseQuery(string(raw))
		w.WriteHeader(status)
		_, _ = w.Write([]byte(body))
	}))
	t.Cleanup(srv.Close)
	return NewWithBase(testKey, srv.URL, srv.Client()), got
}

func TestCreateSessionMandaOFormularioCerto(t *testing.T) {
	c, got := fakeStripe(t, 200, `{"id":"cs_1","url":"https://checkout.stripe.com/c/pay/cs_1","status":"open","payment_status":"unpaid","currency":"brl","amount_total":1000,"expires_at":1800000000,"client_reference_id":"r1","payment_intent":null}`)
	exp := time.Unix(1800000000, 0)
	s, err := c.CreateSession(context.Background(), SessionRequest{
		TopUpID: "r1", AmountCents: 1000, ProductName: "Créditos Salinha", ExpiresAt: exp,
		PixExpiresSeconds: 1800, SuccessURL: "https://app/creditos/retorno?recarga=r1", CancelURL: "https://app/creditos/retorno?cancelada=1",
	})
	if err != nil {
		t.Fatal(err)
	}
	if s.ID != "cs_1" || s.URL != "https://checkout.stripe.com/c/pay/cs_1" || !s.ExpiresAt.Equal(exp) || s.PaymentIntent != nil {
		t.Fatalf("sessão = %+v", s)
	}
	if got.method != http.MethodPost || got.path != "/v1/checkout/sessions" || got.idem != "r1" || got.version != APIVersion {
		t.Fatalf("pedido = %+v", got)
	}
	if !got.basic || got.user != testKey || got.pass != "" {
		t.Fatalf("auth = %q %q %v", got.user, got.pass, got.basic)
	}
	want := map[string]string{
		"mode":                                               "payment",
		"line_items[0][quantity]":                            "1",
		"line_items[0][price_data][currency]":                "brl",
		"line_items[0][price_data][unit_amount]":             "1000",
		"line_items[0][price_data][product_data][name]":      "Créditos Salinha",
		"client_reference_id":                                "r1",
		"metadata[recarga_id]":                               "r1",
		"payment_intent_data[metadata][recarga_id]":          "r1",
		"expires_at":                                         "1800000000",
		"payment_method_options[pix][expires_after_seconds]": "1800",
		"success_url":                                        "https://app/creditos/retorno?recarga=r1",
		"cancel_url":                                         "https://app/creditos/retorno?cancelada=1",
	}
	for k, v := range want {
		if got.form.Get(k) != v {
			t.Errorf("%s = %q, quer %q", k, got.form.Get(k), v)
		}
	}
	if len(got.form) != len(want) {
		t.Errorf("campos a mais: %v", got.form)
	}
}

func TestGetSessionLeOPagamentoExpandido(t *testing.T) {
	c, got := fakeStripe(t, 200, `{"id":"cs_1","url":null,"status":"complete","payment_status":"paid","currency":"brl","amount_total":2500,
		"expires_at":1800000000,"client_reference_id":"r1",
		"payment_intent":{"id":"pi_1","status":"succeeded","latest_charge":{"id":"ch_1","created":1790000000,"payment_method_details":{"type":"pix"}}}}`)
	s, err := c.GetSession(context.Background(), "cs_1")
	if err != nil {
		t.Fatal(err)
	}
	if got.method != http.MethodGet || got.path != "/v1/checkout/sessions/cs_1" || got.query != "expand%5B%5D=payment_intent.latest_charge" {
		t.Fatalf("pedido = %+v", got)
	}
	if s.Status != "complete" || s.PaymentStatus != "paid" || s.Currency != "brl" || s.AmountTotal != 2500 || s.ClientReferenceID != "r1" {
		t.Fatalf("sessão = %+v", s)
	}
	pi := s.PaymentIntent
	if pi == nil || pi.ID != "pi_1" || pi.Status != "succeeded" || pi.Charge == nil || pi.Charge.ID != "ch_1" || pi.Charge.Method != "pix" || !pi.Charge.Created.Equal(time.Unix(1790000000, 0)) {
		t.Fatalf("pagamento = %+v", pi)
	}
}

func TestGetSessionComPagamentoSemExpandir(t *testing.T) {
	c, _ := fakeStripe(t, 200, `{"id":"cs_1","status":"open","payment_status":"unpaid","payment_intent":"pi_2"}`)
	s, err := c.GetSession(context.Background(), "cs_1")
	if err != nil || s.PaymentIntent == nil || s.PaymentIntent.ID != "pi_2" || s.PaymentIntent.Charge != nil {
		t.Fatalf("sessão = %+v, %v", s, err)
	}
}

func TestErroTrazAMensagemENaoAChave(t *testing.T) {
	c, _ := fakeStripe(t, 400, `{"error":{"message":"Invalid integer: abc","type":"invalid_request_error"}}`)
	_, err := c.CreateSession(context.Background(), SessionRequest{TopUpID: "r1"})
	if err == nil || !strings.Contains(err.Error(), "Invalid integer: abc") || !strings.Contains(err.Error(), "HTTP 400") {
		t.Fatalf("erro = %v", err)
	}
	if strings.Contains(err.Error(), testKey) {
		t.Fatal("o erro vazou a chave")
	}
}

func TestErroDeRede(t *testing.T) {
	c := NewWithBase(testKey, "http://127.0.0.1:1", http.DefaultClient)
	if _, err := c.GetSession(context.Background(), "cs_1"); err == nil || strings.Contains(err.Error(), testKey) {
		t.Fatalf("erro = %v", err)
	}
}

func TestRefundsEDisputesLeemALista(t *testing.T) {
	c, got := fakeStripe(t, 200, `{"object":"list","data":[{"id":"re_1","status":"succeeded","amount":400},{"id":"re_2","status":"pending","amount":600}]}`)
	rs, err := c.Refunds(context.Background(), "pi_1")
	if err != nil || len(rs) != 2 || rs[0] != (Refund{ID: "re_1", Status: "succeeded", Amount: 400}) || rs[1].Status != "pending" {
		t.Fatalf("estornos = %+v, %v", rs, err)
	}
	if got.path != "/v1/refunds" || got.query != "limit=100&payment_intent=pi_1" {
		t.Fatalf("pedido = %+v", got)
	}
	c, got = fakeStripe(t, 200, `{"object":"list","data":[{"id":"dp_1","status":"needs_response","amount":1000}]}`)
	ds, err := c.Disputes(context.Background(), "pi_1")
	if err != nil || len(ds) != 1 || ds[0] != (Dispute{ID: "dp_1", Status: "needs_response", Amount: 1000}) {
		t.Fatalf("disputas = %+v, %v", ds, err)
	}
	if got.path != "/v1/disputes" || got.query != "limit=100&payment_intent=pi_1" {
		t.Fatalf("pedido = %+v", got)
	}
}

func TestNewUsaAAPIDoStripe(t *testing.T) {
	if c := New("k"); c.base != "https://api.stripe.com" || c.http == nil {
		t.Fatalf("cliente = %+v", c)
	}
}
