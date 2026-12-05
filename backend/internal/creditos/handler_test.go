package creditos

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

// fakeSource: o serviço visto pelo handler, com respostas programáveis.
type fakeSource struct {
	err        error
	view       View
	topUp      TopUp
	coins      []Coin
	entries    []Entry
	syncErr    error
	gotInput   CreateInput
	gotBefore  int64
	gotID      string
	gotUser    string
	providerOf []string
	paymentOf  []string
	intentOf   []string
	gotSeen    []int64
}

func (f *fakeSource) View(_ context.Context, userID string) (View, error) {
	f.gotUser = userID
	return f.view, f.err
}

func (f *fakeSource) Entries(_ context.Context, _ string, before int64) ([]Entry, error) {
	f.gotBefore = before
	return f.entries, f.err
}

func (f *fakeSource) Coins(context.Context) ([]Coin, error) { return f.coins, f.err }

// Visible: sem prévia do time (previa_test.go testa com ela).
func (f *fakeSource) Visible(string) bool { return true }

func (f *fakeSource) CreateTopUp(_ context.Context, _ string, in CreateInput) (TopUp, error) {
	f.gotInput = in
	return f.topUp, f.err
}

func (f *fakeSource) TopUpStatus(_ context.Context, _, id string) (TopUp, error) {
	f.gotID = id
	return f.topUp, f.err
}

func (f *fakeSource) SyncByProviderRef(_ context.Context, provider, ref string) error {
	f.providerOf = append(f.providerOf, provider+":"+ref)
	return f.syncErr
}

func (f *fakeSource) SyncByPaymentRef(_ context.Context, ref string) error {
	f.paymentOf = append(f.paymentOf, ref)
	return f.syncErr
}

func newRouter(src *fakeSource, stripeSecret, ipnSecret string) *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	h := NewHandler(src, stripeSecret, ipnSecret)
	Routes(r.Group("/api"), h, func(c *gin.Context) { c.Set("userID", "u1"); c.Next() })
	return r
}

func do(r *gin.Engine, method, path, body string, headers map[string]string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	return w
}

func decode(t *testing.T, w *httptest.ResponseRecorder) map[string]any {
	t.Helper()
	var m map[string]any
	if err := json.Unmarshal(w.Body.Bytes(), &m); err != nil {
		t.Fatalf("corpo %q: %v", w.Body.String(), err)
	}
	return m
}

func TestErrosViramStatusECodigo(t *testing.T) {
	casos := []struct {
		err    error
		status int
		code   string
	}{
		{ErrDisabled, 503, "disabled"},
		{ErrProviderOff, 503, "disabled"},
		{ErrInvalidAmount, 400, "invalid_amount"},
		{ErrInvalidCoin, 400, "invalid_coin"},
		{fmt.Errorf("criar cobrança: %w", ErrBelowMinimum), 422, "below_minimum"},
		{&NotEligibleError{Reason: BlockedGuest}, 403, "not_eligible"},
		{ErrTooManyPending, 429, "too_many_pending"},
		{ErrNotFound, 404, "not_found"},
		{errors.New("banco caiu"), 500, ""},
	}
	for _, c := range casos {
		src := &fakeSource{err: c.err}
		w := do(newRouter(src, "", ""), http.MethodPost, "/api/creditos/recargas", `{"amount_cents":1000}`, nil)
		if w.Code != c.status {
			t.Errorf("%v: status %d, quer %d", c.err, w.Code, c.status)
			continue
		}
		body := decode(t, w)
		if c.code == "" {
			if body["error"] != "erro interno" || strings.Contains(w.Body.String(), "banco") {
				t.Errorf("500 vazou detalhe: %s", w.Body.String())
			}
			continue
		}
		if body["code"] != c.code {
			t.Errorf("%v: code %v, quer %s", c.err, body["code"], c.code)
		}
		if c.code == "not_eligible" && body["blocked"] != BlockedGuest {
			t.Errorf("sem motivo do bloqueio: %v", body)
		}
	}
}

func TestRotasComLogin(t *testing.T) {
	src := &fakeSource{
		view:    View{Enabled: true, BalanceCents: 700},
		topUp:   TopUp{ID: "r1", Provider: ProviderStripe, AmountCents: 1000, Status: StatusPending, URL: "https://checkout.stripe.com/x"},
		coins:   []Coin{{Code: "btc", Label: "Bitcoin", Network: "Bitcoin", MinCents: 6000}},
		entries: []Entry{{ID: 9, Kind: KindTopUp, AmountCents: 1000, Method: "pix"}},
	}
	r := newRouter(src, "", "")
	if w := do(r, http.MethodGet, "/api/creditos", "", nil); w.Code != 200 || decode(t, w)["balance_cents"] != float64(700) || src.gotUser != "u1" {
		t.Fatalf("view: %d %s", w.Code, w.Body.String())
	}
	if w := do(r, http.MethodGet, "/api/creditos/lancamentos?antes=42", "", nil); w.Code != 200 || src.gotBefore != 42 || len(decode(t, w)["entries"].([]any)) != 1 {
		t.Fatalf("extrato: %d %s", w.Code, w.Body.String())
	}
	if w := do(r, http.MethodGet, "/api/creditos/lancamentos", "", nil); w.Code != 200 || src.gotBefore != 0 {
		t.Fatalf("extrato do começo: %d", w.Code)
	}
	if w := do(r, http.MethodGet, "/api/creditos/lancamentos?antes=abc", "", nil); w.Code != 400 {
		t.Fatalf("antes inválido: %d", w.Code)
	}
	if w := do(r, http.MethodGet, "/api/creditos/cripto/moedas", "", nil); w.Code != 200 || len(decode(t, w)["coins"].([]any)) != 1 {
		t.Fatalf("moedas: %d %s", w.Code, w.Body.String())
	}
	w := do(r, http.MethodPost, "/api/creditos/recargas", `{"amount_cents":1000,"provider":"nowpayments","coin":"btc"}`, nil)
	if w.Code != 201 || decode(t, w)["url"] != "https://checkout.stripe.com/x" || src.gotInput != (CreateInput{AmountCents: 1000, Provider: ProviderNowPayments, Coin: "btc"}) {
		t.Fatalf("criar: %d %s %+v", w.Code, w.Body.String(), src.gotInput)
	}
	if w := do(r, http.MethodPost, "/api/creditos/recargas", `não é json`, nil); w.Code != 400 {
		t.Fatalf("sem JSON: %d", w.Code)
	}
	if w := do(r, http.MethodGet, "/api/creditos/recargas/r1", "", nil); w.Code != 200 || src.gotID != "r1" || decode(t, w)["status"] != "pending" {
		t.Fatalf("status: %d %s", w.Code, w.Body.String())
	}
}

func TestRotasExigemLogin(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(&fakeSource{}, "", ""), func(c *gin.Context) { c.AbortWithStatus(http.StatusUnauthorized) })
	for _, p := range []string{"/api/creditos", "/api/creditos/lancamentos", "/api/creditos/cripto/moedas", "/api/creditos/recargas/r1"} {
		if w := do(r, http.MethodGet, p, "", nil); w.Code != http.StatusUnauthorized {
			t.Errorf("%s sem login: %d", p, w.Code)
		}
	}
}
