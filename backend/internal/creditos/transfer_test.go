package creditos

import (
	"context"
	"errors"
	"strings"
	"testing"
)

// pair: dois amigos com conta real; a comprou 10 pontos.
func pair(t *testing.T) (*env, *fakeFriends, string, string) {
	t.Helper()
	e, friends := newTransferEnv()
	a, b := e.verified("a"), e.verified("b")
	friends.befriend(a, b)
	e.store.buy(a, 1000)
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
		{"abaixo de 1 ponto", nil, with(func(in *TransferInput) { in.AmountCents = 99 }), ErrInvalidAmount},
		{"fração de ponto", nil, with(func(in *TransferInput) { in.AmountCents = 250 }), ErrInvalidAmount},
		{"mensagem longa", nil, with(func(in *TransferInput) { in.Message = strings.Repeat("a", 81) }), ErrInvalidMessage},
		{"chave inválida", nil, with(func(in *TransferInput) { in.Key = "" }), ErrInvalidKey},
		{"chave com dois-pontos", nil, with(func(in *TransferInput) { in.Key = "chave:0001" }), ErrInvalidKey},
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
		{"acima do saldo", nil, with(func(in *TransferInput) { in.AmountCents = 1100 }), ErrInsufficient},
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
	e.store.buy("a", 1000)
	if _, err := send(e, "a", TransferInput{ToUserID: "b", AmountCents: 100, Key: "chave-0001"}); !errors.Is(err, ErrNotFriend) {
		t.Fatalf("erro = %v", err)
	}
}

// Qualquer ponto do saldo pode ser enviado, venha de onde vier: comprado,
// recebido de outra pessoa ou ganho em palpite (ADR 0088).
func TestTransferirQualquerPontoDoSaldo(t *testing.T) {
	t.Run("o lucro de palpite vai junto", func(t *testing.T) {
		e, _, a, b := pair(t)
		e.store.won(a, 5000)
		res, err := send(e, a, TransferInput{ToUserID: b, AmountCents: 6000, Key: "chave-0001"})
		if err != nil || res.BalanceCents != 0 || e.store.balances[b] != 6000 {
			t.Fatalf("transfer = %+v, %v (b = %d)", res, err, e.store.balances[b])
		}
	})
	t.Run("quem só recebeu passa adiante", func(t *testing.T) {
		e, friends, a, b := pair(t)
		c := e.verified("c")
		friends.befriend(b, c)
		if _, err := send(e, a, TransferInput{ToUserID: b, AmountCents: 1000, Key: "chave-0001"}); err != nil {
			t.Fatal(err)
		}
		res, err := send(e, b, TransferInput{ToUserID: c, AmountCents: 1000, Key: "chave-0002"})
		if err != nil || res.BalanceCents != 0 || e.store.balances[c] != 1000 {
			t.Fatalf("transfer = %+v, %v (c = %d)", res, err, e.store.balances[c])
		}
	})
}

// O GET /creditos manda o mínimo da transferência (os apps instalados leem
// o campo); o teto é o saldo.
func TestViewMostraOMinimoDaTransferencia(t *testing.T) {
	e := newEnv(true, false)
	e.verified("a")
	e.store.buy("a", 1000)
	e.store.won("a", 3000)
	v, err := e.svc.View(context.Background(), "a")
	if err != nil || v.TransferMinCents != TransferMinCents || v.BalanceCents != 4000 {
		t.Fatalf("view = %+v, %v", v, err)
	}
}
