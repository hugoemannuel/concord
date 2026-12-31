package call

import (
	"context"
	"sort"
)

// O estado das chamadas para quem lê (GET /calls/active e /calls/:id/state).

// ListActiveByServer retorna o estado de todas as chamadas de canal
// ativas em um servidor (para listar conectados nos canais de voz).
func (s *Service) ListActiveByServer(ctx context.Context, serverID string) ([]*StateResponse, error) {
	s.mu.RLock()
	callIDs := make([]string, 0)
	for id, ac := range s.calls {
		if ac.info.Type == TypeChannel && ac.info.ServerID != nil &&
			*ac.info.ServerID == serverID && ac.info.Status != StatusEnded {
			callIDs = append(callIDs, id)
		}
	}
	s.mu.RUnlock()

	states := make([]*StateResponse, 0, len(callIDs))
	for _, id := range callIDs {
		state, err := s.GetState(ctx, id)
		if err != nil {
			continue
		}
		states = append(states, state)
	}
	return states, nil
}

func (s *Service) GetState(ctx context.Context, callID string) (*StateResponse, error) {
	s.mu.RLock()
	ac, ok := s.calls[callID]
	if !ok {
		s.mu.RUnlock()
		return nil, ErrNotFound
	}

	participants := participantInfosLocked(callID, ac)
	callCopy := *ac.info
	screenSharing := make([]string, 0)
	if sharers, ok := s.screenSharers[callID]; ok {
		for uid := range sharers {
			screenSharing = append(screenSharing, uid)
		}
		sort.Strings(screenSharing)
	}
	watchersSnapshot := collectScreenWatchersSnapshotLocked(ac)
	s.mu.RUnlock()

	for i := range participants {
		info, err := s.lookupUser(ctx, participants[i].UserID)
		if err != nil {
			continue
		}
		participants[i].UserInfo = info
	}

	var screenWatchers map[string][]UserInfo
	if len(watchersSnapshot) > 0 {
		screenWatchers = make(map[string][]UserInfo, len(watchersSnapshot))
		for sharerID, watcherIDs := range watchersSnapshot {
			screenWatchers[sharerID] = s.resolveWatchersInfo(ctx, watcherIDs)
		}
	}

	return &StateResponse{
		Call:           &callCopy,
		Participants:   participants,
		ScreenSharing:  screenSharing,
		ScreenWatchers: screenWatchers,
	}, nil
}
