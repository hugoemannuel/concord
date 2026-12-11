package palpite

// Prévia do time (PREVIA_DO_TIME, internal/platform/previa): com os
// palpites em prévia, só quem o predicado Options.Visible aceita vê e usa;
// para o resto, as leituras respondem enabled:false e as ações não existem.

// Visible: a pessoa vê os palpites (sem prévia, todo mundo).
func (s *Service) Visible(userID string) bool {
	return s.visible == nil || s.visible(userID)
}

// hiddenPoints: GET /palpites/pontos de quem está fora (sem os iniciais).
func hiddenPoints() PointsView {
	return PointsView{MinStake: MinStake, MaxStake: CompatMaxStake, NoMaxStake: true, Windows: Windows}
}

// hiddenList: GET /calls/:id/palpites de quem está fora (listas vazias).
func hiddenList() ListView {
	return ListView{Palpites: []Palpite{}, LoLSharers: []string{}}
}
