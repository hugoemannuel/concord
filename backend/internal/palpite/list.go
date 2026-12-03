package palpite

import "context"

// ListView é o que GET /calls/:id/palpites devolve: os palpites, quem
// transmite na call com conta da Riot vinculada (o modo LoL só aparece para
// essas lives) e se quem pediu modera a call (pode cancelar). Enabled: a
// pessoa vê os palpites (false fora da prévia do time).
type ListView struct {
	Enabled     bool      `json:"enabled"`
	Palpites    []Palpite `json:"palpites"`
	LoLSharers  []string  `json:"lol_sharers"`
	CanModerate bool      `json:"can_moderate"`
}

// List: os palpites ativos da call e os encerrados nos últimos 5 min, com a
// aposta de quem pediu. Só para quem está na call. Fora da prévia do time,
// vazia e enabled:false.
func (s *Service) List(ctx context.Context, callID, userID string) (ListView, error) {
	if !s.Visible(userID) {
		return hiddenList(), nil
	}
	if !s.calls.IsParticipant(callID, userID) {
		return ListView{}, ErrNotParticipant
	}
	list, err := s.withMyBets(ctx, callID, userID)
	if err != nil {
		return ListView{}, err
	}
	lol, err := s.lolSharers(ctx, callID)
	if err != nil {
		return ListView{}, err
	}
	return ListView{Enabled: true, Palpites: list, LoLSharers: lol, CanModerate: s.calls.CanModerate(ctx, callID, userID)}, nil
}

// withMyBets: os palpites da call com a aposta de quem pediu.
func (s *Service) withMyBets(ctx context.Context, callID, userID string) ([]Palpite, error) {
	list, err := s.store.ListForCall(ctx, callID, s.now().Add(-RecentWindow))
	if err != nil {
		return nil, err
	}
	ids := make([]string, len(list))
	for i := range list {
		ids[i] = list[i].ID
	}
	mine, err := s.store.MyBets(ctx, userID, ids)
	if err != nil {
		return nil, err
	}
	out := make([]Palpite, len(list))
	for i, p := range list {
		out[i] = withAuto(p)
		if b, ok := mine[p.ID]; ok {
			out[i].My = &b
		}
	}
	return out, nil
}

// lolSharers: quem transmite na call agora com conta da Riot vinculada (só
// o banco). Sem o Resolver (Riot desligada), ninguém. Nunca nil (vai como
// [] no JSON).
func (s *Service) lolSharers(ctx context.Context, callID string) ([]string, error) {
	out := []string{}
	sharers := s.calls.Sharers(callID)
	if s.resolver == nil || len(sharers) == 0 {
		return out, nil
	}
	linked, err := s.resolver.Linked(ctx, sharers)
	return append(out, linked...), err
}
