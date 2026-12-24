package report

import "context"

// OnSalinhaResolved: quem quer saber que o time finalizou uma denúncia sem
// punir (a moderação avisa a pessoa que tinha recebido um aviso).
func (s *Service) OnSalinhaResolved(fn func(ctx context.Context, rep *Report)) { s.onResolved = fn }

// FindSalinha: uma denúncia da fila da Salinha (ErrNotFound para as dos servidores).
func (s *Service) FindSalinha(ctx context.Context, id string) (*Report, error) {
	rep, err := s.store.FindByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if rep.Destination != DestSalinha {
		return nil, ErrNotFound
	}
	return rep, nil
}

// CloseSalinha finaliza a denúncia. Dois do time ao mesmo tempo: só um
// consegue, o outro recebe ErrAlreadyResolved.
func (s *Service) CloseSalinha(ctx context.Context, actorID, id string, in ResolveInput) (*Report, error) {
	if !s.tech[actorID] {
		return nil, ErrForbidden
	}
	if err := in.Validate(); err != nil {
		return nil, err
	}
	if _, err := s.FindSalinha(ctx, id); err != nil {
		return nil, err
	}
	updated, err := s.store.Resolve(ctx, id, in.Action, actorID, in.Note)
	if err != nil {
		return nil, err
	}
	s.SalinhaChanged()
	return updated, nil
}

// ReopenSalinha devolve à fila uma denúncia finalizada.
func (s *Service) ReopenSalinha(ctx context.Context, actorID, id string) error {
	if !s.tech[actorID] {
		return ErrForbidden
	}
	if _, err := s.FindSalinha(ctx, id); err != nil {
		return err
	}
	if err := s.store.Reopen(ctx, id); err != nil {
		return err
	}
	s.SalinhaChanged()
	return nil
}

// SalinhaChanged avisa o time que a fila mudou.
func (s *Service) SalinhaChanged() {
	if s.pub != nil && len(s.techIDs) > 0 {
		s.pub.PublishSalinhaReportsChanged(s.techIDs)
	}
}
