package palpite

import (
	"slices"
	"time"
)

// Cancelar depois da trava só com o outro lado de acordo: quem abriu, quem
// transmite ou quem palpitou pede; o palpite é cancelado (tudo volta) quando
// todo mundo do outro lado aceitou. O outro lado é quem tem pontos na opção
// contrária à de quem pediu; quem pediu sem palpitar pergunta a todos que
// palpitaram. Sem ninguém do outro lado, o pedido já cancela. Uma recusa
// encerra o pedido; outro só depois de CancelWait. Quem modera a call e não
// palpitou cancela direto. Os cancelamentos automáticos não mudam.

// CancelWait: depois de uma recusa, quanto esperar para pedir de novo.
const CancelWait = 2 * time.Minute

// Status de um pedido de cancelamento (palpite_cancelamentos.status).
const (
	CancelPending  = "pending"
	CancelAccepted = "accepted"
	CancelRefused  = "refused"
	CancelClosed   = "closed"
)

// O pedido visto por quem pediu o palpite (CancelRequestView.Mine).
const (
	MineRequested = "requested"
	MinePending   = "pending"
	MineAccepted  = "accepted"
	MineNone      = "none"
)

// CancelRecord: o último pedido de cancelamento de um palpite. Side é o lado
// de quem pediu ("" se não palpitou); Answers, quem respondeu e se aceitou.
type CancelRecord struct {
	By, Side, Status string
	ClosedAt         *time.Time
	Answers          map[string]bool
}

// CancelRequestView: o pedido pendente no JSON do palpite. Mine só para
// quem pediu o palpite (a sala da call recebe sem).
type CancelRequestView struct {
	By       string `json:"by"`
	Accepted int    `json:"accepted"`
	Needed   int    `json:"needed"`
	Mine     string `json:"mine,omitempty"`
}

// CancelRefusedView: o último pedido foi recusado; RetryAt, quando dá para
// pedir de novo.
type CancelRefusedView struct {
	By      string    `json:"by"`
	RetryAt time.Time `json:"retry_at"`
}

// cancelAsked: quem precisa aceitar, em ordem: quem ainda tem pontos no
// palpite, menos quem pediu, do lado contrário ao dele (sem lado, todos).
func cancelAsked(bets []Bet, by, side string) []string {
	var out []string
	for _, b := range bets {
		if b.Points > 0 && b.UserID != by && (side == "" || b.Option != side) {
			out = append(out, b.UserID)
		}
	}
	slices.Sort(out)
	return out
}

// agreement: quantos de quem precisa aceitar já aceitaram, e quantos são.
func agreement(bets []Bet, rec CancelRecord) (accepted, needed int) {
	asked := cancelAsked(bets, rec.By, rec.Side)
	for _, u := range asked {
		if rec.Answers[u] {
			accepted++
		}
	}
	return accepted, len(asked)
}

// mustWait: o último pedido foi recusado há menos de CancelWait.
func mustWait(rec *CancelRecord, now time.Time) bool {
	return rec != nil && rec.Status == CancelRefused && rec.ClosedAt != nil && now.Before(rec.ClosedAt.Add(CancelWait))
}

// withCancel põe no palpite travado o pedido pendente (com o Mine de
// userID; "" = sem) ou a última recusa.
func withCancel(p Palpite, bets []Bet, rec *CancelRecord, userID string) Palpite {
	p.CancelRequest, p.CancelRefused = nil, nil
	if rec == nil || p.Status != StatusLocked {
		return p
	}
	switch rec.Status {
	case CancelPending:
		acc, need := agreement(bets, *rec)
		p.CancelRequest = &CancelRequestView{By: rec.By, Accepted: acc, Needed: need, Mine: cancelMine(bets, *rec, userID)}
	case CancelRefused:
		if rec.ClosedAt != nil {
			p.CancelRefused = &CancelRefusedView{By: rec.By, RetryAt: rec.ClosedAt.Add(CancelWait)}
		}
	}
	return p
}

// cancelMine: o pedido para userID: pediu, precisa responder, já aceitou ou
// não tem nada com isso.
func cancelMine(bets []Bet, rec CancelRecord, userID string) string {
	switch {
	case userID == "":
		return ""
	case userID == rec.By:
		return MineRequested
	case !slices.Contains(cancelAsked(bets, rec.By, rec.Side), userID):
		return MineNone
	case rec.Answers[userID]:
		return MineAccepted
	}
	return MinePending
}
