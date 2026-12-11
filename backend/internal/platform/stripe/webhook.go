package stripe

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"strconv"
	"strings"
	"time"
)

// tolerance: aviso assinado há mais tempo que isso é recusado (repetição).
const tolerance = 5 * time.Minute

// SignatureOK confere o cabeçalho Stripe-Signature (t=<unix>,v1=<hex>...):
// HMAC-SHA256 de "<t>.<corpo cru>" com o segredo do endpoint, em tempo
// constante; qualquer v1 que bata vale. Segredo ou cabeçalho vazio, ou t
// fora da tolerância, é falso.
func SignatureOK(secret, header string, body []byte, now time.Time) bool {
	if secret == "" || header == "" {
		return false
	}
	ts, sigs := parseHeader(header)
	if ts == "" || len(sigs) == 0 {
		return false
	}
	sec, err := strconv.ParseInt(ts, 10, 64)
	if err != nil || now.Sub(time.Unix(sec, 0)).Abs() > tolerance {
		return false
	}
	m := hmac.New(sha256.New, []byte(secret))
	m.Write([]byte(ts + "."))
	m.Write(body)
	want := m.Sum(nil)
	for _, s := range sigs {
		if got, err := hex.DecodeString(s); err == nil && hmac.Equal(got, want) {
			return true
		}
	}
	return false
}

func parseHeader(header string) (ts string, sigs []string) {
	for part := range strings.SplitSeq(header, ",") {
		k, v, _ := strings.Cut(strings.TrimSpace(part), "=")
		switch k {
		case "t":
			ts = v
		case "v1":
			sigs = append(sigs, v)
		}
	}
	return ts, sigs
}

// Event: do aviso só saem o tipo e um id para achar a recarga. O estado vem
// sempre da API. PaymentIntentID é o pagamento citado por estorno e
// disputa; IntentID é o próprio PaymentIntent dos avisos payment_intent.*
// (o Pix no app).
type Event struct {
	Type            string
	SessionID       string
	PaymentIntentID string
	IntentID        string
}

// ParseEvent: checkout.session.* traz o id da sessão; payment_intent.* é o
// próprio PaymentIntent; charge.refunded, refund.* e charge.dispute.* trazem
// o PaymentIntent que citam. Outros tipos voltam sem ids.
func ParseEvent(body []byte) (Event, error) {
	var raw struct {
		Type string `json:"type"`
		Data struct {
			Object struct {
				ID            string          `json:"id"`
				PaymentIntent json.RawMessage `json:"payment_intent"`
			} `json:"object"`
		} `json:"data"`
	}
	if err := json.Unmarshal(body, &raw); err != nil {
		return Event{}, err
	}
	ev := Event{Type: raw.Type}
	obj := raw.Data.Object
	switch {
	case strings.HasPrefix(raw.Type, "checkout.session."):
		ev.SessionID = obj.ID
	case strings.HasPrefix(raw.Type, "payment_intent."):
		ev.IntentID = obj.ID
	case raw.Type == "charge.refunded", strings.HasPrefix(raw.Type, "refund."), strings.HasPrefix(raw.Type, "charge.dispute."):
		if pi := paymentIntent(obj.PaymentIntent); pi != nil {
			ev.PaymentIntentID = pi.ID
		}
	}
	return ev, nil
}
