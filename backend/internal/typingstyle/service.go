package typingstyle

import "context"

type store interface {
	Find(ctx context.Context, userID string) (Style, error)
	Save(ctx context.Context, userID string, s Style) error
	ClearPhrase(ctx context.Context, userID string) (bool, error)
}

// memory: o que precisa esquecer a cópia do estilo quando ele muda (Live).
type memory interface{ Forget(userID string) }

type Service struct {
	store  store
	memory memory
}

func NewService(store store, memory memory) *Service {
	return &Service{store: store, memory: memory}
}

// Get devolve o estilo da pessoa, já com a animação padrão de quem nunca escolheu.
func (s *Service) Get(ctx context.Context, userID string) (Style, error) {
	style, err := s.store.Find(ctx, userID)
	if err == nil && style.Animation == "" {
		style.Animation = DefaultAnimation
	}
	return style, err
}

// Set confere, grava e faz o próximo evento de digitar já sair com a escolha nova.
func (s *Service) Set(ctx context.Context, userID string, in Style) (Style, error) {
	style, err := Normalize(in)
	if err != nil {
		return Style{}, err
	}
	if err := s.store.Save(ctx, userID, style); err != nil {
		return Style{}, err
	}
	s.memory.Forget(userID)
	return style, nil
}

// ClearPhrase é a ação do time sobre uma frase imprópria: volta à padrão e
// mantém a animação. false quando não havia frase.
func (s *Service) ClearPhrase(ctx context.Context, userID string) (bool, error) {
	changed, err := s.store.ClearPhrase(ctx, userID)
	if err == nil {
		s.memory.Forget(userID)
	}
	return changed, err
}

// Phrase é a frase que os outros veem ("" = a padrão); a denúncia de perfil a
// guarda como evidência.
func (s *Service) Phrase(ctx context.Context, userID string) (string, error) {
	style, err := s.store.Find(ctx, userID)
	return style.Phrase(), err
}
