package call

import "context"

// admitToMedia confere se userID pode pedir o token da mídia. Além de quem já está na chamada, vale o chamado
// da DM que ainda toca: pedir o token é atender. O app Android manda o call:accept pelo WebSocket e pede o
// token por HTTP, sem ordem entre os dois; o token chegava antes (ou o aceite se perdia numa queda do
// WebSocket), levava 403 e a ligação caía.
func (s *Service) admitToMedia(ctx context.Context, callID, userID string) error {
	s.mu.RLock()
	ac, exists := s.calls[callID]
	inside, ringing := false, false
	if exists {
		_, inside = ac.participants[userID]
		// Só tocando: quem atendeu e já saiu não volta para a chamada por um token atrasado.
		ringing = ac.info.Type == TypeDM && ac.info.Status == StatusRinging && ac.inviteeID == userID
	}
	s.mu.RUnlock()

	switch {
	case !exists:
		return ErrNotFound
	case inside:
		return nil
	case ringing:
		return s.Accept(ctx, callID, userID)
	}
	return ErrNotAllowed
}
