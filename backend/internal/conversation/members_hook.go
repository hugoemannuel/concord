package conversation

import "context"

// MembersChangedFunc: o grupo mudou de participantes. removed são os que saíram ou
// foram removidos (nil quando só entrou gente).
type MembersChangedFunc func(ctx context.Context, conversationID string, removed []string)

// OnMembersChanged registra quem quer saber que alguém entrou ou saiu de um grupo
// (a chamada em andamento, internal/call).
func (s *Service) OnMembersChanged(fn MembersChangedFunc) {
	s.membersChanged = append(s.membersChanged, fn)
}

func (s *Service) notifyMembersChanged(ctx context.Context, conversationID string, removed []string) {
	for _, fn := range s.membersChanged {
		fn(ctx, conversationID, removed)
	}
}

// MemberOf: dessas conversas, as de que userID participa.
func (s *Service) MemberOf(ctx context.Context, userID string, conversationIDs []string) ([]string, error) {
	return s.repository.MemberOf(ctx, userID, conversationIDs)
}
