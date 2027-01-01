package call

import (
	"context"
	"sort"
)

// O estado das chamadas para quem lê (GET /calls/active e /calls/:id/state). A
// foto sai da memória com a trava; os dados das pessoas vêm depois, numa
// consulta só para todas (era uma por pessoa em cada chamada: 208 mil consultas
// por dia em 31/12/2026).

// stateSnapshot: uma chamada no instante da leitura, ainda sem os dados das pessoas.
type stateSnapshot struct {
	call         Call
	participants []ParticipantInfo
	sharing      []string
	watchers     map[string][]string
}

// ListActiveByServer retorna o estado de todas as chamadas de canal
// ativas em um servidor (para listar conectados nos canais de voz).
func (s *Service) ListActiveByServer(ctx context.Context, serverID string) ([]*StateResponse, error) {
	return s.withPeople(ctx, s.serverSnapshots(serverID)), nil
}

// GetState retorna o estado de uma chamada.
func (s *Service) GetState(ctx context.Context, callID string) (*StateResponse, error) {
	s.mu.RLock()
	ac, ok := s.calls[callID]
	if !ok {
		s.mu.RUnlock()
		return nil, ErrNotFound
	}
	snap := s.snapshotLocked(callID, ac)
	s.mu.RUnlock()
	return s.withPeople(ctx, []stateSnapshot{snap})[0], nil
}

func (s *Service) serverSnapshots(serverID string) []stateSnapshot {
	s.mu.RLock()
	defer s.mu.RUnlock()
	var out []stateSnapshot
	for id, ac := range s.calls {
		if ac.info.Type == TypeChannel && ac.info.ServerID != nil &&
			*ac.info.ServerID == serverID && ac.info.Status != StatusEnded {
			out = append(out, s.snapshotLocked(id, ac))
		}
	}
	return out
}

// snapshotLocked copia o que a resposta usa. Com s.mu travado.
func (s *Service) snapshotLocked(callID string, ac *activeCall) stateSnapshot {
	sharing := make([]string, 0, len(s.screenSharers[callID]))
	for id := range s.screenSharers[callID] {
		sharing = append(sharing, id)
	}
	sort.Strings(sharing)
	return stateSnapshot{
		call:         *ac.info,
		participants: participantInfosLocked(callID, ac),
		sharing:      sharing,
		watchers:     collectScreenWatchersSnapshotLocked(ac),
	}
}

func (snap *stateSnapshot) userIDs() []string {
	ids := make([]string, 0, len(snap.participants))
	for _, p := range snap.participants {
		ids = append(ids, p.UserID)
	}
	for _, watchers := range snap.watchers {
		ids = append(ids, watchers...)
	}
	return ids
}

// withPeople monta as respostas com os dados de quem está nas chamadas.
func (s *Service) withPeople(ctx context.Context, snaps []stateSnapshot) []*StateResponse {
	var ids []string
	for i := range snaps {
		ids = append(ids, snaps[i].userIDs()...)
	}
	people := s.usersInfo(ctx, ids)
	out := make([]*StateResponse, 0, len(snaps))
	for i := range snaps {
		out = append(out, snaps[i].response(people))
	}
	return out
}

func (snap *stateSnapshot) response(people map[string]UserInfo) *StateResponse {
	for i := range snap.participants {
		if info, ok := people[snap.participants[i].UserID]; ok {
			snap.participants[i].UserInfo = info
		}
	}
	var watchers map[string][]UserInfo
	if len(snap.watchers) > 0 {
		watchers = make(map[string][]UserInfo, len(snap.watchers))
		for sharerID, ids := range snap.watchers {
			watchers[sharerID] = watchersInfo(ids, people)
		}
	}
	return &StateResponse{
		Call:           &snap.call,
		Participants:   snap.participants,
		ScreenSharing:  snap.sharing,
		ScreenWatchers: watchers,
	}
}
