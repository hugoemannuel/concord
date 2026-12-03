package apoio

import "sort"

// ValidAmount: de R$ 2 a R$ 1.000 por Pix.
func ValidAmount(cents int) error {
	if cents < MinCents || cents > MaxCents {
		return ErrInvalidAmount
	}
	return nil
}

// Rank ordena pela soma (maior primeiro); no empate, quem chegou ao total
// primeiro fica na frente (e o id, para a ordem ser sempre a mesma).
func Rank(t []Total) []Total {
	out := append([]Total{}, t...)
	sort.SliceStable(out, func(i, j int) bool {
		a, b := out[i], out[j]
		if a.TotalCents != b.TotalCents {
			return a.TotalCents > b.TotalCents
		}
		if !a.ReachedAt.Equal(b.ReachedAt) {
			return a.ReachedAt.Before(b.ReachedAt)
		}
		return a.UserID < b.UserID
	})
	return out
}

// MapStatus traduz o status da order do Mercado Pago (usado pelo adaptador).
func MapStatus(mp string) string {
	switch mp {
	case "processed":
		return StatusApproved
	case "refunded", "charged_back":
		return StatusRefunded
	case "canceled", "cancelled", "failed", "expired":
		return StatusExpired
	}
	return StatusPending
}

// PositionOf: 1 em diante; 0 = sem doação aprovada.
func PositionOf(ranked []Total, userID string) int {
	for i, t := range ranked {
		if t.UserID == userID {
			return i + 1
		}
	}
	return 0
}

// TopIDs: os ids das primeiras Slots posições.
func TopIDs(ranked []Total) []string {
	n := min(len(ranked), Slots)
	ids := make([]string, n)
	for i := range n {
		ids[i] = ranked[i].UserID
	}
	return ids
}

// allowedFrom: de onde cada status pode vir. O status só avança: um aviso
// atrasado ou fora de ordem nunca devolve um Pix estornado a aprovado, nem
// um aprovado a pendente.
var allowedFrom = map[string][]string{
	StatusApproved: {StatusPending, StatusExpired},
	StatusExpired:  {StatusPending},
	StatusRefunded: {StatusPending, StatusExpired, StatusApproved},
}

// AllowedFrom: os status de onde dá para chegar em to.
func AllowedFrom(to string) []string { return allowedFrom[to] }

// CanMove: a doação pode ir de from para to?
func CanMove(from, to string) bool {
	for _, s := range allowedFrom[to] {
		if s == from {
			return true
		}
	}
	return false
}
