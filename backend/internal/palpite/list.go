package palpite

import "context"

// ListView é o que GET /calls/:id/palpites devolve: os palpites, quem
// transmite na call com conta vinculada para cada modo automático (o modo
// só aparece para essas lives; vazio com ele desligado: LoLSharers e
// TFTSharers pela conta da Riot, DotaSharers e CS2Sharers pelas contas do
// Dota e do CS2) e se quem pediu modera a call (pode cancelar). Enabled: a
// pessoa vê os palpites (false fora da prévia do time).
type ListView struct {
	Enabled     bool      `json:"enabled"`
	Palpites    []Palpite `json:"palpites"`
	LoLSharers  []string  `json:"lol_sharers"`
	TFTSharers  []string  `json:"tft_sharers"`
	DotaSharers []string  `json:"dota_sharers"`
	CS2Sharers  []string  `json:"cs2_sharers"`
	CanModerate bool      `json:"can_moderate"`
}

// listModes: os modos automáticos da lista, na ordem dos campos.
var listModes = []Mode{ModeLoL, ModeTFT, ModeDota, ModeCS2}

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
	sharers := make([][]string, len(listModes))
	for i, m := range listModes {
		if sharers[i], err = s.autoSharers(ctx, callID, m); err != nil {
			return ListView{}, err
		}
	}
	return ListView{Enabled: true, Palpites: list, LoLSharers: sharers[0], TFTSharers: sharers[1], DotaSharers: sharers[2],
		CS2Sharers: sharers[3], CanModerate: s.calls.CanModerate(ctx, callID, userID)}, nil
}

// withMyBets: os palpites da call com a aposta de quem pediu.
func (s *Service) withMyBets(ctx context.Context, callID, userID string) ([]Palpite, error) {
	list, err := s.store.ListForCall(ctx, callID, s.now().Add(-RecentWindow))
	if err != nil {
		return nil, err
	}
	return s.decorate(ctx, list, userID)
}

// autoSharers: quem transmite na call agora com conta vinculada para o
// modo (só o banco). Sem o Resolver do modo (desligado), ninguém. Nunca
// nil (vai como [] no JSON).
func (s *Service) autoSharers(ctx context.Context, callID string, mode Mode) ([]string, error) {
	out := []string{}
	r := s.resolverFor(mode)
	if r == nil {
		return out, nil
	}
	sharers := s.calls.Sharers(callID)
	if len(sharers) == 0 {
		return out, nil
	}
	linked, err := r.Linked(ctx, sharers)
	return append(out, linked...), err
}
