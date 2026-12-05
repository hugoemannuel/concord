package nowpayments

import (
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
	"time"
)

// paymentJSON é o pagamento como a API devolve. Os ids vêm como texto na
// criação e como número na consulta; os valores, como número ou texto:
// json.Number aceita os dois sem perder casas. pay_amount é o que precisa
// chegar e actually_paid o que chegou de fato, os dois na moeda do
// pagamento (GET /payment/{id} e o IPN).
type paymentJSON struct {
	PaymentID   json.Number `json:"payment_id"`
	InvoiceID   json.Number `json:"invoice_id"`
	Status      string      `json:"payment_status"`
	OrderID     string      `json:"order_id"`
	PriceAmount json.Number `json:"price_amount"`
	PriceCurr   string      `json:"price_currency"`
	PayAmount   json.Number `json:"pay_amount"`
	Paid        json.Number `json:"actually_paid"`
	PayCurrency string      `json:"pay_currency"`
	PayAddress  string      `json:"pay_address"`
	ExtraID     string      `json:"payin_extra_id"`
	Network     string      `json:"network"`
	Expiration  string      `json:"expiration_estimate_date"`
}

func (p paymentJSON) payment() (Payment, error) {
	out := Payment{
		ID: p.PaymentID.String(), InvoiceID: p.InvoiceID.String(), Status: p.Status, OrderID: p.OrderID,
		PriceCurrency: strings.ToLower(p.PriceCurr), PayCurrency: p.PayCurrency, PayAmount: p.PayAmount.String(),
		ActuallyPaid: p.Paid.String(), PayAddress: p.PayAddress, Network: p.Network, Memo: p.ExtraID,
	}
	if t, err := time.Parse(time.RFC3339, p.Expiration); err == nil {
		out.ExpiresAt = t
	}
	if p.PriceAmount == "" {
		return out, nil
	}
	cents, err := centsOf(p.PriceAmount.String(), false)
	if err != nil {
		return out, fmt.Errorf("nowpayments: price_amount %q: %w", p.PriceAmount, err)
	}
	out.PriceCents = cents
	return out, nil
}

// reais: 6050 vira "60.50".
func reais(cents int) string {
	return fmt.Sprintf("%d.%02d", cents/100, cents%100)
}

// centsOf converte reais em texto decimal ("60.5", "82.13341766") em
// centavos, sem passar por float: arredonda para cima (ceil) ou para o
// mais próximo.
func centsOf(num string, ceil bool) (int, error) {
	whole, frac, _ := strings.Cut(num, ".")
	if !digits(whole) || (frac != "" && !digits(frac)) {
		return 0, fmt.Errorf("valor inválido: %q", num)
	}
	frac += "000"
	w, err := strconv.Atoi(whole)
	if err != nil {
		return 0, err
	}
	c, _ := strconv.Atoi(frac[:2])
	cents := w*100 + c
	rest := frac[2:]
	if (ceil && strings.Trim(rest, "0") != "") || (!ceil && rest[0] >= '5') {
		cents++
	}
	return cents, nil
}

func digits(s string) bool {
	if s == "" {
		return false
	}
	for _, r := range s {
		if r < '0' || r > '9' {
			return false
		}
	}
	return true
}
