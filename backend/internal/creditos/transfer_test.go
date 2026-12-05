package creditos

import (
	"context"
	"errors"
	"strings"
	"testing"
)

// pair: dois amigos com conta real; a tem R$ 10.
func pair(t *testing.T) (*env, *fakeFriends, string, string) {
	t.Helper()
	e, friends := newTransferEnv()
	a, b := e.verified("a"), e.verified("b")
	friends.befriend(a, b)
	e.store.balances[a] = 1000
	return e, friends, a, b
}

func send(e *env, from string, in TransferInput) (TransferResult, error) {
	return e.svc.Transfer(context.Background(), from, in)
}

func TestTransferirEntreAmigos(t *testing.T) {
	e, _, a, b := pair(t)
	in := TransferInput{ToUserID: b, AmountCents: 300, Message: "  valeu  ", Key: "chave-0001"}
	res, err := send(e, a, in)
	if err != nil || res.BalanceCents != 700 || res.Entry.Kind != KindTransferOut || res.Entry.Message != "valeu" {
		t.Fatalf("transfer = %+v, %v", res, err)
	}
	if e.store.balances[b] != 300 {
		t.Fatalf("saldo de b = %d", e.store.balances[b])
	}
	got := map[string]any{}
	for _, ev := range e.pub.sent() {
		if ev.typ == EventBalance {
			got[ev.user] = ev.payload["balance_cents"]
		}
	}
	if got[a] != float64(700) || got[b] != float64(300) {
		t.Fatalf("avisos de saldo = %v", got)
	}
	// A mesma chave de novo: devolve o resultado, sem mover nem avisar (os
	// dois saldos e o presente de quem recebeu, da primeira vez).
	again, err := send(e, a, in)
	if err != nil || again.Entry.ID != res.Entry.ID || again.BalanceCents != 700 || e.store.balances[b] != 300 || len(e.pub.sent()) != 3 {
		t.Fatalf("repetida = %+v, %v (avisos %d)", again, err, len(e.pub.sent()))
	}
}

func TestTransferirRecusas(t *testing.T) {
	ok := TransferInput{ToUserID: "b", AmountCents: 100, Key: "chave-0001"}
	with := func(f func(*TransferInput)) TransferInput {
		in := ok
		f(&in)
		return in
	}
	cases := []struct {
		name  string
		setup func(e *env, friends *fakeFriends)
		in    TransferInput
		want  error
	}{
		{"valor zero", nil, with(func(in *TransferInput) { in.AmountCents = 0 }), ErrInvalidAmount},
		{"valor negativo", nil, with(func(in *TransferInput) { in.AmountCents = -100 }), ErrInvalidAmount},
		{"abaixo de R$ 1", nil, with(func(in *TransferInput) { in.AmountCents = 99 }), ErrInvalidAmount},
		{"mensagem longa", nil, with(func(in *TransferInput) { in.Message = strings.Repeat("a", 81) }), ErrInvalidMessage},
		{"chave inválida", nil, with(func(in *TransferInput) { in.Key = "" }), ErrInvalidKey},
		{"para si mesmo", nil, with(func(in *TransferInput) { in.ToUserID = "a" }), ErrSameUser},
		{"remetente convidado", func(e *env, _ *fakeFriends) { e.store.accounts["a"] = Account{IsGuest: true, EmailVerified: true} }, ok, ErrNotEligible},
		{"remetente bot", func(e *env, _ *fakeFriends) { e.store.accounts["a"] = Account{IsBot: true, EmailVerified: true} }, ok, ErrNotEligible},
		{"remetente sem e-mail", func(e *env, _ *fakeFriends) { e.store.accounts["a"] = Account{} }, ok, ErrNotEligible},
		{"não são amigos", nil, with(func(in *TransferInput) { in.ToUserID = "c" }), ErrNotFriend},
		{"amizades fora do ar", func(_ *env, f *fakeFriends) { f.err = errFriendsDown }, ok, errFriendsDown},
		{"destino convidado", func(e *env, _ *fakeFriends) { e.store.accounts["b"] = Account{IsGuest: true, EmailVerified: true} }, ok, ErrRecipientNotEligible},
		{"destino bot", func(e *env, _ *fakeFriends) { e.store.accounts["b"] = Account{IsBot: true, EmailVerified: true} }, ok, ErrRecipientNotEligible},
		{"destino sem e-mail", func(e *env, _ *fakeFriends) { e.store.accounts["b"] = Account{} }, ok, ErrRecipientNotEligible},
		{"destino excluído", func(e *env, _ *fakeFriends) { delete(e.store.accounts, "b") }, ok, ErrRecipientNotEligible},
		{"acima do saldo", nil, with(func(in *TransferInput) { in.AmountCents = 1001 }), ErrInsufficient},
		{"saldo negativo", func(e *env, _ *fakeFriends) { e.store.balances["a"] = -50 }, ok, ErrInsufficient},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			e, friends, a, _ := pair(t)
			e.verified("c")
			if c.setup != nil {
				c.setup(e, friends)
			}
			before := e.store.balances[a]
			if _, err := send(e, a, c.in); !errors.Is(err, c.want) {
				t.Fatalf("erro = %v, queria %v", err, c.want)
			}
			if e.store.balances[a] != before || e.store.balances["b"] != 0 || len(e.pub.sent()) != 0 {
				t.Fatal("recusa mexeu no saldo ou avisou")
			}
		})
	}
}

// Sem a consulta de amizade ligada, ninguém é amigo de ninguém.
func TestTransferirSemAmizadesLigadas(t *testing.T) {
	e := newEnv(true, false)
	e.verified("a")
	e.verified("b")
	e.store.balances["a"] = 1000
	if _, err := send(e, "a", TransferInput{ToUserID: "b", AmountCents: 100, Key: "chave-0001"}); !errors.Is(err, ErrNotFriend) {
		t.Fatalf("erro = %v", err)
	}
}

func TestViewMostraOMinimoDaTransferencia(t *testing.T) {
	e := newEnv(true, false)
	e.verified("a")
	v, err := e.svc.View(context.Background(), "a")
	if err != nil || v.TransferMinCents != TransferMinCents {
		t.Fatalf("view = %+v, %v", v, err)
	}
}
