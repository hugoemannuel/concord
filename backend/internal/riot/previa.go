package riot

// Prévia do time (PREVIA_DO_TIME, internal/platform/previa): a conta da
// Riot segue os palpites. Em prévia, só quem o predicado aceita vê a seção
// (enabled) e vincula ou desvincula; para o resto, a integração está
// desligada.

// WithVisible liga a prévia do time (nil = todo mundo vê).
func (s *Service) WithVisible(visible func(userID string) bool) *Service {
	s.visible = visible
	return s
}

// visibleTo: a pessoa vê a conta da Riot (sem prévia, todo mundo).
func (s *Service) visibleTo(userID string) bool {
	return s.visible == nil || s.visible(userID)
}
