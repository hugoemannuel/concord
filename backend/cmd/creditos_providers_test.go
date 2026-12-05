package main

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/creditos"
	"gin-quickstart/backend/internal/platform/nowpayments"
	"gin-quickstart/backend/internal/platform/stripe"
)

// fakeAPI responde por caminho (o prefixo mais longo que bate).
func fakeAPI(t *testing.T, routes map[string]string) *httptest.Server {
	t.Helper()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		best := ""
		for prefix := range routes {
			if strings.HasPrefix(r.URL.Path, prefix) && len(prefix) > len(best) {
				best = prefix
			}
		}
		if best == "" {
			w.WriteHeader(http.StatusNotFound)
			return
		}
		_, _ = w.Write([]byte(routes[best]))
	}))
	t.Cleanup(srv.Close)
	return srv
}

func stripeFor(t *testing.T, session, refunds, disputes string) stripeProvider {
	srv := fakeAPI(t, map[string]string{"/v1/checkout/sessions": session, "/v1/refunds": refunds, "/v1/disputes": disputes})
	return stripeProvider{client: stripe.NewWithBase("sk_test_x", srv.URL, srv.Client())}
}

const emptyList = `{"data":[]}`

func session(status, paymentStatus, piStatus string) string {
	return `{"id":"cs_1","url":"https://checkout.stripe.com/c/pay/cs_1","status":"` + status + `","payment_status":"` + paymentStatus +
		`","currency":"brl","amount_total":1000,"client_reference_id":"r1","expires_at":1800000000,
		"payment_intent":{"id":"pi_1","status":"` + piStatus + `","latest_charge":{"id":"ch_1","created":1790000000,"payment_method_details":{"type":"card"}}}}`
}

func TestStripeStatus(t *testing.T) {
	casos := []struct {
		status, payment, pi string
		want                creditos.Status
	}{
		{"complete", "paid", "succeeded", creditos.StatusPaid},
		{"expired", "unpaid", "canceled", creditos.StatusExpired},
		{"complete", "unpaid", "canceled", creditos.StatusFailed},
		{"complete", "unpaid", "requires_payment_method", creditos.StatusFailed},
		{"complete", "unpaid", "requires_action", creditos.StatusPending},
		{"open", "unpaid", "requires_payment_method", creditos.StatusPending},
	}
	for _, c := range casos {
		p := stripeFor(t, session(c.status, c.payment, c.pi), emptyList, emptyList)
		st, err := p.GetCharge(context.Background(), "cs_1")
		if err != nil || st.Status != c.want {
			t.Errorf("%s/%s/%s = %q, %v; quer %q", c.status, c.payment, c.pi, st.Status, err, c.want)
		}
	}
}

func TestStripeGetChargePago(t *testing.T) {
	p := stripeFor(t, session("complete", "paid", "succeeded"),
		`{"data":[{"id":"re_1","status":"succeeded","amount":400},{"id":"re_2","status":"failed","amount":100},{"id":"re_3","status":"canceled","amount":50},{"id":"re_4","status":"pending","amount":10}]}`,
		`{"data":[{"id":"dp_0","status":"warning_needs_response","amount":1000},{"id":"dp_1","status":"won","amount":1000}]}`)
	st, err := p.GetCharge(context.Background(), "cs_1")
	if err != nil {
		t.Fatal(err)
	}
	if st.TopUpID != "r1" || st.AmountCents != 1000 || st.Currency != "brl" || st.PaymentRef != "pi_1" || st.Method != "card" || st.PaidAt == nil || !st.PaidAt.Equal(time.Unix(1790000000, 0)) {
		t.Fatalf("estado = %+v", st)
	}
	want := []creditos.Refund{{Ref: "re_1", Cents: 400, State: creditos.RefundDone}, {Ref: "re_2", Cents: 100, State: creditos.RefundFailed},
		{Ref: "re_3", Cents: 50, State: creditos.RefundFailed}, {Ref: "re_4", Cents: 10, State: creditos.RefundPending}}
	if len(st.Refunds) != len(want) {
		t.Fatalf("estornos = %+v", st.Refunds)
	}
	for i := range want {
		if st.Refunds[i] != want[i] {
			t.Errorf("estorno %d = %+v, quer %+v", i, st.Refunds[i], want[i])
		}
	}
	if d := st.Dispute; d == nil || *d != (creditos.Dispute{Ref: "dp_1", Cents: 1000, Withdrawn: true, Reinstated: true, Closed: true}) {
		t.Fatalf("disputa = %+v", d)
	}
}

func TestStripeDisputas(t *testing.T) {
	casos := map[string]*creditos.Dispute{
		`{"data":[{"id":"dp_1","status":"warning_needs_response","amount":1000}]}`: nil,
		`{"data":[{"id":"dp_1","status":"prevented","amount":1000}]}`:              nil,
		`{"data":[{"id":"dp_1","status":"needs_response","amount":1000}]}`:         {Ref: "dp_1", Cents: 1000, Withdrawn: true},
		`{"data":[{"id":"dp_1","status":"lost","amount":1000}]}`:                   {Ref: "dp_1", Cents: 1000, Withdrawn: true, Closed: true},
	}
	for body, want := range casos {
		st, err := stripeFor(t, session("complete", "paid", "succeeded"), emptyList, body).GetCharge(context.Background(), "cs_1")
		if err != nil || (want == nil) != (st.Dispute == nil) || (want != nil && *st.Dispute != *want) {
			t.Errorf("%s = %+v, %v", body, st.Dispute, err)
		}
	}
}

func TestStripeNaoPagoNaoConsultaEstornos(t *testing.T) {
	p := stripeFor(t, session("open", "unpaid", "requires_payment_method"), `quebrado`, `quebrado`)
	st, err := p.GetCharge(context.Background(), "cs_1")
	if err != nil || st.Refunds != nil || st.Dispute != nil {
		t.Fatalf("estado = %+v, %v", st, err)
	}
}

func TestStripeCreateCharge(t *testing.T) {
	p := stripeFor(t, session("open", "unpaid", "requires_payment_method"), emptyList, emptyList)
	ch, err := p.CreateCharge(context.Background(), creditos.ChargeRequest{TopUpID: "r1", AmountCents: 1000, ExpiresAt: time.Now().Add(31 * time.Minute)})
	if err != nil || ch.Ref != "cs_1" || ch.URL != "https://checkout.stripe.com/c/pay/cs_1" || !ch.ExpiresAt.IsZero() || ch.Pay != nil {
		t.Fatalf("cobrança = %+v, %v", ch, err)
	}
}

func nowFor(t *testing.T, routes map[string]string) nowProvider {
	srv := fakeAPI(t, routes)
	return nowProvider{client: nowpayments.NewWithBase("np_x", srv.URL, srv.Client())}
}

func npPayment(status string) string {
	return `{"payment_id":55,"invoice_id":66,"payment_status":"` + status + `","order_id":"r1","price_amount":60,"price_currency":"brl",
		"pay_amount":10.74004665,"pay_currency":"usdtbsc","pay_address":"0xabc"}`
}

func TestNowPaymentsStatus(t *testing.T) {
	casos := map[string]creditos.Status{
		"waiting": creditos.StatusPending, "confirming": creditos.StatusPending, "confirmed": creditos.StatusPending, "sending": creditos.StatusPending,
		"finished": creditos.StatusPaid, "partially_paid": creditos.StatusFailed, "failed": creditos.StatusFailed, "expired": creditos.StatusExpired,
		"refunded": creditos.StatusPaid,
	}
	for status, want := range casos {
		st, err := nowFor(t, map[string]string{"/payment/": npPayment(status)}).GetCharge(context.Background(), "55")
		if err != nil || st.Status != want || st.TopUpID != "r1" || st.InvoiceRef != "66" || st.AmountCents != 6000 || st.Currency != "brl" || st.Method != "crypto" || st.PaymentRef != "np:55" {
			t.Errorf("%s = %+v, %v", status, st, err)
		}
		refunded := status == "refunded"
		if refunded != (len(st.Refunds) == 1) || (refunded && st.Refunds[0] != (creditos.Refund{Ref: "np:55", Cents: 6000, State: creditos.RefundDone})) {
			t.Errorf("%s: estornos = %+v", status, st.Refunds)
		}
		if (want == creditos.StatusPaid || status == "partially_paid") != (st.PaidAt != nil) {
			t.Errorf("%s: pago em = %v", status, st.PaidAt)
		}
		if partial := status == "partially_paid"; (st.Reason == creditos.ReasonPartial) != partial || (!partial && st.Reason != "") {
			t.Errorf("%s: motivo = %q", status, st.Reason)
		}
	}
}

// O parcial leva o que precisava chegar (pay_amount) e o que chegou
// (actually_paid), na moeda do pagamento: o domínio credita o proporcional.
func TestNowPaymentsParcialLevaOQueChegou(t *testing.T) {
	body := `{"payment_id":55,"invoice_id":66,"payment_status":"partially_paid","order_id":"r1","price_amount":60,"price_currency":"brl",
		"pay_amount":10.74004665,"actually_paid":7.5,"pay_currency":"usdtbsc","pay_address":"0xabc"}`
	st, err := nowFor(t, map[string]string{"/payment/": body}).GetCharge(context.Background(), "55")
	if err != nil || st.Status != creditos.StatusFailed || st.Reason != creditos.ReasonPartial || st.PayExpected != "10.74004665" ||
		st.PayReceived != "7.5" || st.PaidAt == nil {
		t.Fatalf("estado = %+v, %v", st, err)
	}
	c, _ := creditos.Plan(creditos.TopUp{ID: "r1", AmountCents: 6000, Status: creditos.StatusPending}, st, map[string]bool{})
	if c.Status != creditos.StatusPaid || len(c.Entries) != 1 || c.Entries[0].AmountCents != 4189 {
		t.Fatalf("plano = %+v", c)
	}
}

func TestNowPaymentsCreateCharge(t *testing.T) {
	p := nowFor(t, map[string]string{
		"/invoice-payment": `{"payment_id":"55","payment_status":"waiting","pay_address":"0xabc","price_amount":60,"price_currency":"brl","pay_amount":10.74004665,
			"pay_currency":"usdtbsc","order_id":"r1","payin_extra_id":null,"network":"bsc","expiration_estimate_date":"2026-12-03T04:20:00.460Z"}`,
		"/invoice": `{"id":"66","invoice_url":"https://nowpayments.io/payment/?iid=66"}`,
	})
	ch, err := p.CreateCharge(context.Background(), creditos.ChargeRequest{TopUpID: "r1", AmountCents: 6000, Coin: "usdtbsc"})
	if err != nil {
		t.Fatal(err)
	}
	want := creditos.PayInfo{Amount: "10.74004665", Currency: "usdtbsc", Address: "0xabc", Network: "bsc"}
	if ch.Ref != "55" || ch.InvoiceRef != "66" || ch.URL != "https://nowpayments.io/payment/?iid=66&paymentId=55" || ch.Pay == nil || *ch.Pay != want ||
		!ch.ExpiresAt.Equal(time.Date(2026, 12, 3, 4, 20, 0, 460e6, time.UTC)) {
		t.Fatalf("cobrança = %+v", ch)
	}
}

func TestNowPaymentsMinimoViraErroDoDominio(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/invoice" {
			_, _ = w.Write([]byte(`{"id":"66","invoice_url":"https://nowpayments.io/payment/?iid=66"}`))
			return
		}
		w.WriteHeader(http.StatusBadRequest)
		_, _ = w.Write([]byte(`{"code":"AMOUNT_MINIMAL_ERROR","message":"amountTo is too small"}`))
	}))
	defer srv.Close()
	p := nowProvider{client: nowpayments.NewWithBase("np_x", srv.URL, srv.Client())}
	if _, err := p.CreateCharge(context.Background(), creditos.ChargeRequest{TopUpID: "r1", AmountCents: 500, Coin: "btc"}); !errors.Is(err, creditos.ErrBelowMinimum) {
		t.Fatalf("erro = %v", err)
	}
}

func TestCreditosProviders(t *testing.T) {
	providers, mins := creditosProviders(" ", "", "")
	if len(providers) != 0 || mins != nil {
		t.Fatalf("sem chaves = %v, %v", providers, mins)
	}
	providers, mins = creditosProviders("sk_test_x", "np_x", "https://api-sandbox.nowpayments.io/v1")
	if _, ok := providers[creditos.ProviderStripe].(stripeProvider); !ok {
		t.Fatal("com STRIPE_SECRET_KEY devia ter o Stripe")
	}
	if _, ok := providers[creditos.ProviderNowPayments].(nowProvider); !ok || mins == nil {
		t.Fatal("com NOWPAYMENTS_API_KEY devia ter a cripto e os mínimos")
	}
	providers, _ = creditosProviders("", "np_x", "")
	if len(providers) != 1 {
		t.Fatalf("só cripto = %v", providers)
	}
}
