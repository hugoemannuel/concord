package stripe

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"testing"
	"time"
)

const whsec = "whsec_teste"

func sign(secret string, ts int64, body string) string {
	m := hmac.New(sha256.New, []byte(secret))
	fmt.Fprintf(m, "%d.%s", ts, body)
	return hex.EncodeToString(m.Sum(nil))
}

func TestSignatureOK(t *testing.T) {
	now := time.Unix(1800000000, 0)
	body := `{"id":"evt_1"}`
	ts := now.Unix()
	good := sign(whsec, ts, body)
	casos := []struct {
		nome   string
		secret string
		header string
		body   string
		want   bool
	}{
		{"válida", whsec, fmt.Sprintf("t=%d,v1=%s", ts, good), body, true},
		{"corpo alterado", whsec, fmt.Sprintf("t=%d,v1=%s", ts, good), `{"id":"evt_2"}`, false},
		{"seis minutos atrás", whsec, fmt.Sprintf("t=%d,v1=%s", ts-360, sign(whsec, ts-360, body)), body, false},
		{"seis minutos no futuro", whsec, fmt.Sprintf("t=%d,v1=%s", ts+360, sign(whsec, ts+360, body)), body, false},
		{"quatro minutos atrás", whsec, fmt.Sprintf("t=%d,v1=%s", ts-240, sign(whsec, ts-240, body)), body, true},
		{"dois v1, o segundo certo", whsec, fmt.Sprintf("t=%d,v1=%s,v1=%s", ts, sign("outro", ts, body), good), body, true},
		{"com v0 junto", whsec, fmt.Sprintf("t=%d,v0=abc,v1=%s", ts, good), body, true},
		{"cabeçalho vazio", whsec, "", body, false},
		{"segredo vazio", "", fmt.Sprintf("t=%d,v1=%s", ts, good), body, false},
		{"segredo errado", "whsec_outro", fmt.Sprintf("t=%d,v1=%s", ts, good), body, false},
		{"sem timestamp", whsec, "v1=" + good, body, false},
		{"timestamp torto", whsec, "t=abc,v1=" + good, body, false},
		{"hex torto", whsec, fmt.Sprintf("t=%d,v1=zz", ts), body, false},
	}
	for _, c := range casos {
		if got := SignatureOK(c.secret, c.header, []byte(c.body), now); got != c.want {
			t.Errorf("%s: SignatureOK = %v, quer %v", c.nome, got, c.want)
		}
	}
}

func TestParseEvent(t *testing.T) {
	sessionTypes := []string{"checkout.session.completed", "checkout.session.async_payment_succeeded", "checkout.session.async_payment_failed", "checkout.session.expired"}
	for _, typ := range sessionTypes {
		ev, err := ParseEvent([]byte(`{"type":"` + typ + `","data":{"object":{"id":"cs_1","payment_intent":"pi_x"}}}`))
		if err != nil || ev != (Event{Type: typ, SessionID: "cs_1"}) {
			t.Errorf("%s = %+v, %v", typ, ev, err)
		}
	}
	paymentTypes := []string{"charge.refunded", "refund.updated", "refund.failed", "charge.dispute.created", "charge.dispute.funds_withdrawn", "charge.dispute.funds_reinstated", "charge.dispute.closed"}
	for _, typ := range paymentTypes {
		ev, err := ParseEvent([]byte(`{"type":"` + typ + `","data":{"object":{"id":"x_1","payment_intent":"pi_1"}}}`))
		if err != nil || ev != (Event{Type: typ, PaymentIntentID: "pi_1"}) {
			t.Errorf("%s = %+v, %v", typ, ev, err)
		}
	}
	// O Pix no app: o próprio objeto é o PaymentIntent.
	for _, typ := range []string{"payment_intent.succeeded", "payment_intent.payment_failed", "payment_intent.canceled"} {
		ev, err := ParseEvent([]byte(`{"type":"` + typ + `","data":{"object":{"id":"pi_9","object":"payment_intent"}}}`))
		if err != nil || ev != (Event{Type: typ, IntentID: "pi_9"}) {
			t.Errorf("%s = %+v, %v", typ, ev, err)
		}
	}
	ev, err := ParseEvent([]byte(`{"type":"customer.created","data":{"object":{"id":"cus_1"}}}`))
	if err != nil || ev != (Event{Type: "customer.created"}) {
		t.Errorf("desconhecido = %+v, %v", ev, err)
	}
	if _, err := ParseEvent([]byte(`não é json`)); err == nil {
		t.Error("corpo inválido devia dar erro")
	}
}
