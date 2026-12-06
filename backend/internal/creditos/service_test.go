package creditos

import (
	"context"
	"encoding/json"
	"errors"
	"testing"
	"time"
)

var ctx = context.Background()

func TestViewDesligadoAindaMostraOSaldo(t *testing.T) {
	e := newEnv(false, false)
	me := e.verified("u1")
	e.store.balances[me] = 700
	v, err := e.svc.View(ctx, me)
	if err != nil {
		t.Fatal(err)
	}
	if v.Enabled || v.CanTopUp || v.Providers.Stripe || v.Providers.Crypto || v.BalanceCents != 700 {
		t.Fatalf("view = %+v", v)
	}
	raw, _ := json.Marshal(v)
	var m map[string]any
	_ = json.Unmarshal(raw, &m)
	for _, k := range []string{"enabled", "providers", "can_top_up", "blocked", "balance_cents", "min_cents", "max_cents", "presets", "entries", "pending"} {
		if _, ok := m[k]; !ok {
			t.Errorf("JSON sem %q: %s", k, raw)
		}
	}
	if m["entries"] == nil || m["pending"] == nil {
		t.Errorf("listas vazias devem sair como []: %s", raw)
	}
}

func TestViewLigado(t *testing.T) {
	e := newEnv(true, true)
	me := e.verified("u1")
	if _, err := e.svc.CreateTopUp(ctx, me, CreateInput{AmountCents: 1000}); err != nil {
		t.Fatal(err)
	}
	v, err := e.svc.View(ctx, me)
	if err != nil {
		t.Fatal(err)
	}
	if !v.Enabled || !v.CanTopUp || v.Blocked != "" || !v.Providers.Stripe || !v.Providers.Crypto || v.MinCents != 500 || v.MaxCents != 100000 || len(v.Presets) != 4 || len(v.Pending) != 1 {
		t.Fatalf("view = %+v", v)
	}
}

func TestBloqueiosDaConta(t *testing.T) {
	casos := []struct {
		acc  Account
		want string
	}{
		{Account{IsBot: true, IsGuest: true}, BlockedBot},
		{Account{IsGuest: true, EmailVerified: true}, BlockedGuest},
		{Account{}, BlockedEmail},
	}
	for _, c := range casos {
		e := newEnv(true, false)
		e.store.accounts["u1"] = c.acc
		v, err := e.svc.View(ctx, "u1")
		if err != nil || v.Blocked != c.want || v.CanTopUp {
			t.Errorf("%s: view = %+v, %v", c.want, v, err)
		}
		_, err = e.svc.CreateTopUp(ctx, "u1", CreateInput{AmountCents: 1000})
		if !errors.Is(err, ErrNotEligible) || BlockedReason(err) != c.want {
			t.Errorf("%s: criar = %v (motivo %q)", c.want, err, BlockedReason(err))
		}
	}
	if BlockedReason(errors.New("outro")) != "" {
		t.Error("erro comum não tem motivo")
	}
}

func TestCriarValidaAntesDoProvedor(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	if _, err := e.svc.CreateTopUp(ctx, me, CreateInput{AmountCents: 1050}); !errors.Is(err, ErrInvalidAmount) {
		t.Fatal("com centavos devia ser recusado")
	}
	if _, err := e.svc.CreateTopUp(ctx, me, CreateInput{AmountCents: 499}); !errors.Is(err, ErrInvalidAmount) {
		t.Fatalf("499: %v", err)
	}
	if _, err := e.svc.CreateTopUp(ctx, me, CreateInput{AmountCents: 1000, Provider: "paypal"}); !errors.Is(err, ErrProviderOff) {
		t.Fatalf("desconhecido: %v", err)
	}
	if _, err := e.svc.CreateTopUp(ctx, me, CreateInput{AmountCents: 1000, Provider: ProviderNowPayments, Coin: "btc"}); !errors.Is(err, ErrProviderOff) {
		t.Fatalf("cripto desligada: %v", err)
	}
	for range MaxPending {
		if _, err := e.svc.CreateTopUp(ctx, me, CreateInput{AmountCents: 1000}); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := e.svc.CreateTopUp(ctx, me, CreateInput{AmountCents: 1000}); !errors.Is(err, ErrTooManyPending) {
		t.Fatalf("quarta: %v", err)
	}
	if len(e.stripe.created) != MaxPending {
		t.Fatalf("provedor chamado %d vezes", len(e.stripe.created))
	}
}

func TestCriarNoStripe(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	tu, err := e.svc.CreateTopUp(ctx, me, CreateInput{AmountCents: 2500})
	if err != nil {
		t.Fatal(err)
	}
	if tu.Status != StatusPending || tu.Provider != ProviderStripe || tu.URL != "https://pagar/ref_"+tu.ID || !tu.ExpiresAt.Equal(t0.Add(30*time.Minute)) || tu.AmountCents != 2500 {
		t.Fatalf("recarga = %+v", tu)
	}
	req := e.stripe.created[0]
	if req.TopUpID != tu.ID || req.AmountCents != 2500 || !req.ExpiresAt.Equal(t0.Add(31*time.Minute)) || req.Coin != "" ||
		req.SuccessURL != "https://app.salinha/creditos/retorno?recarga="+tu.ID || req.CancelURL != "https://app.salinha/creditos/retorno?cancelada=1" {
		t.Fatalf("pedido = %+v", req)
	}
	saved, _ := e.store.TopUp(ctx, tu.ID)
	if saved.ProviderRef != "ref_"+tu.ID || saved.URL != tu.URL || saved.UserID != me {
		t.Fatalf("gravada = %+v", saved)
	}
}

func TestProvedorForaAoCriar(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	e.stripe.createErr = errors.New("stripe: POST /v1/checkout/sessions: HTTP 500")
	_, err := e.svc.CreateTopUp(ctx, me, CreateInput{AmountCents: 1000})
	if err == nil || errors.Is(err, ErrNotFound) {
		t.Fatalf("erro = %v", err)
	}
	if n, _ := e.store.CountPending(ctx, me, e.clock.now()); n != 0 {
		t.Fatalf("sobrou %d pendente", n)
	}
	for _, tu := range e.store.topUps {
		if tu.Status != StatusFailed {
			t.Fatalf("recarga = %+v", tu)
		}
	}
}

func TestCriarEmCripto(t *testing.T) {
	e := newEnv(false, true)
	me := e.verified("u1")
	e.mins.mins["btc"] = 6000
	if _, err := e.svc.CreateTopUp(ctx, me, CreateInput{AmountCents: 10000, Provider: ProviderNowPayments}); !errors.Is(err, ErrInvalidCoin) {
		t.Fatalf("sem moeda: %v", err)
	}
	if _, err := e.svc.CreateTopUp(ctx, me, CreateInput{AmountCents: 10000, Provider: ProviderNowPayments, Coin: "doge"}); !errors.Is(err, ErrInvalidCoin) {
		t.Fatalf("moeda desconhecida: %v", err)
	}
	if _, err := e.svc.CreateTopUp(ctx, me, CreateInput{AmountCents: 5900, Provider: ProviderNowPayments, Coin: "btc"}); !errors.Is(err, ErrBelowMinimum) {
		t.Fatalf("abaixo do mínimo: %v", err)
	}
	if len(e.store.topUps) != 0 {
		t.Fatal("recusada antes de gravar")
	}
	exp := t0.Add(20 * time.Minute)
	e.crypto.expiresAt, e.crypto.pay = exp, &PayInfo{Amount: "0.0001", Currency: "btc", Address: "bc1x", Network: "btc"}
	tu, err := e.svc.CreateTopUp(ctx, me, CreateInput{AmountCents: 6000, Provider: ProviderNowPayments, Coin: "btc"})
	if err != nil {
		t.Fatal(err)
	}
	if tu.Provider != ProviderNowPayments || !tu.ExpiresAt.Equal(exp) || tu.Pay == nil || tu.Pay.Address != "bc1x" {
		t.Fatalf("recarga = %+v", tu)
	}
	if req := e.crypto.created[0]; req.Coin != "btc" || !req.ExpiresAt.Equal(t0.Add(60*time.Minute)) {
		t.Fatalf("pedido = %+v", req)
	}
}

func TestCriptoSemPrazoDoProvedorFicaCom60Min(t *testing.T) {
	e := newEnv(false, true)
	me := e.verified("u1")
	tu, err := e.svc.CreateTopUp(ctx, me, CreateInput{AmountCents: 6000, Provider: ProviderNowPayments, Coin: "xmr"})
	if err != nil || !tu.ExpiresAt.Equal(t0.Add(60*time.Minute)) {
		t.Fatalf("recarga = %+v, %v", tu, err)
	}
}

func TestMinimoRecusadoPeloProvedorFalhaARecarga(t *testing.T) {
	e := newEnv(false, true)
	me := e.verified("u1")
	e.mins.errs["eth"] = errors.New("fora do ar")
	e.crypto.createErr = ErrBelowMinimum
	_, err := e.svc.CreateTopUp(ctx, me, CreateInput{AmountCents: 1000, Provider: ProviderNowPayments, Coin: "eth"})
	if !errors.Is(err, ErrBelowMinimum) {
		t.Fatalf("erro = %v", err)
	}
	if n, _ := e.store.CountPending(ctx, me, e.clock.now()); n != 0 {
		t.Fatalf("sobrou %d pendente", n)
	}
}

func TestEntriesEDebit(t *testing.T) {
	e := newEnv(true, false)
	me := e.verified("u1")
	e.store.balances[me] = 1000
	if bal, err := e.svc.Debit(ctx, me, 300, "gasto:1", "teste"); err != nil || bal != 700 {
		t.Fatalf("debit = %d, %v", bal, err)
	}
	list, err := e.svc.Entries(ctx, me, 0)
	if err != nil || len(list) != 1 || list[0].AmountCents != -300 {
		t.Fatalf("extrato = %+v, %v", list, err)
	}
	if empty, err := e.svc.Entries(ctx, "ninguem", 0); err != nil || empty == nil || len(empty) != 0 {
		t.Fatalf("vazio = %#v, %v", empty, err)
	}
}
