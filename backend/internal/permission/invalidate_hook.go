package permission

// OnInvalidate avisa forget a cada InvalidateServer: cargos, membros ou canais do
// servidor mudaram. Só na montagem do backend, antes de atender pedidos.
func (s *Service) OnInvalidate(forget func(serverID string)) {
	s.onInvalidate = append(s.onInvalidate, forget)
}
