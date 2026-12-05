package creditos

// Plan decide o que mudar na recarga t dado o estado da cobrança no
// provedor. have são as chaves de lançamento que já existem (o que já entrou
// não entra de novo). ok=false: a cobrança não é desta recarga (id, valor ou
// moeda diferentes) e nada deve mudar. Cripto que chegou a menos credita o
// proporcional e conta como paga (partial.go). Função pura: quem grava é o
// Commit.
func Plan(t TopUp, st ChargeState, have map[string]bool) (Change, bool) {
	if !matches(t, st) {
		return Change{}, false
	}
	var c Change
	if credit := chargeCredit(t, st); credit > 0 {
		st.Status = StatusPaid
		c.PaymentRef, c.Method, c.PaidAt = st.PaymentRef, st.Method, st.PaidAt
		c.Entries = missing(creditEntries(t, st, credit), have)
	}
	if st.Status != StatusPaid && !settled(t.Status) {
		if CanMove(t.Status, st.Status) {
			c.Status, c.Reason = st.Status, st.Reason
		}
		return c, true
	}
	credited := creditedTotal(t, int(sumOf(c.Entries)))
	refunds, refunded := planRefunds(t, st.Refunds, have, credited)
	c.RefundedCents = refunded
	c.Entries = append(c.Entries, refunds...)
	c.Entries = append(c.Entries, planDispute(t, st.Dispute)...)
	c.Entries = missing(c.Entries, have)
	if c.Status = moveTo(t.Status, targetStatus(credited, st.Dispute, refunded)); c.Status != "" {
		c.Reason = st.Reason
	}
	return c, true
}

// matches: o que o provedor informou bate com a recarga gravada.
func matches(t TopUp, st ChargeState) bool {
	if st.TopUpID != "" && st.TopUpID != t.ID {
		return false
	}
	if st.AmountCents != 0 && st.AmountCents != t.AmountCents {
		return false
	}
	return st.Currency == "" || st.Currency == "brl"
}

// entry: um lançamento da recarga. No presente ele é de quem ganhou, com
// quem pagou de contraparte (o Commit lança no beneficiário gravado).
func entry(t TopUp, kind EntryKind, key string, cents int, method string) Entry {
	e := Entry{UserID: t.UserID, TopUpID: t.ID, Kind: kind, Key: key, AmountCents: cents, Method: method}
	if isGift(t) {
		e.UserID, e.CounterpartID = t.BeneficiaryID, t.UserID
	}
	return e
}

// creditEntry: o crédito da recarga paga (o valor, ou o proporcional da
// cripto que chegou a menos); no presente, com a mensagem de quem deu.
func creditEntry(t TopUp, method string, cents int) Entry {
	e := entry(t, creditKind(t), "recarga:"+t.ID, cents, method)
	if isGift(t) {
		e.Message = t.GiftMessage
	}
	return e
}

// creditKind: o tipo do crédito da recarga paga (presente ou recarga). A
// chave é a mesma nos dois (recarga:<id>).
func creditKind(t TopUp) EntryKind {
	if isGift(t) {
		return KindGift
	}
	return KindTopUp
}

// isGift: presente com quem ganhou ainda com conta. Sem ela, a recarga
// segue como de quem pagou (o Commit decide de vez, na transação: ver
// payerIfGiftless).
func isGift(t TopUp) bool { return t.Gift && t.BeneficiaryID != "" }

// planRefunds: estorno concluído tira saldo, até o que entrou (credited:
// na cripto que chegou a menos, o proporcional); estorno que falhou depois
// de lançado devolve. refunded é a soma dos concluídos.
func planRefunds(t TopUp, refunds []Refund, have map[string]bool, credited int) ([]Entry, int) {
	var out []Entry
	refunded := 0
	for _, r := range refunds {
		cents := min(r.Cents, credited)
		switch {
		case r.State == RefundDone:
			cents = min(cents, credited-refunded)
			refunded += cents
			out = append(out, entry(t, KindRefund, "estorno:"+r.Ref, -cents, ""))
		case r.State == RefundFailed && have["estorno:"+r.Ref]:
			out = append(out, entry(t, KindRefundReversed, "estorno_desfeito:"+r.Ref, cents, ""))
		}
	}
	return out, refunded
}

// planDispute: só mexe no saldo quando o provedor retira o valor (consulta
// prévia de cartão não retira) e quando o devolve.
func planDispute(t TopUp, d *Dispute) []Entry {
	if d == nil || !d.Withdrawn {
		return nil
	}
	out := []Entry{entry(t, KindDispute, "disputa:"+d.Ref, -d.Cents, "")}
	if d.Reinstated {
		out = append(out, entry(t, KindDisputeWon, "disputa_ganha:"+d.Ref, d.Cents, ""))
	}
	return out
}

// targetStatus: o status de uma recarga já paga dados estornos e disputa
// (credited: quanto dela entrou no saldo).
func targetStatus(credited int, d *Dispute, refunded int) Status {
	if d != nil && d.Withdrawn && !d.Reinstated {
		if d.Closed {
			return StatusRefunded
		}
		return StatusDisputed
	}
	if refunded >= credited {
		return StatusRefunded
	}
	return StatusPaid
}

// moveTo: o status novo, ou "" se não muda. Uma recarga ainda não paga
// pode ir direto a refunded/disputed quando o pagamento e o estorno (ou a
// disputa) aparecem na mesma consulta: é pending → paid → alvo de uma vez.
func moveTo(from, target Status) Status {
	if from == target {
		return ""
	}
	if CanMove(from, target) {
		return target
	}
	if !settled(from) && CanMove(from, StatusPaid) && CanMove(StatusPaid, target) {
		return target
	}
	return ""
}

// missing: só os lançamentos cuja chave ainda não existe.
func missing(entries []Entry, have map[string]bool) []Entry {
	var out []Entry
	for _, e := range entries {
		if !have[e.Key] {
			out = append(out, e)
		}
	}
	return out
}
