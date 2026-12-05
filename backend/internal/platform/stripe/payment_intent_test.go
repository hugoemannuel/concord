package stripe

import (
	"context"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"
)

// pixIntentJSON: a resposta de POST /v1/payment_intents com confirm=true,
// como o modo teste devolveu em 2026-12-05 (campos que o cliente lê).
const pixIntentJSON = `{"id":"pi_1","object":"payment_intent","status":"requires_action","amount":1000,"currency":"brl",
	"metadata":{"recarga_id":"r1"},"latest_charge":null,"last_payment_error":null,
	"next_action":{"type":"pix_display_qr_code","pix_display_qr_code":{"data":"00020126br.gov.bcb.pix","expires_at":1796492774,
	"hosted_instructions_url":"https://payments.stripe.com/qr/instructions/abc","image_url_png":"https://qr.stripe.com/test_abc.png",
	"image_url_svg":"https://qr.stripe.com/test_abc.svg"}}}`

func TestCreatePixPaymentMandaOFormularioCerto(t *testing.T) {
	c, got := fakeStripe(t, 200, pixIntentJSON)
	in, err := c.CreatePixPayment(context.Background(), PixRequest{TopUpID: "r1", AmountCents: 1000, Description: "Créditos Salinha", ExpiresSeconds: 1800})
	if err != nil {
		t.Fatal(err)
	}
	if got.method != http.MethodPost || got.path != "/v1/payment_intents" || got.idem != "r1" || got.version != APIVersion {
		t.Fatalf("pedido = %+v", got)
	}
	want := map[string]string{
		"amount":                             "1000",
		"currency":                           "brl",
		"confirm":                            "true",
		"payment_method_data[type]":          "pix",
		"automatic_payment_methods[enabled]": "true",
		"automatic_payment_methods[allow_redirects]":         "never",
		"payment_method_options[pix][expires_after_seconds]": "1800",
		"metadata[recarga_id]":                               "r1",
		"description":                                        "Créditos Salinha",
	}
	for k, v := range want {
		if got.form.Get(k) != v {
			t.Errorf("%s = %q, quer %q", k, got.form.Get(k), v)
		}
	}
	if len(got.form) != len(want) {
		t.Errorf("campos a mais (nenhum dado de quem paga vai ao Stripe): %v", got.form)
	}
	pix := in.Pix
	if in.ID != "pi_1" || in.Status != "requires_action" || in.Amount != 1000 || in.Currency != "brl" || in.TopUpID != "r1" || pix == nil {
		t.Fatalf("pagamento = %+v", in)
	}
	if pix.Data != "00020126br.gov.bcb.pix" || pix.ImagePNG != "https://qr.stripe.com/test_abc.png" ||
		pix.HostedURL != "https://payments.stripe.com/qr/instructions/abc" || !pix.ExpiresAt.Equal(time.Unix(1796492774, 0)) {
		t.Fatalf("pix = %+v", pix)
	}
}

func TestGetPaymentIntentLeACobrancaEOErro(t *testing.T) {
	c, got := fakeStripe(t, 200, `{"id":"pi_1","status":"requires_payment_method","amount":1000,"currency":"brl","metadata":{"recarga_id":"r1"},
		"latest_charge":{"id":"py_1","created":1790000000,"payment_method_details":{"type":"pix"}},
		"last_payment_error":{"code":"payment_intent_payment_attempt_expired"},"next_action":null}`)
	in, err := c.GetPaymentIntent(context.Background(), "pi_1")
	if err != nil {
		t.Fatal(err)
	}
	if got.method != http.MethodGet || got.path != "/v1/payment_intents/pi_1" || got.query != "expand%5B%5D=latest_charge" {
		t.Fatalf("pedido = %+v", got)
	}
	if in.Status != "requires_payment_method" || in.LastErrorCode != "payment_intent_payment_attempt_expired" || in.Pix != nil ||
		in.Charge == nil || in.Charge.ID != "py_1" || in.Charge.Method != "pix" || !in.Charge.Created.Equal(time.Unix(1790000000, 0)) {
		t.Fatalf("pagamento = %+v", in)
	}
}

func TestCancelarPagamentoEExpirarSessao(t *testing.T) {
	c, got := fakeStripe(t, 200, `{"id":"pi_1","status":"canceled"}`)
	if err := c.CancelPaymentIntent(context.Background(), "pi_1"); err != nil {
		t.Fatal(err)
	}
	if got.method != http.MethodPost || got.path != "/v1/payment_intents/pi_1/cancel" || got.version != APIVersion {
		t.Fatalf("pedido = %+v", got)
	}
	c, got = fakeStripe(t, 200, `{"id":"cs_1","status":"expired"}`)
	if err := c.ExpireSession(context.Background(), "cs_1"); err != nil {
		t.Fatal(err)
	}
	if got.method != http.MethodPost || got.path != "/v1/checkout/sessions/cs_1/expire" {
		t.Fatalf("pedido = %+v", got)
	}
	c, _ = fakeStripe(t, 400, `{"error":{"message":"You cannot cancel this PaymentIntent because it has a status of succeeded.","code":"payment_intent_unexpected_state"}}`)
	if err := c.CancelPaymentIntent(context.Background(), "pi_1"); err == nil || !strings.Contains(err.Error(), "succeeded") {
		t.Fatalf("erro = %v", err)
	}
}

func TestSessaoSoComCartao(t *testing.T) {
	c, got := fakeStripe(t, 200, `{"id":"cs_1","status":"open"}`)
	if _, err := c.CreateSession(context.Background(), SessionRequest{TopUpID: "r1", AmountCents: 1000, AllowedMethods: []string{"card"}}); err != nil {
		t.Fatal(err)
	}
	if got.form.Get("allowed_payment_method_types[0]") != "card" {
		t.Errorf("sem a restrição ao cartão: %v", got.form)
	}
	if _, ok := got.form["payment_method_options[pix][expires_after_seconds]"]; ok {
		t.Errorf("sessão só de cartão não leva opção de Pix: %v", got.form)
	}
}

// pngBytes: o começo de um PNG de verdade (a assinatura) e um resto qualquer.
var pngBytes = append([]byte("\x89PNG\r\n\x1a\n"), []byte("resto")...)

func qrServer(t *testing.T, status int, ctype string, body []byte) (*Client, *http.Request) {
	t.Helper()
	var seen http.Request
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		seen = *r
		w.Header().Set("Content-Type", ctype)
		w.WriteHeader(status)
		_, _ = w.Write(body)
	}))
	t.Cleanup(srv.Close)
	return NewWithBase(testKey, srv.URL, srv.Client()), &seen
}

func TestQRCodePNGBaixaSemAChave(t *testing.T) {
	c, seen := qrServer(t, 200, "image/png", pngBytes)
	png, err := c.QRCodePNG(context.Background(), c.base+"/test_abc.png")
	if err != nil || string(png) != string(pngBytes) {
		t.Fatalf("png = %q, %v", png, err)
	}
	if _, _, ok := seen.BasicAuth(); ok || seen.Header.Get("Authorization") != "" {
		t.Fatal("a chave não pode ir junto no download do QR")
	}
}

func TestQRCodePNGRecusaOQueNaoEPNGDoStripe(t *testing.T) {
	c, _ := qrServer(t, 200, "image/png", []byte("<svg/>"))
	if _, err := c.QRCodePNG(context.Background(), c.base+"/x.png"); err == nil {
		t.Error("conteúdo que não é PNG passou")
	}
	c, _ = qrServer(t, 404, "image/png", pngBytes)
	if _, err := c.QRCodePNG(context.Background(), c.base+"/x.png"); err == nil {
		t.Error("HTTP 404 passou")
	}
	big := append(append([]byte{}, pngBytes...), make([]byte, qrMaxBytes)...)
	c, _ = qrServer(t, 200, "image/png", big)
	if _, err := c.QRCodePNG(context.Background(), c.base+"/x.png"); err == nil {
		t.Error("imagem grande demais passou")
	}
	for _, u := range []string{"http://qr.stripe.com/x.png", "https://evil.example/x.png", "https://stripe.com.evil.example/x.png", "file:///etc/passwd", "::"} {
		if _, err := c.QRCodePNG(context.Background(), u); err == nil {
			t.Errorf("%s passou", u)
		}
	}
}

func TestQRHostDoStripe(t *testing.T) {
	c := New("k")
	for u, want := range map[string]bool{
		"https://qr.stripe.com/test_abc.png": true,
		"https://stripe.com/x.png":           true,
		"http://qr.stripe.com/x.png":         false,
		"https://qr.stripe.com.evil.io/x":    false,
		"https://evilstripe.com/x":           false,
	} {
		if got := c.qrURLOK(mustParse(t, u)); got != want {
			t.Errorf("%s = %v, quer %v", u, got, want)
		}
	}
}

func mustParse(t *testing.T, raw string) *url.URL {
	t.Helper()
	u, err := url.Parse(raw)
	if err != nil {
		t.Fatal(err)
	}
	return u
}
