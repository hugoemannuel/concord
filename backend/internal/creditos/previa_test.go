package creditos

import (
	"errors"
	"net/http"
	"testing"

	"github.com/gin-gonic/gin"
)

// previaEnv: créditos em prévia do time (a e b); c é amigo de a, com conta
// real, saldo e extrato, mas fora do time.
func previaEnv(t *testing.T) (*env, string, string, string) {
	t.Helper()
	e, friends := newTransferEnv()
	team := map[string]bool{"a": true, "b": true}
	e.svc = NewService(e.store, e.pub, map[string]Provider{ProviderStripe: e.stripe},
		Options{AppURL: "https://app.salinha/", Now: e.clock.now, Mins: e.mins, Friends: friends,
			Visible: func(id string) bool { return team[id] }})
	a, b, c := e.verified("a"), e.verified("b"), e.verified("c")
	friends.befriend(a, b)
	friends.befriend(a, c)
	e.store.balances[a] = 1000
	e.store.add(Entry{UserID: c, Kind: KindTopUp, AmountCents: 500})
	return e, a, b, c
}

func TestPreviaForaDoTimeVeOsCreditosDesligadosEVazios(t *testing.T) {
	e, _, _, c := previaEnv(t)
	v, err := e.svc.View(ctx, c)
	if err != nil {
		t.Fatal(err)
	}
	if v.Enabled || v.CanTopUp || v.Providers.Stripe || v.BalanceCents != 0 || len(v.Entries) != 0 || len(v.Pending) != 0 || v.Entries == nil || v.Pending == nil {
		t.Fatalf("fora do time = %+v", v)
	}
	if e.svc.Visible(c) {
		t.Fatal("fora do time não vê")
	}
}

func TestPreviaTimeVeOsCreditosComoAntes(t *testing.T) {
	e, a, b, _ := previaEnv(t)
	v, err := e.svc.View(ctx, a)
	if err != nil || !v.Enabled || !v.CanTopUp || v.BalanceCents != 1000 || !e.svc.Visible(a) {
		t.Fatalf("time = %+v, %v", v, err)
	}
	if _, err := send(e, a, TransferInput{ToUserID: b, AmountCents: 300, Key: "chave-0001"}); err != nil {
		t.Fatalf("transferir dentro do time: %v", err)
	}
	if _, err := e.svc.CreateTopUp(ctx, a, CreateInput{AmountCents: 1000, GiftTo: b}); err != nil {
		t.Fatalf("presente dentro do time: %v", err)
	}
}

func TestPreviaNaoEnviaNemPresenteiaQuemEstaForaDoTime(t *testing.T) {
	e, a, _, c := previaEnv(t)
	if _, err := send(e, a, TransferInput{ToUserID: c, AmountCents: 300, Key: "chave-0001"}); !errors.Is(err, ErrRecipientNotEligible) {
		t.Fatalf("transferir para fora do time = %v", err)
	}
	if _, err := e.svc.CreateTopUp(ctx, a, CreateInput{AmountCents: 1000, GiftTo: c}); !errors.Is(err, ErrRecipientNotEligible) {
		t.Fatalf("presentear fora do time = %v", err)
	}
	if e.store.balances[a] != 1000 || len(e.pub.sent()) != 0 {
		t.Fatalf("nada pode mexer: saldo %d, avisos %v", e.store.balances[a], e.pub.sent())
	}
}

// O webhook ainda acerta a recarga de quem está fora (paga antes da
// prévia), mas o aviso do WS não chega: nenhuma tela aparece para ele.
func TestPreviaNaoAvisaQuemEstaForaDoTime(t *testing.T) {
	e, a, _, c := previaEnv(t)
	for _, user := range []string{a, c} {
		e.svc.publish("r-"+user, Committed{UserID: user, CreditedTo: user, StatusChanged: true, Status: StatusPaid, Inserted: []Entry{{}}, Balance: 100})
	}
	for _, ev := range e.pub.sent() {
		if ev.user == c {
			t.Fatalf("aviso para fora do time: %+v", ev)
		}
	}
	if len(e.pub.sent()) != 2 {
		t.Fatalf("o time recebe recarga e saldo: %+v", e.pub.sent())
	}
}

func TestSemPreviaTodoMundoVe(t *testing.T) {
	e := newEnv(true, false)
	c := e.verified("c")
	v, err := e.svc.View(ctx, c)
	if err != nil || !v.Enabled || !e.svc.Visible(c) {
		t.Fatalf("sem prévia = %+v, %v", v, err)
	}
}

// As rotas com o serviço de verdade: fora do time, GET /creditos responde
// desligado e o resto 404 disabled; os webhooks seguem públicos.
func TestPreviaRotas(t *testing.T) {
	e, a, _, c := previaEnv(t)
	gin.SetMode(gin.TestMode)
	r := gin.New()
	Routes(r.Group("/api"), NewHandler(e.svc, "", ""), func(ctx *gin.Context) { ctx.Set("userID", ctx.GetHeader("X-User")); ctx.Next() })
	as := func(user string) map[string]string { return map[string]string{"X-User": user} }

	w := do(r, http.MethodGet, "/api/creditos", "", as(c))
	if out := decode(t, w); w.Code != 200 || out["enabled"] != false || out["balance_cents"] != float64(0) {
		t.Fatalf("view fora do time: %d %v", w.Code, out)
	}
	routes := []struct{ method, path, body string }{
		{http.MethodGet, "/api/creditos/lancamentos", ""},
		{http.MethodGet, "/api/creditos/cripto/moedas", ""},
		{http.MethodPost, "/api/creditos/recargas", `{"amount_cents":1000}`},
		{http.MethodPost, "/api/creditos/transferencias", `{"to_user_id":"a","amount_cents":100,"key":"chave-0001"}`},
		{http.MethodGet, "/api/creditos/recargas/r1", ""},
	}
	for _, rt := range routes {
		w := do(r, rt.method, rt.path, rt.body, as(c))
		if out := decode(t, w); w.Code != 404 || out["code"] != "disabled" {
			t.Errorf("%s %s fora do time: %d %v", rt.method, rt.path, w.Code, out)
		}
	}
	if w := do(r, http.MethodGet, "/api/creditos/lancamentos", "", as(a)); w.Code != 200 {
		t.Fatalf("extrato do time: %d %s", w.Code, w.Body.String())
	}
	if w := do(r, http.MethodPost, "/api/creditos/webhook/stripe", `{}`, nil); w.Code != http.StatusServiceUnavailable {
		t.Fatalf("webhook sem segredo segue 503 (não 404): %d", w.Code)
	}
}
