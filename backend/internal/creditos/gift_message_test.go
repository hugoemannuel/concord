package creditos

import (
	"errors"
	"net/http"
	"strings"
	"testing"
)

// O presente comprado leva a mensagem opcional, com a mesma regra da
// transferência (limpa, até 80 caracteres).
func TestPresenteCompradoGuardaAMensagem(t *testing.T) {
	e, _, a, b := giftEnv(t)
	tu, err := e.svc.CreateTopUp(ctx, a, CreateInput{AmountCents: 1000, GiftTo: b, Message: "  feliz\naniversário  "})
	if err != nil {
		t.Fatal(err)
	}
	if saved, _ := e.store.TopUp(ctx, tu.ID); saved.GiftMessage != "feliz aniversário" {
		t.Fatalf("mensagem gravada = %q", saved.GiftMessage)
	}
}

func TestPresenteCompradoComMensagemLongaERecusado(t *testing.T) {
	e, _, a, b := giftEnv(t)
	_, err := e.svc.CreateTopUp(ctx, a, CreateInput{AmountCents: 1000, GiftTo: b, Message: strings.Repeat("a", 81)})
	if !errors.Is(err, ErrInvalidMessage) {
		t.Fatalf("erro = %v", err)
	}
	if len(e.store.topUps) != 0 || len(e.stripe.created) != 0 {
		t.Fatal("recusa criou recarga ou cobrança")
	}
}

// Recarga para mim não guarda mensagem (não tem para quem mostrar).
func TestRecargaParaMimIgnoraAMensagem(t *testing.T) {
	e, _, a, _ := giftEnv(t)
	tu, err := e.svc.CreateTopUp(ctx, a, CreateInput{AmountCents: 1000, Message: "oi"})
	if err != nil {
		t.Fatal(err)
	}
	if saved, _ := e.store.TopUp(ctx, tu.ID); saved.GiftMessage != "" {
		t.Fatalf("mensagem gravada = %q", saved.GiftMessage)
	}
}

// O crédito do presente leva a mensagem para o extrato de quem ganhou;
// estorno e disputa, não.
func TestPlanPresenteLevaAMensagemNoCredito(t *testing.T) {
	tu := TopUp{ID: "r1", UserID: "a", BeneficiaryID: "b", Gift: true, GiftMessage: "valeu", AmountCents: 1000, Status: StatusPending}
	st := ChargeState{Status: StatusPaid, Refunds: []Refund{{Ref: "re1", Cents: 1000, State: RefundDone}}}
	c, _ := Plan(tu, st, map[string]bool{})
	if len(c.Entries) != 2 || c.Entries[0].Message != "valeu" || c.Entries[1].Message != "" {
		t.Fatalf("lançamentos = %+v", c.Entries)
	}
}

// Presente que virou recarga de quem pagou (quem ganhou saiu) perde a
// mensagem junto com a contraparte.
func TestPresenteSemQuemGanhouPerdeAMensagem(t *testing.T) {
	c := asOwnTopUp(Change{Entries: []Entry{{Kind: KindGift, CounterpartID: "a", Message: "valeu", AmountCents: 1000}}})
	if e := c.Entries[0]; e.Kind != KindTopUp || e.Message != "" || e.CounterpartID != "" {
		t.Fatalf("lançamento = %+v", e)
	}
}

// A rota aceita a mensagem junto com gift_to; o corpo antigo (sem
// message) segue valendo.
func TestRotaDeRecargaDePresenteComMensagem(t *testing.T) {
	src := &fakeSource{topUp: TopUp{ID: "r1", Provider: ProviderStripe, AmountCents: 1000, Status: StatusPending}}
	w := do(newRouter(src, "", ""), http.MethodPost, "/api/creditos/recargas", `{"amount_cents":1000,"gift_to":"u2","message":"valeu"}`, nil)
	if w.Code != 201 || src.gotInput.GiftTo != "u2" || src.gotInput.Message != "valeu" {
		t.Fatalf("criar presente: %d %s %+v", w.Code, w.Body.String(), src.gotInput)
	}
	w = do(newRouter(src, "", ""), http.MethodPost, "/api/creditos/recargas", `{"amount_cents":1000,"gift_to":"u2"}`, nil)
	if w.Code != 201 || src.gotInput.Message != "" {
		t.Fatalf("corpo antigo: %d %s %+v", w.Code, w.Body.String(), src.gotInput)
	}
	if w := do(newRouter(&fakeSource{err: ErrInvalidMessage}, "", ""), http.MethodPost, "/api/creditos/recargas", `{"amount_cents":1000}`, nil); decode(t, w)["code"] != "invalid_message" {
		t.Fatalf("mensagem longa: %d %s", w.Code, w.Body.String())
	}
}
