package creditos

import "gin-quickstart/backend/internal/platform/wsevent"

// Eventos na sala user:<id> do dono. O app atualiza o saldo e o extrato
// (creditos:saldo) e fecha a janela de espera (creditos:recarga).
const (
	EventBalance = "creditos:saldo"
	EventTopUp   = "creditos:recarga"
)

// publish avisa o dono do que um Commit mudou: o status da recarga (com o
// motivo), se mudou, e o saldo, se entrou lançamento. Recarga sem dono não
// avisa.
func (s *Service) publish(topUpID string, res Committed) {
	if res.UserID == "" {
		return
	}
	if res.StatusChanged {
		s.pub.SendToUser(res.UserID, wsevent.Marshal(EventTopUp, map[string]any{"id": topUpID, "status": res.Status, "reason": res.Reason}))
	}
	if len(res.Inserted) > 0 {
		s.pub.SendToUser(res.UserID, wsevent.Marshal(EventBalance, map[string]any{"balance_cents": res.Balance}))
	}
}
