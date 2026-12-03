package creditos

import (
	"testing"
	"time"
)

const tid = "11111111-1111-1111-1111-111111111111"

var paidAt = time.Date(2026, 12, 3, 12, 0, 0, 0, time.UTC)

func topUp(status Status) TopUp {
	return TopUp{ID: tid, UserID: "u1", Provider: ProviderStripe, AmountCents: 1000, Status: status}
}

func paidState() ChargeState {
	return ChargeState{Status: StatusPaid, TopUpID: tid, AmountCents: 1000, Currency: "brl", PaymentRef: "pi_1", Method: "pix", PaidAt: &paidAt}
}

func withRefunds(rs ...Refund) ChargeState {
	st := paidState()
	st.Refunds = rs
	return st
}

func withDispute(d Dispute) ChargeState {
	st := paidState()
	st.Dispute = &d
	return st
}

func keys(ks ...string) map[string]bool {
	m := map[string]bool{}
	for _, k := range ks {
		m[k] = true
	}
	return m
}

type entryWant struct {
	key   string
	kind  EntryKind
	cents int
}

func TestPlan(t *testing.T) {
	casos := []struct {
		nome     string
		t        TopUp
		st       ChargeState
		have     map[string]bool
		ok       bool
		status   Status
		refunded int
		entries  []entryWant
	}{
		{nome: "pendente vira pago", t: topUp(StatusPending), st: paidState(), ok: true, status: StatusPaid,
			entries: []entryWant{{"recarga:" + tid, KindTopUp, 1000}}},
		{nome: "pago de novo não lança nada", t: topUp(StatusPaid), st: paidState(), have: keys("recarga:" + tid), ok: true},
		{nome: "expirado e pago tarde", t: topUp(StatusExpired), st: paidState(), ok: true, status: StatusPaid,
			entries: []entryWant{{"recarga:" + tid, KindTopUp, 1000}}},
		{nome: "falho e pago tarde", t: topUp(StatusFailed), st: paidState(), ok: true, status: StatusPaid,
			entries: []entryWant{{"recarga:" + tid, KindTopUp, 1000}}},
		{nome: "valor diferente", t: topUp(StatusPending), st: func() ChargeState { s := paidState(); s.AmountCents = 1; return s }(), ok: false},
		{nome: "moeda diferente", t: topUp(StatusPending), st: func() ChargeState { s := paidState(); s.Currency = "usd"; return s }(), ok: false},
		{nome: "recarga diferente", t: topUp(StatusPending), st: func() ChargeState { s := paidState(); s.TopUpID = "outra"; return s }(), ok: false},
		{nome: "provedor sem id, valor e moeda", t: topUp(StatusPending), st: ChargeState{Status: StatusPaid, Method: "crypto"}, ok: true, status: StatusPaid,
			entries: []entryWant{{"recarga:" + tid, KindTopUp, 1000}}},
		{nome: "estorno parcial", t: topUp(StatusPaid), have: keys("recarga:" + tid), ok: true, refunded: 400,
			st:      withRefunds(Refund{Ref: "re_1", Cents: 400, State: RefundDone}),
			entries: []entryWant{{"estorno:re_1", KindRefund, -400}}},
		{nome: "dois estornos somam tudo", t: topUp(StatusPaid), have: keys("recarga:"+tid, "estorno:re_1"), ok: true, status: StatusRefunded, refunded: 1000,
			st:      withRefunds(Refund{Ref: "re_1", Cents: 400, State: RefundDone}, Refund{Ref: "re_2", Cents: 600, State: RefundDone}),
			entries: []entryWant{{"estorno:re_2", KindRefund, -600}}},
		{nome: "estorno pendente", t: topUp(StatusPaid), have: keys("recarga:" + tid), ok: true,
			st: withRefunds(Refund{Ref: "re_1", Cents: 400, State: RefundPending})},
		{nome: "estorno falho sem lançamento", t: topUp(StatusPaid), have: keys("recarga:" + tid), ok: true,
			st: withRefunds(Refund{Ref: "re_1", Cents: 400, State: RefundFailed})},
		{nome: "estorno falho depois de lançado", t: TopUp{ID: tid, AmountCents: 1000, Status: StatusRefunded, RefundedCents: 1000},
			have: keys("recarga:"+tid, "estorno:re_1"), ok: true, status: StatusPaid,
			st:      withRefunds(Refund{Ref: "re_1", Cents: 1000, State: RefundFailed}),
			entries: []entryWant{{"estorno_desfeito:re_1", KindRefundReversed, 1000}}},
		{nome: "disputa retirada aberta", t: topUp(StatusPaid), have: keys("recarga:" + tid), ok: true, status: StatusDisputed,
			st:      withDispute(Dispute{Ref: "dp_1", Cents: 1000, Withdrawn: true}),
			entries: []entryWant{{"disputa:dp_1", KindDispute, -1000}}},
		{nome: "disputa devolvida", t: topUp(StatusDisputed), have: keys("recarga:"+tid, "disputa:dp_1"), ok: true, status: StatusPaid,
			st:      withDispute(Dispute{Ref: "dp_1", Cents: 1000, Withdrawn: true, Reinstated: true, Closed: true}),
			entries: []entryWant{{"disputa_ganha:dp_1", KindDisputeWon, 1000}}},
		{nome: "disputa retirada e perdida", t: topUp(StatusDisputed), have: keys("recarga:"+tid, "disputa:dp_1"), ok: true, status: StatusRefunded,
			st: withDispute(Dispute{Ref: "dp_1", Cents: 1000, Withdrawn: true, Closed: true})},
		{nome: "consulta prévia não mexe", t: topUp(StatusPaid), have: keys("recarga:" + tid), ok: true,
			st: withDispute(Dispute{Ref: "dp_1", Cents: 1000})},
		{nome: "pendente expira", t: topUp(StatusPending), st: ChargeState{Status: StatusExpired, TopUpID: tid}, ok: true, status: StatusExpired},
		{nome: "pendente falha", t: topUp(StatusPending), st: ChargeState{Status: StatusFailed}, ok: true, status: StatusFailed},
		{nome: "pendente segue pendente", t: topUp(StatusPending), st: ChargeState{Status: StatusPending}, ok: true},
		{nome: "pago e estornado na mesma consulta", t: topUp(StatusPending), ok: true, status: StatusRefunded, refunded: 1000,
			st:      withRefunds(Refund{Ref: "re_1", Cents: 1000, State: RefundDone}),
			entries: []entryWant{{"recarga:" + tid, KindTopUp, 1000}, {"estorno:re_1", KindRefund, -1000}}},
		{nome: "pago e disputado na mesma consulta", t: topUp(StatusPending), ok: true, status: StatusDisputed,
			st:      withDispute(Dispute{Ref: "dp_1", Cents: 1000, Withdrawn: true}),
			entries: []entryWant{{"recarga:" + tid, KindTopUp, 1000}, {"disputa:dp_1", KindDispute, -1000}}},
	}
	for _, c := range casos {
		t.Run(c.nome, func(t *testing.T) {
			have := c.have
			if have == nil {
				have = map[string]bool{}
			}
			got, ok := Plan(c.t, c.st, have)
			if ok != c.ok {
				t.Fatalf("ok = %v, quer %v", ok, c.ok)
			}
			if !ok {
				if got.Status != "" || len(got.Entries) != 0 {
					t.Fatalf("ok=false devia vir vazio: %+v", got)
				}
				return
			}
			if got.Status != c.status {
				t.Errorf("Status = %q, quer %q", got.Status, c.status)
			}
			if got.RefundedCents != c.refunded {
				t.Errorf("RefundedCents = %d, quer %d", got.RefundedCents, c.refunded)
			}
			assertEntries(t, got.Entries, c.entries)
		})
	}
}

func assertEntries(t *testing.T, got []Entry, want []entryWant) {
	t.Helper()
	if len(got) != len(want) {
		t.Fatalf("lançamentos = %+v, quer %+v", got, want)
	}
	for i, w := range want {
		e := got[i]
		if e.Key != w.key || e.Kind != w.kind || e.AmountCents != w.cents || e.TopUpID != tid {
			t.Errorf("lançamento %d = %+v, quer %+v", i, e, w)
		}
	}
}

func TestPlanPagoPreencheOPagamento(t *testing.T) {
	got, ok := Plan(topUp(StatusPending), paidState(), map[string]bool{})
	if !ok || got.PaymentRef != "pi_1" || got.Method != "pix" || got.PaidAt == nil || !got.PaidAt.Equal(paidAt) {
		t.Fatalf("change = %+v", got)
	}
	if got.Entries[0].Method != "pix" {
		t.Fatalf("método do lançamento = %q", got.Entries[0].Method)
	}
}

func TestPlanLevaOMotivoDaFalha(t *testing.T) {
	got, _ := Plan(topUp(StatusPending), ChargeState{Status: StatusFailed, Reason: ReasonPartial}, map[string]bool{})
	if got.Status != StatusFailed || got.Reason != ReasonPartial {
		t.Fatalf("change = %+v", got)
	}
	got, _ = Plan(topUp(StatusFailed), ChargeState{Status: StatusFailed, Reason: ReasonPartial}, map[string]bool{})
	if got.Status != "" || got.Reason != "" {
		t.Fatalf("sem mudança de status não muda o motivo: %+v", got)
	}
}

func TestPlanNaoPagoNaoPreencheOPagamento(t *testing.T) {
	got, _ := Plan(topUp(StatusPending), ChargeState{Status: StatusExpired}, map[string]bool{})
	if got.PaymentRef != "" || got.Method != "" || got.PaidAt != nil || len(got.Entries) != 0 {
		t.Fatalf("change = %+v", got)
	}
}
