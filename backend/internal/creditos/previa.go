package creditos

// Prévia do time (PREVIA_DO_TIME, internal/platform/previa): com os créditos
// em prévia, só quem o predicado Options.Visible aceita vê e usa; para o
// resto, é como se os créditos não existissem.

// Visible: a pessoa vê os créditos (sem prévia, todo mundo).
func (s *Service) Visible(userID string) bool {
	return s.visible == nil || s.visible(userID)
}

// hiddenView: o GET /creditos de quem está fora da prévia (desligado, sem
// saldo nem listas; o app esconde a seção).
func hiddenView() View {
	return View{Presets: []int{}, Entries: []Entry{}, Pending: []TopUp{}, Partial: []TopUp{}}
}

// previaPublisher: os avisos do WS só para quem vê os créditos (o webhook
// ainda acerta a recarga de quem ficou de fora, sem tela nenhuma).
type previaPublisher struct {
	Publisher
	visible func(userID string) bool
}

func (p previaPublisher) SendToUser(userID string, event []byte) {
	if p.visible(userID) {
		p.Publisher.SendToUser(userID, event)
	}
}

// withPrevia embrulha o publicador quando há prévia.
func withPrevia(pub Publisher, visible func(userID string) bool) Publisher {
	if visible == nil {
		return pub
	}
	return previaPublisher{Publisher: pub, visible: visible}
}
