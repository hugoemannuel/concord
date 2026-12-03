package creditos

import "testing"

// Na recarga de presente o crédito é do tipo presente e todo lançamento
// (crédito, estorno, disputa) vai para quem ganhou, com quem pagou de
// contraparte. A chave não muda (recarga:<id>), então o que já entrou não
// entra de novo.
func TestPlanPresente(t *testing.T) {
	tu := TopUp{ID: "r1", UserID: "a", BeneficiaryID: "b", Gift: true, AmountCents: 1000, Status: StatusPending}
	c, ok := Plan(tu, ChargeState{Status: StatusPaid, Method: "pix"}, map[string]bool{})
	if !ok || len(c.Entries) != 1 {
		t.Fatalf("plano = %+v, %v", c, ok)
	}
	if e := c.Entries[0]; e.Kind != KindGift || e.Key != "recarga:r1" || e.UserID != "b" || e.CounterpartID != "a" || e.AmountCents != 1000 {
		t.Fatalf("crédito = %+v", e)
	}
	tu.Status = StatusPaid
	st := ChargeState{Status: StatusPaid, Refunds: []Refund{{Ref: "re1", Cents: 400, State: RefundDone}},
		Dispute: &Dispute{Ref: "dp1", Cents: 600, Withdrawn: true}}
	c, _ = Plan(tu, st, map[string]bool{"recarga:r1": true})
	if len(c.Entries) != 2 {
		t.Fatalf("lançamentos = %+v", c.Entries)
	}
	for _, e := range c.Entries {
		if e.UserID != "b" || e.CounterpartID != "a" || e.AmountCents >= 0 {
			t.Fatalf("lançamento = %+v", e)
		}
	}
}

// Presente cuja conta de quem ganhou saiu antes do crédito: vira recarga
// comum de quem pagou (crédito e estornos depois).
func TestPlanPresenteSemQuemGanhou(t *testing.T) {
	tu := TopUp{ID: "r1", UserID: "a", Gift: true, AmountCents: 1000, Status: StatusPending}
	c, _ := Plan(tu, ChargeState{Status: StatusPaid}, map[string]bool{})
	if e := c.Entries[0]; e.Kind != KindTopUp || e.UserID != "a" || e.CounterpartID != "" {
		t.Fatalf("crédito = %+v", e)
	}
}

// A recarga comum não muda: tipo recarga, na conta de quem paga, sem
// contraparte.
func TestPlanRecargaComumSemContraparte(t *testing.T) {
	tu := TopUp{ID: "r1", UserID: "a", AmountCents: 1000, Status: StatusPending}
	c, _ := Plan(tu, ChargeState{Status: StatusPaid}, map[string]bool{})
	if e := c.Entries[0]; e.Kind != KindTopUp || e.UserID != "a" || e.CounterpartID != "" {
		t.Fatalf("crédito = %+v", e)
	}
}
