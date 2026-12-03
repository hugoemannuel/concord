package stripe

import (
	"encoding/json"
	"time"
)

// sessionJSON é a sessão como a API devolve. payment_intent e latest_charge
// vêm como id (texto) ou como objeto, quando expandidos.
type sessionJSON struct {
	ID                string          `json:"id"`
	URL               string          `json:"url"`
	Status            string          `json:"status"`
	PaymentStatus     string          `json:"payment_status"`
	Currency          string          `json:"currency"`
	ClientReferenceID string          `json:"client_reference_id"`
	AmountTotal       int             `json:"amount_total"`
	ExpiresAt         int64           `json:"expires_at"`
	PaymentIntent     json.RawMessage `json:"payment_intent"`
}

type paymentIntentJSON struct {
	ID           string          `json:"id"`
	Status       string          `json:"status"`
	LatestCharge json.RawMessage `json:"latest_charge"`
}

type chargeJSON struct {
	ID                   string `json:"id"`
	Created              int64  `json:"created"`
	PaymentMethodDetails struct {
		Type string `json:"type"`
	} `json:"payment_method_details"`
}

func (s sessionJSON) session() Session {
	out := Session{
		ID: s.ID, URL: s.URL, Status: s.Status, PaymentStatus: s.PaymentStatus, Currency: s.Currency,
		ClientReferenceID: s.ClientReferenceID, AmountTotal: s.AmountTotal, PaymentIntent: paymentIntent(s.PaymentIntent),
	}
	if s.ExpiresAt > 0 {
		out.ExpiresAt = time.Unix(s.ExpiresAt, 0)
	}
	return out
}

// expandable lê um campo que é id ou objeto: devolve o id (texto) ou
// decodifica o objeto em obj. ok=false para null ou ausente.
func expandable(raw json.RawMessage, obj any) (id string, isObj, ok bool) {
	if len(raw) == 0 || string(raw) == "null" {
		return "", false, false
	}
	if json.Unmarshal(raw, &id) == nil {
		return id, false, true
	}
	return "", true, json.Unmarshal(raw, obj) == nil
}

func paymentIntent(raw json.RawMessage) *PaymentIntent {
	var pi paymentIntentJSON
	id, isObj, ok := expandable(raw, &pi)
	if !ok {
		return nil
	}
	if !isObj {
		return &PaymentIntent{ID: id}
	}
	return &PaymentIntent{ID: pi.ID, Status: pi.Status, Charge: charge(pi.LatestCharge)}
}

func charge(raw json.RawMessage) *Charge {
	var ch chargeJSON
	id, isObj, ok := expandable(raw, &ch)
	if !ok {
		return nil
	}
	if !isObj {
		return &Charge{ID: id}
	}
	return &Charge{ID: ch.ID, Method: ch.PaymentMethodDetails.Type, Created: time.Unix(ch.Created, 0)}
}
