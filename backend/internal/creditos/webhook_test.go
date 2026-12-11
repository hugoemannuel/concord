package creditos

import (
	"crypto/hmac"
	"crypto/sha256"
	"crypto/sha512"
	"encoding/hex"
	"errors"
	"fmt"
	"net/http"
	"testing"
	"time"
)

const (
	stripeSecret = "whsec_teste"
	ipnSecret    = "ipn_teste"
)

func stripeHeader(body string) map[string]string {
	ts := time.Now().Unix()
	m := hmac.New(sha256.New, []byte(stripeSecret))
	fmt.Fprintf(m, "%d.%s", ts, body)
	return map[string]string{"Stripe-Signature": fmt.Sprintf("t=%d,v1=%s", ts, hex.EncodeToString(m.Sum(nil)))}
}

func stripeEvent(typ, object string) string {
	return `{"type":"` + typ + `","data":{"object":` + object + `}}`
}

func TestWebhookDoStripe(t *testing.T) {
	const path = "/api/creditos/webhook/stripe"
	completed := stripeEvent("checkout.session.completed", `{"id":"cs_1","payment_intent":"pi_1"}`)

	src := &fakeSource{}
	if w := do(newRouter(src, "", ""), http.MethodPost, path, completed, stripeHeader(completed)); w.Code != http.StatusServiceUnavailable {
		t.Fatalf("sem segredo: %d", w.Code)
	}
	r := newRouter(src, stripeSecret, "")
	bad := map[string]string{"Stripe-Signature": fmt.Sprintf("t=%d,v1=%s", time.Now().Unix(), "00")}
	if w := do(r, http.MethodPost, path, completed, bad); w.Code != http.StatusBadRequest || len(src.providerOf) != 0 {
		t.Fatalf("assinatura errada: %d, syncs %v", w.Code, src.providerOf)
	}
	if w := do(r, http.MethodPost, path, completed, stripeHeader(completed)); w.Code != 200 || len(src.providerOf) != 1 || src.providerOf[0] != "stripe:cs_1" {
		t.Fatalf("sessão: %d, syncs %v", w.Code, src.providerOf)
	}
	refunded := stripeEvent("charge.refunded", `{"id":"ch_1","payment_intent":"pi_1"}`)
	if w := do(r, http.MethodPost, path, refunded, stripeHeader(refunded)); w.Code != 200 || len(src.paymentOf) != 1 || src.paymentOf[0] != "pi_1" {
		t.Fatalf("estorno: %d, syncs %v", w.Code, src.paymentOf)
	}
	unknown := stripeEvent("customer.created", `{"id":"cus_1"}`)
	if w := do(r, http.MethodPost, path, unknown, stripeHeader(unknown)); w.Code != 200 || len(src.providerOf)+len(src.paymentOf) != 2 {
		t.Fatalf("desconhecido: %d", w.Code)
	}
	if w := do(r, http.MethodPost, path, "não é json", stripeHeader("não é json")); w.Code != http.StatusBadRequest {
		t.Fatalf("corpo inválido assinado: %d", w.Code)
	}
	src.syncErr = errors.New("stripe fora do ar")
	if w := do(r, http.MethodPost, path, completed, stripeHeader(completed)); w.Code != http.StatusInternalServerError {
		t.Fatalf("sync com erro: %d", w.Code)
	}
}

func ipnHeader(canonical string) map[string]string {
	m := hmac.New(sha512.New, []byte(ipnSecret))
	m.Write([]byte(canonical))
	return map[string]string{"x-nowpayments-sig": hex.EncodeToString(m.Sum(nil))}
}

func TestWebhookDaNOWPayments(t *testing.T) {
	const path = "/api/creditos/webhook/nowpayments"
	body := `{"payment_status":"finished","payment_id":5035468001}`
	canonical := `{"payment_id":5035468001,"payment_status":"finished"}`

	src := &fakeSource{}
	if w := do(newRouter(src, "", ""), http.MethodPost, path, body, ipnHeader(canonical)); w.Code != http.StatusServiceUnavailable {
		t.Fatalf("sem segredo: %d", w.Code)
	}
	r := newRouter(src, "", ipnSecret)
	if w := do(r, http.MethodPost, path, body, map[string]string{"x-nowpayments-sig": "00"}); w.Code != http.StatusBadRequest || len(src.providerOf) != 0 {
		t.Fatalf("assinatura errada: %d", w.Code)
	}
	if w := do(r, http.MethodPost, path, body, ipnHeader(canonical)); w.Code != 200 || len(src.providerOf) != 1 || src.providerOf[0] != "nowpayments:5035468001" {
		t.Fatalf("aviso: %d, syncs %v", w.Code, src.providerOf)
	}
	noID := `{"payment_status":"finished"}`
	if w := do(r, http.MethodPost, path, noID, ipnHeader(noID)); w.Code != http.StatusBadRequest {
		t.Fatalf("sem id: %d", w.Code)
	}
	src.syncErr = errors.New("fora do ar")
	if w := do(r, http.MethodPost, path, body, ipnHeader(canonical)); w.Code != http.StatusInternalServerError {
		t.Fatalf("sync com erro: %d", w.Code)
	}
}
