package mercadopago

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

const testToken = "APP_USR-segredo-de-teste"

func TestCreatePixMandaCamposEDevolveQR(t *testing.T) {
	var got map[string]any
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost || r.URL.Path != "/v1/orders" {
			t.Errorf("rota = %s %s", r.Method, r.URL.Path)
		}
		if r.Header.Get("Authorization") != "Bearer "+testToken {
			t.Errorf("Authorization = %q", r.Header.Get("Authorization"))
		}
		if r.Header.Get("X-Idempotency-Key") != "idem-1" {
			t.Errorf("X-Idempotency-Key = %q", r.Header.Get("X-Idempotency-Key"))
		}
		_ = json.NewDecoder(r.Body).Decode(&got)
		_, _ = w.Write([]byte(`{"id":"ORD01ABC","status":"action_required","transactions":{"payments":[{"id":"PAY1","payment_method":{"id":"pix","qr_code":"000201copia","qr_code_base64":"iVBORw0"}}]}}`))
	}))
	defer srv.Close()

	c := NewWithBase(testToken, srv.URL, srv.Client())
	charge, err := c.CreatePix(context.Background(), PixRequest{
		AmountCents: 2500, Description: "Apoio à Salinha", ExternalRef: "doacao-1",
		PayerEmail: "a@b.com", IdempotencyKey: "idem-1",
	})
	if err != nil {
		t.Fatal(err)
	}
	if charge != (PixCharge{PaymentID: "ORD01ABC", QRCode: "000201copia", QRBase64: "iVBORw0"}) {
		t.Fatalf("charge = %+v", charge)
	}
	if got["type"] != "online" || got["processing_mode"] != "automatic" || got["total_amount"] != "25.00" || got["external_reference"] != "doacao-1" {
		t.Fatalf("corpo = %v", got)
	}
	pay := got["transactions"].(map[string]any)["payments"].([]any)[0].(map[string]any)
	pm := pay["payment_method"].(map[string]any)
	if pay["amount"] != "25.00" || pm["id"] != "pix" || pm["type"] != "bank_transfer" || pay["expiration_time"] != "PT30M" {
		t.Fatalf("pagamento = %v", pay)
	}
	if got["payer"].(map[string]any)["email"] != "a@b.com" {
		t.Fatalf("payer = %v", got["payer"])
	}
}

func TestGetPaymentConverteValorEStatus(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/v1/orders/ORD01ABC" {
			t.Errorf("path = %s", r.URL.Path)
		}
		_, _ = w.Write([]byte(`{"id":"ORD01ABC","status":"processed","status_detail":"accredited","external_reference":"doacao-1","total_amount":"12.50","last_updated_date":"2026-12-02T10:00:00.000-03:00"}`))
	}))
	defer srv.Close()

	p, err := NewWithBase(testToken, srv.URL, srv.Client()).GetPayment(context.Background(), "ORD01ABC")
	if err != nil {
		t.Fatal(err)
	}
	if p.ID != "ORD01ABC" || p.Status != "processed" || p.ExternalRef != "doacao-1" || p.AmountCents != 1250 {
		t.Fatalf("p = %+v", p)
	}
	want := time.Date(2026, 12, 2, 13, 0, 0, 0, time.UTC)
	if p.ApprovedAt == nil || !p.ApprovedAt.Equal(want) {
		t.Fatalf("ApprovedAt = %v", p.ApprovedAt)
	}
}

func TestGetPaymentPendenteSemApprovedAt(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write([]byte(`{"id":"ORD1","status":"action_required","total_amount":"5.00","last_updated_date":"2026-12-02T10:00:00.000-03:00"}`))
	}))
	defer srv.Close()
	p, err := NewWithBase(testToken, srv.URL, srv.Client()).GetPayment(context.Background(), "ORD1")
	if err != nil || p.ApprovedAt != nil {
		t.Fatalf("p = %+v err = %v", p, err)
	}
}

func TestErroHTTPNaoVazaToken(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusUnauthorized)
		_, _ = w.Write([]byte(`{"message":"invalid token"}`))
	}))
	defer srv.Close()
	_, err := NewWithBase(testToken, srv.URL, srv.Client()).GetPayment(context.Background(), "x")
	if err == nil || strings.Contains(err.Error(), testToken) || !strings.Contains(err.Error(), "401") {
		t.Fatalf("err = %v", err)
	}
}

func TestCentsParaReais(t *testing.T) {
	for cents, want := range map[int]string{200: "2.00", 2550: "25.50", 100000: "1000.00", 5: "0.05"} {
		if got := reais(cents); got != want {
			t.Errorf("reais(%d) = %q, want %q", cents, got, want)
		}
	}
}

// Formato real visto no sandbox (2026-12-02): UTC com "Z".
func TestParseDateDoSandbox(t *testing.T) {
	got := parseDate("2026-12-02T22:27:44.906Z")
	if got == nil || !got.Equal(time.Date(2026, 12, 2, 22, 27, 44, 906e6, time.UTC)) {
		t.Fatalf("parseDate = %v", got)
	}
}
