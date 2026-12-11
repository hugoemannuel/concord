package creditos

import "gin-quickstart/backend/internal/platform/wsevent"

// Eventos na sala user:<id>. O app atualiza o saldo e o extrato
// (creditos:saldo, para quem teve o saldo mexido: o dono, quem ganhou o
// presente, os dois lados da transferência) e fecha a janela de espera
// (creditos:recarga, para quem pagou).
//
// creditos:presente vai só para quem ganhou um presente (transferência
// recebida ou presente comprado), quando o crédito entra, com o lançamento
// como o extrato o mostra (quem deu, valor, mensagem): a janela "Você
// ganhou um presente!".
const (
	EventBalance = "creditos:saldo"
	EventTopUp   = "creditos:recarga"
	EventGift    = "creditos:presente"
)

// publish avisa do que um Commit mudou: o status da recarga (com o motivo e
// quanto dela entrou), se mudou, para o dono (quem pagou), e o saldo, se entrou lançamento, para
// de quem é o razão (o dono ou quem ganhou o presente). Sem conta, não
// avisa.
func (s *Service) publish(topUpID string, res Committed) {
	if res.UserID != "" && res.StatusChanged {
		s.pub.SendToUser(res.UserID, wsevent.Marshal(EventTopUp, map[string]any{
			"id": topUpID, "status": res.Status, "reason": res.Reason, "credited_cents": res.CreditedCents,
		}))
	}
	if res.CreditedTo != "" && len(res.Inserted) > 0 {
		s.sendBalance(res.CreditedTo, res.Balance)
	}
}
