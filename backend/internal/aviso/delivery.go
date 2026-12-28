package aviso

import (
	"context"
	"log"

	"gin-quickstart/backend/internal/platform/wsevent"
)

func marshalUpdate(list []Announcement) []byte {
	return wsevent.Marshal(updateEvent, struct {
		Announcements []Announcement `json:"announcements"`
	}{nonNil(list)})
}

// deliver manda pelo WS a lista certa só para quem foi afetado:
//   - usuário: só para o próprio (nunca vaza para os outros);
//   - servidor: só para os membros online daquele servidor;
//   - todos: BroadcastAll com os globais, seguido da lista mesclada para quem
//     está online e também tem aviso direcionado no ar.
//
// A falha só vai para o log: o aviso já está gravado e chega na próxima conexão.
func (s *Service) deliver(ctx context.Context, targetType, targetID string) {
	ctx = context.WithoutCancel(ctx)
	switch targetType {
	case TargetUser:
		s.pushToUsers(ctx, []string{targetID})
	case TargetServer:
		s.deliverServer(ctx, targetID)
	default:
		s.deliverGlobal(ctx)
	}
}

func (s *Service) deliverServer(ctx context.Context, serverID string) {
	ids, err := s.store.ServerMemberIDs(ctx, serverID)
	if err != nil {
		log.Printf("[aviso] membros do servidor %s: %v", serverID, err)
		return
	}
	s.pushToUsers(ctx, ids)
}

func (s *Service) deliverGlobal(ctx context.Context) {
	global, err := s.store.ActiveGlobal(ctx, s.now())
	if err != nil {
		log.Printf("[aviso] listar globais para avisar: %v", err)
		return
	}
	s.pub.BroadcastAll(marshalUpdate(global))
	targeted, err := s.store.ActiveTargetedUserIDs(ctx, s.now())
	if err != nil {
		log.Printf("[aviso] listar destinatários direcionados: %v", err)
		return
	}
	s.pushToUsers(ctx, targeted)
}

func (s *Service) pushToUsers(ctx context.Context, userIDs []string) {
	for _, uid := range userIDs {
		if uid == "" || !s.pub.IsConnected(uid) {
			continue
		}
		list, err := s.activeForUser(ctx, uid)
		if err != nil {
			log.Printf("[aviso] listar para usuário %s: %v", uid, err)
			continue
		}
		s.pub.SendToUser(uid, marshalUpdate(list))
	}
}
