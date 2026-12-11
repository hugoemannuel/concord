package creditos

import "testing"

// O crédito proporcional do pagamento em cripto que chegou a menos:
// floor(valor × recebido ÷ esperado), nunca acima do valor, sem float.
func TestProportionalCents(t *testing.T) {
	casos := []struct {
		nome               string
		amount             int
		expected, received string
		want               int
	}{
		{"chegou 70%", 1000, "10", "7", 700},
		{"arredonda para baixo", 6000, "10.74004665", "10.5", 5865},
		{"sem erro de float", 10000, "1", "0.0029", 29},
		{"muitas casas", 1000, "0.000123456789", "0.000061728394", 499},
		{"chegou mais que o esperado não passa do valor", 1000, "10", "12", 1000},
		{"abaixo de 1 centavo", 500, "100000", "0.0001", 0},
		{"recebido zero", 1000, "10", "0", 0},
		{"recebido vazio", 1000, "10", "", 0},
		{"recebido ilegível", 1000, "10", "abc", 0},
		{"recebido negativo", 1000, "10", "-7", 0},
		{"recebido em fração", 1000, "10", "7/2", 0},
		{"recebido com expoente", 1000, "10", "7e0", 0},
		{"esperado zero", 1000, "0", "7", 0},
		{"esperado vazio", 1000, "", "7", 0},
		{"ponto sem casas", 1000, "10", "7.", 0},
	}
	for _, c := range casos {
		if got := ProportionalCents(c.amount, c.expected, c.received); got != c.want {
			t.Errorf("%s: ProportionalCents(%d, %q, %q) = %d, quer %d", c.nome, c.amount, c.expected, c.received, got, c.want)
		}
	}
}

// partialState: a cobrança em cripto que chegou a menos (a NOWPayments diz
// partially_paid), com o esperado e o recebido na moeda do pagamento.
func partialState(expected, received string) ChargeState {
	return ChargeState{Status: StatusFailed, Reason: ReasonPartial, TopUpID: tid, AmountCents: 1000, Currency: "brl",
		PaymentRef: "np:55", Method: MethodCrypto, PaidAt: &paidAt, PayExpected: expected, PayReceived: received}
}

func cryptoTopUp(status Status, credited int) TopUp {
	return TopUp{ID: tid, UserID: "u1", Provider: ProviderNowPayments, AmountCents: 1000, Status: status, CreditedCents: credited}
}

func finishedState() ChargeState {
	return ChargeState{Status: StatusPaid, TopUpID: tid, AmountCents: 1000, Currency: "brl", PaymentRef: "np:55", Method: MethodCrypto,
		PaidAt: &paidAt, PayExpected: "10", PayReceived: "10"}
}

func TestPlanPagamentoParcial(t *testing.T) {
	recarga, complemento := "recarga:"+tid, "recarga_complemento:"+tid
	refunded := finishedState()
	refunded.Refunds = []Refund{{Ref: "np:55", Cents: 1000, State: RefundDone}}
	casos := []struct {
		nome     string
		t        TopUp
		st       ChargeState
		have     map[string]bool
		status   Status
		reason   string
		refunded int
		entries  []entryWant
	}{
		{nome: "pendente parcial credita o proporcional e fica paga com o motivo", t: cryptoTopUp(StatusPending, 0), st: partialState("10", "7"),
			status: StatusPaid, reason: ReasonPartial, entries: []entryWant{{recarga, KindTopUp, 700}}},
		{nome: "abaixo de 1 centavo falha como antes", t: cryptoTopUp(StatusPending, 0), st: partialState("100000", "0.0001"),
			status: StatusFailed, reason: ReasonPartial},
		{nome: "recebido ausente falha como antes", t: cryptoTopUp(StatusPending, 0), st: partialState("10", ""),
			status: StatusFailed, reason: ReasonPartial},
		{nome: "falha parcial antiga recebe o proporcional (acerto)", t: cryptoTopUp(StatusFailed, 0), st: partialState("10", "7"),
			status: StatusPaid, reason: ReasonPartial, entries: []entryWant{{recarga, KindTopUp, 700}}},
		{nome: "parcial de novo não credita outra vez", t: cryptoTopUp(StatusPaid, 700), st: partialState("10", "7"), have: keys(recarga)},
		{nome: "parcial que cresceu não credita de novo", t: cryptoTopUp(StatusPaid, 700), st: partialState("10", "8"), have: keys(recarga)},
		{nome: "parcial e depois pago: só a diferença, com chave própria", t: cryptoTopUp(StatusPaid, 700), st: finishedState(), have: keys(recarga),
			entries: []entryWant{{complemento, KindTopUp, 300}}},
		{nome: "diferença já lançada não entra de novo", t: cryptoTopUp(StatusPaid, 1000), st: finishedState(), have: keys(recarga, complemento)},
		{nome: "pago e depois parcial atrasado não credita", t: cryptoTopUp(StatusPaid, 1000), st: partialState("10", "7"), have: keys(recarga)},
		{nome: "pago inteiro direto não tem diferença", t: cryptoTopUp(StatusPending, 0), st: finishedState(), status: StatusPaid,
			entries: []entryWant{{recarga, KindTopUp, 1000}}},
		{nome: "estorno da parcial tira o que entrou", t: cryptoTopUp(StatusPaid, 700), st: refunded, have: keys(recarga),
			status: StatusRefunded, refunded: 700, entries: []entryWant{{"estorno:np:55", KindRefund, -700}}},
		{nome: "estorno já lançado da parcial não muda", t: TopUp{ID: tid, AmountCents: 1000, Status: StatusRefunded, CreditedCents: 700, RefundedCents: 700},
			st: refunded, have: keys(recarga, "estorno:np:55"), refunded: 700},
	}
	for _, c := range casos {
		t.Run(c.nome, func(t *testing.T) {
			have := c.have
			if have == nil {
				have = map[string]bool{}
			}
			got, ok := Plan(c.t, c.st, have)
			if !ok {
				t.Fatal("ok = false")
			}
			if got.Status != c.status || got.Reason != c.reason {
				t.Errorf("status/motivo = %q/%q, quer %q/%q", got.Status, got.Reason, c.status, c.reason)
			}
			if got.RefundedCents != c.refunded {
				t.Errorf("RefundedCents = %d, quer %d", got.RefundedCents, c.refunded)
			}
			assertEntries(t, got.Entries, c.entries)
		})
	}
}

// A parcial creditada guarda o pagamento (pago_em, referência, método).
func TestPlanParcialPreencheOPagamento(t *testing.T) {
	got, _ := Plan(cryptoTopUp(StatusPending, 0), partialState("10", "7"), map[string]bool{})
	if got.PaymentRef != "np:55" || got.Method != MethodCrypto || got.PaidAt == nil || got.Entries[0].Method != MethodCrypto {
		t.Fatalf("change = %+v", got)
	}
}

// Presente: o proporcional e a diferença vão para quem ganhou, com quem
// pagou de contraparte.
func TestPlanPresenteParcial(t *testing.T) {
	gift := cryptoTopUp(StatusPending, 0)
	gift.Gift, gift.BeneficiaryID, gift.GiftMessage = true, "u2", "parabéns"
	got, _ := Plan(gift, partialState("10", "7"), map[string]bool{})
	if len(got.Entries) != 1 {
		t.Fatalf("lançamentos = %+v", got.Entries)
	}
	if e := got.Entries[0]; e.Kind != KindGift || e.UserID != "u2" || e.CounterpartID != "u1" || e.AmountCents != 700 || e.Message != "parabéns" {
		t.Fatalf("crédito = %+v", e)
	}
	gift.Status, gift.CreditedCents = StatusPaid, 700
	got, _ = Plan(gift, finishedState(), keys("recarga:"+tid))
	if len(got.Entries) != 1 {
		t.Fatalf("lançamentos = %+v", got.Entries)
	}
	if e := got.Entries[0]; e.Kind != KindGift || e.UserID != "u2" || e.CounterpartID != "u1" || e.AmountCents != 300 || e.Key != "recarga_complemento:"+tid {
		t.Fatalf("diferença = %+v", e)
	}
}
