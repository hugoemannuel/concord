package nowpayments

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

const testKey = "np_segredo"

type call struct {
	method, path, query, key string
	body                     map[string]any
}

// fakeAPI responde por caminho (com o status de failing, se houver) e
// grava cada pedido.
func fakeAPI(t *testing.T, routes map[string]string, failing map[string]int) (*Client, *[]call) {
	t.Helper()
	var calls []call
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		raw, _ := io.ReadAll(r.Body)
		c := call{method: r.Method, path: r.URL.Path, query: r.URL.RawQuery, key: r.Header.Get("x-api-key")}
		if len(raw) > 0 {
			dec := json.NewDecoder(strings.NewReader(string(raw)))
			dec.UseNumber()
			_ = dec.Decode(&c.body)
		}
		calls = append(calls, c)
		if status, ok := failing[r.URL.Path]; ok {
			w.WriteHeader(status)
		}
		_, _ = w.Write([]byte(routes[r.URL.Path]))
	}))
	t.Cleanup(srv.Close)
	return NewWithBase(testKey, srv.URL, srv.Client()), &calls
}

// Respostas reais da API (conferidas em 2026-12-03), com os ids trocados.
const invoiceJSON = `{"id":"6153922879","order_id":"r1","price_amount":"60.5","price_currency":"BRL","invoice_url":"https://nowpayments.io/payment/?iid=6153922879"}`

const invoicePaymentJSON = `{"payment_id":"5035468001","payment_status":"waiting","pay_address":"0xabc","price_amount":60.5,"price_currency":"brl",
	"pay_amount":10.74004665,"pay_currency":"usdtbsc","order_id":"r1","payin_extra_id":null,"network":"bsc",
	"expiration_estimate_date":"2026-12-03T04:20:00.460Z"}`

func TestCreatePaymentFazOsDoisPedidos(t *testing.T) {
	c, calls := fakeAPI(t, map[string]string{"/invoice": invoiceJSON, "/invoice-payment": invoicePaymentJSON}, nil)
	p, err := c.CreatePayment(context.Background(), PaymentRequest{
		OrderID: "r1", PriceCents: 6050, Coin: "usdtbsc", Description: "Créditos Salinha",
		SuccessURL: "https://app/creditos/retorno?recarga=r1", CancelURL: "https://app/creditos/retorno?cancelada=1",
	})
	if err != nil {
		t.Fatal(err)
	}
	if len(*calls) != 2 {
		t.Fatalf("pedidos = %+v", *calls)
	}
	inv, ip := (*calls)[0], (*calls)[1]
	if inv.method != http.MethodPost || inv.path != "/invoice" || inv.key != testKey {
		t.Fatalf("fatura = %+v", inv)
	}
	wantInv := map[string]string{"price_amount": "60.50", "price_currency": "brl", "order_id": "r1", "order_description": "Créditos Salinha",
		"success_url": "https://app/creditos/retorno?recarga=r1", "cancel_url": "https://app/creditos/retorno?cancelada=1"}
	for k, v := range wantInv {
		if got := toString(inv.body[k]); got != v {
			t.Errorf("fatura %s = %q, quer %q", k, got, v)
		}
	}
	if ip.path != "/invoice-payment" || toString(ip.body["iid"]) != "6153922879" || toString(ip.body["pay_currency"]) != "usdtbsc" || ip.key != testKey {
		t.Fatalf("pagamento = %+v", ip)
	}
	want := Payment{ID: "5035468001", InvoiceID: "6153922879", Status: "waiting", OrderID: "r1", PriceCurrency: "brl", PriceCents: 6050,
		PayCurrency: "usdtbsc", PayAmount: "10.74004665", PayAddress: "0xabc", Network: "bsc",
		InvoiceURL: "https://nowpayments.io/payment/?iid=6153922879&paymentId=5035468001",
		ExpiresAt:  time.Date(2026, 12, 3, 4, 20, 0, 460e6, time.UTC)}
	if p != want {
		t.Fatalf("pagamento =\n%+v\nquer\n%+v", p, want)
	}
}

func toString(v any) string {
	switch x := v.(type) {
	case string:
		return x
	case json.Number:
		return x.String()
	}
	return ""
}

func TestPaymentLeIdNumericoEStatus(t *testing.T) {
	c, calls := fakeAPI(t, map[string]string{"/payment/5035468001": `{"payment_id":5035468001,"invoice_id":6153922879,"payment_status":"finished",
		"pay_address":"0xabc","payin_extra_id":"memo1","price_amount":60.5,"price_currency":"BRL","pay_amount":10.74004665,"pay_currency":"usdtbsc","order_id":"r1"}`}, nil)
	p, err := c.Payment(context.Background(), "5035468001")
	if err != nil {
		t.Fatal(err)
	}
	if (*calls)[0].method != http.MethodGet {
		t.Fatalf("pedido = %+v", (*calls)[0])
	}
	if p.ID != "5035468001" || p.InvoiceID != "6153922879" || p.Status != "finished" || p.OrderID != "r1" || p.PriceCents != 6050 ||
		p.PriceCurrency != "brl" || p.PayAmount != "10.74004665" || p.Memo != "memo1" || !p.ExpiresAt.IsZero() || p.InvoiceURL != "" {
		t.Fatalf("pagamento = %+v", p)
	}
}

// actually_paid: o que chegou de fato, na moeda do pagamento (número ou
// texto na API; null/ausente = "").
func TestPaymentLeOQueChegou(t *testing.T) {
	casos := map[string]string{`10.5`: "10.5", `"7.00000001"`: "7.00000001", `0`: "0", `null`: ""}
	for raw, want := range casos {
		c, _ := fakeAPI(t, map[string]string{"/payment/55": `{"payment_id":55,"payment_status":"partially_paid","price_amount":60,"price_currency":"brl",
			"pay_amount":10.74004665,"actually_paid":` + raw + `,"pay_currency":"usdtbsc","order_id":"r1"}`}, nil)
		p, err := c.Payment(context.Background(), "55")
		if err != nil || p.ActuallyPaid != want || p.PayAmount != "10.74004665" {
			t.Errorf("%s: pagamento = %+v, %v", raw, p, err)
		}
	}
}

func TestMinAmountBRLArredondaParaCima(t *testing.T) {
	c, calls := fakeAPI(t, map[string]string{"/min-amount": `{"currency_from":"xmr","currency_to":"false","min_amount":0.11,"fiat_equivalent":82.13341766}`}, nil)
	cents, err := c.MinAmountBRL(context.Background(), "xmr")
	if err != nil || cents != 8214 {
		t.Fatalf("mínimo = %d, %v", cents, err)
	}
	if q := (*calls)[0].query; q != "currency_from=xmr&fiat_equivalent=brl" {
		t.Fatalf("query = %q", q)
	}
}

func TestCentsOf(t *testing.T) {
	casos := []struct {
		in   string
		ceil bool
		want int
	}{
		{"60", false, 6000}, {"60.5", false, 6050}, {"60.50", false, 6050}, {"60.505", false, 6051}, {"60.504", false, 6050},
		{"82.13341766", true, 8214}, {"82.10", true, 8210}, {"82.1", true, 8210}, {"82.100001", true, 8211}, {"0.01", true, 1},
	}
	for _, c := range casos {
		if got, err := centsOf(c.in, c.ceil); err != nil || got != c.want {
			t.Errorf("centsOf(%q, %v) = %d, %v; quer %d", c.in, c.ceil, got, err, c.want)
		}
	}
	if _, err := centsOf("abc", false); err == nil {
		t.Error("texto devia dar erro")
	}
}

func TestErroDeMinimoViraErrBelowMinimum(t *testing.T) {
	c, _ := fakeAPI(t, map[string]string{"/invoice": invoiceJSON, "/invoice-payment": `{"status":false,"statusCode":400,"code":"AMOUNT_MINIMAL_ERROR","message":"amountTo is too small"}`}, map[string]int{"/invoice-payment": 400})
	_, err := c.CreatePayment(context.Background(), PaymentRequest{OrderID: "r1", PriceCents: 500, Coin: "btc"})
	if !errors.Is(err, ErrBelowMinimum) {
		t.Fatalf("erro = %v", err)
	}
}

func TestErroTrazAMensagemENaoAChave(t *testing.T) {
	c, _ := fakeAPI(t, map[string]string{"/payment/1": `{"status":false,"statusCode":403,"code":"INVALID_API_KEY","message":"Invalid api key"}`}, map[string]int{"/payment/1": 403})
	_, err := c.Payment(context.Background(), "1")
	if err == nil || !strings.Contains(err.Error(), "Invalid api key") || !strings.Contains(err.Error(), "HTTP 403") || strings.Contains(err.Error(), testKey) {
		t.Fatalf("erro = %v", err)
	}
	if errors.Is(err, ErrBelowMinimum) {
		t.Fatal("erro comum não é de mínimo")
	}
}

func TestErroDeRede(t *testing.T) {
	c := NewWithBase(testKey, "http://127.0.0.1:1", http.DefaultClient)
	if _, err := c.MinAmountBRL(context.Background(), "btc"); err == nil || strings.Contains(err.Error(), testKey) {
		t.Fatalf("erro = %v", err)
	}
}

func TestNewUsaAAPIDaNOWPayments(t *testing.T) {
	if c := New("k"); c.base != "https://api.nowpayments.io/v1" || c.http == nil {
		t.Fatalf("cliente = %+v", c)
	}
}
