package creditos

import (
	"encoding/json"
	"errors"
	"strings"
	"testing"
)

// giftEnv: a paga, b é amigo de a; os dois com conta real.
func giftEnv(t *testing.T) (*env, *fakeFriends, string, string) {
	t.Helper()
	e, friends := newTransferEnv()
	a, b := e.verified("a"), e.verified("b")
	friends.befriend(a, b)
	return e, friends, a, b
}

func TestPresenteCriaRecargaDeQuemPaga(t *testing.T) {
	e, _, a, b := giftEnv(t)
	tu, err := e.svc.CreateTopUp(ctx, a, CreateInput{AmountCents: 1000, GiftTo: b})
	if err != nil || tu.BeneficiaryID != b || !tu.Gift {
		t.Fatalf("recarga = %+v, %v", tu, err)
	}
	saved, _ := e.store.TopUp(ctx, tu.ID)
	if saved.UserID != a || saved.BeneficiaryID != b || !saved.Gift {
		t.Fatalf("gravada = %+v", saved)
	}
	raw, _ := json.Marshal(tu)
	if !strings.Contains(string(raw), `"gift_to":"b"`) {
		t.Fatalf("JSON sem gift_to: %s", raw)
	}
	// A recarga e as pendências contam para quem paga.
	if n, _ := e.store.CountPending(ctx, a, t0); n != 1 {
		t.Fatalf("pendentes de quem paga = %d", n)
	}
	normal, err := e.svc.CreateTopUp(ctx, a, CreateInput{AmountCents: 1000})
	if err != nil || normal.Gift || normal.BeneficiaryID != "" {
		t.Fatalf("recarga normal = %+v, %v", normal, err)
	}
}

func TestPresenteRecusadoNaCriacao(t *testing.T) {
	cases := []struct {
		name  string
		to    string
		setup func(e *env)
		want  error
	}{
		{"para si mesmo", "a", nil, ErrSameUser},
		{"não é amigo", "c", nil, ErrNotFriend},
		{"amigo convidado", "b", func(e *env) { e.store.accounts["b"] = Account{IsGuest: true, EmailVerified: true} }, ErrRecipientNotEligible},
		{"amigo bot", "b", func(e *env) { e.store.accounts["b"] = Account{IsBot: true, EmailVerified: true} }, ErrRecipientNotEligible},
		{"amigo sem e-mail", "b", func(e *env) { e.store.accounts["b"] = Account{} }, ErrRecipientNotEligible},
		{"amigo excluído", "b", func(e *env) { delete(e.store.accounts, "b") }, ErrRecipientNotEligible},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			e, _, a, _ := giftEnv(t)
			e.verified("c")
			if c.setup != nil {
				c.setup(e)
			}
			if _, err := e.svc.CreateTopUp(ctx, a, CreateInput{AmountCents: 1000, GiftTo: c.to}); !errors.Is(err, c.want) {
				t.Fatalf("erro = %v, queria %v", err, c.want)
			}
			if len(e.stripe.created) != 0 || len(e.store.topUps) != 0 {
				t.Fatal("recusa criou recarga ou cobrança")
			}
		})
	}
}

// Pago: o crédito (tipo presente) entra em quem ganhou, com quem pagou de
// contraparte; o status vai para quem pagou e o saldo para quem ganhou. O
// estorno depois tira de quem ganhou.
func TestPresentePagoCreditaQuemGanhouEEstornoTiraDele(t *testing.T) {
	e, _, a, b := giftEnv(t)
	tu, err := e.svc.CreateTopUp(ctx, a, CreateInput{AmountCents: 1000, GiftTo: b})
	if err != nil {
		t.Fatal(err)
	}
	saved, _ := e.store.TopUp(ctx, tu.ID)
	e.stripe.set(saved.ProviderRef, paidFor(saved))
	if err := e.svc.SyncByProviderRef(ctx, ProviderStripe, saved.ProviderRef); err != nil {
		t.Fatal(err)
	}
	if e.store.balances[b] != 1000 || e.store.balances[a] != 0 {
		t.Fatalf("saldos: a %d, b %d", e.store.balances[a], e.store.balances[b])
	}
	list, _ := e.store.Entries(ctx, b, 0, 10)
	if len(list) != 1 || list[0].Kind != KindGift || list[0].CounterpartID != a {
		t.Fatalf("extrato de quem ganhou = %+v", list)
	}
	// O status para quem pagou; o saldo e o aviso de presente para quem ganhou.
	sent := e.pub.sent()
	if len(sent) != 3 || sent[0].user != a || sent[0].typ != EventTopUp || sent[1].user != b || sent[1].typ != EventBalance ||
		sent[1].payload["balance_cents"] != float64(1000) || sent[2].user != b || sent[2].typ != EventGift {
		t.Fatalf("eventos = %+v", sent)
	}

	st := paidFor(saved)
	st.Refunds = []Refund{{Ref: "re_1", Cents: 1000, State: RefundDone}}
	e.stripe.set(saved.ProviderRef, st)
	if err := e.svc.SyncByPaymentRef(ctx, "pi_"+saved.ID); err != nil {
		t.Fatal(err)
	}
	if e.store.balances[b] != 0 || e.store.balances[a] != 0 {
		t.Fatalf("depois do estorno: a %d, b %d", e.store.balances[a], e.store.balances[b])
	}
	if got, _ := e.store.TopUp(ctx, saved.ID); got.Status != StatusRefunded {
		t.Fatalf("status = %s", got.Status)
	}
}
