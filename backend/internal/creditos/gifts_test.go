package creditos

import (
	"testing"
)

// giftEvents: os avisos de presente que saíram (creditos:presente).
func giftEvents(e *env) []sentEvent {
	var out []sentEvent
	for _, ev := range e.pub.sent() {
		if ev.typ == EventGift {
			out = append(out, ev)
		}
	}
	return out
}

// O envio do saldo avisa só quem recebeu, com o que a janela mostra (quem
// enviou, valor e mensagem). A repetição da mesma chave não avisa de novo.
func TestEnvioDoSaldoAvisaSoQuemRecebeu(t *testing.T) {
	e, friends := newTransferEnv()
	a, b := e.verified("a"), e.verified("b")
	friends.befriend(a, b)
	e.store.buy(a, 1000)
	e.store.peers[a] = Peer{ID: a, Username: "ana", DisplayName: "Ana", AvatarURL: "/a.png"}
	in := TransferInput{ToUserID: b, AmountCents: 300, Message: "valeu", Key: "chave-0001"}
	if _, err := send(e, a, in); err != nil {
		t.Fatal(err)
	}
	got := giftEvents(e)
	if len(got) != 1 || got[0].user != b || got[0].payload["amount_cents"] != float64(300) || got[0].payload["message"] != "valeu" ||
		got[0].payload["kind"] != string(KindTransferIn) {
		t.Fatalf("avisos = %+v", got)
	}
	peer, _ := got[0].payload["peer"].(map[string]any)
	if peer["display_name"] != "Ana" || peer["avatar_url"] != "/a.png" || got[0].payload["id"] == float64(0) {
		t.Fatalf("payload = %+v", got[0].payload)
	}
	if _, err := send(e, a, in); err != nil {
		t.Fatal(err)
	}
	if len(giftEvents(e)) != 1 {
		t.Fatalf("a repetição avisou de novo: %+v", giftEvents(e))
	}
}

// O presente comprado avisa só quem ganhou, quando o pagamento entra; o
// estorno depois não avisa.
func TestPresenteCompradoAvisaQuemGanhouUmaVez(t *testing.T) {
	e, _, a, b := giftEnv(t)
	e.store.peers[a] = Peer{ID: a, Username: "ana", DisplayName: "Ana"}
	tu, err := e.svc.CreateTopUp(ctx, a, CreateInput{AmountCents: 1000, GiftTo: b, Message: "parabéns"})
	if err != nil {
		t.Fatal(err)
	}
	saved, _ := e.store.TopUp(ctx, tu.ID)
	e.stripe.set(saved.ProviderRef, paidFor(saved))
	for range 2 {
		if err := e.svc.SyncByProviderRef(ctx, ProviderStripe, saved.ProviderRef); err != nil {
			t.Fatal(err)
		}
	}
	got := giftEvents(e)
	if len(got) != 1 || got[0].user != b || got[0].payload["kind"] != string(KindGift) || got[0].payload["message"] != "parabéns" ||
		got[0].payload["amount_cents"] != float64(1000) {
		t.Fatalf("avisos = %+v", got)
	}
	st := paidFor(saved)
	st.Refunds = []Refund{{Ref: "re_1", Cents: 1000, State: RefundDone}}
	e.stripe.set(saved.ProviderRef, st)
	if err := e.svc.SyncByPaymentRef(ctx, "pi_"+saved.ID); err != nil {
		t.Fatal(err)
	}
	if len(giftEvents(e)) != 1 {
		t.Fatalf("o estorno avisou: %+v", giftEvents(e))
	}
}

// Recarga para mim não é presente: sem aviso.
func TestRecargaParaMimNaoAvisaPresente(t *testing.T) {
	e := newEnv(true, false)
	a := e.verified("a")
	tu, err := e.svc.CreateTopUp(ctx, a, CreateInput{AmountCents: 1000})
	if err != nil {
		t.Fatal(err)
	}
	saved, _ := e.store.TopUp(ctx, tu.ID)
	e.stripe.set(saved.ProviderRef, paidFor(saved))
	if err := e.svc.SyncByProviderRef(ctx, ProviderStripe, saved.ProviderRef); err != nil {
		t.Fatal(err)
	}
	if len(giftEvents(e)) != 0 {
		t.Fatalf("avisos = %+v", giftEvents(e))
	}
}

// A lista dos não vistos e o "visto" passam pelo serviço.
func TestPresentesNaoVistosNoServico(t *testing.T) {
	e, _, a, b := giftEnv(t)
	gift := e.store.add(Entry{UserID: b, Kind: KindTransferIn, AmountCents: 300, CounterpartID: a})
	list, err := e.svc.UnseenGifts(ctx, b)
	if err != nil || len(list) != 1 || list[0].ID != gift.ID {
		t.Fatalf("não vistos = %+v, %v", list, err)
	}
	if err := e.svc.MarkGiftsSeen(ctx, b, []int64{gift.ID}); err != nil {
		t.Fatal(err)
	}
	list, err = e.svc.UnseenGifts(ctx, b)
	if err != nil || list == nil || len(list) != 0 {
		t.Fatalf("depois de ver = %#v, %v", list, err)
	}
}

// Fora da prévia do time: lista vazia (sem ler o banco) e nenhum aviso.
func TestPreviaForaDoTimeNaoTemPresentes(t *testing.T) {
	e, a, _, c := previaEnv(t)
	e.store.add(Entry{UserID: c, Kind: KindTransferIn, AmountCents: 300, CounterpartID: a})
	list, err := e.svc.UnseenGifts(ctx, c)
	if err != nil || list == nil || len(list) != 0 {
		t.Fatalf("fora do time = %#v, %v", list, err)
	}
	e.svc.announceGifts(ctx, Committed{CreditedTo: c, Inserted: []Entry{{ID: 1, Kind: KindGift, AmountCents: 1000}}})
	if len(giftEvents(e)) != 0 {
		t.Fatalf("aviso para fora do time: %+v", giftEvents(e))
	}
}
