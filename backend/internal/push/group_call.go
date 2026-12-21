package push

import (
	"context"

	"gin-quickstart/backend/internal/platform/fcm"
)

// GroupRing é a chamada de um grupo tocando para algumas pessoas (vem do
// internal/call pelo wiring). GroupName vazio = grupo sem nome.
type GroupRing struct {
	CallID         string
	ConversationID string
	GroupName      string
	CallerID       string
	CallerName     string
	UserIDs        []string
}

// OnGroupRing avisa quem o grupo está chamando e não está com o app aberto.
func (n *Notifier) OnGroupRing(ring GroupRing) {
	if !n.Sender.Enabled() {
		return
	}
	n.Run(func() {
		ctx, cancel := context.WithTimeout(context.Background(), sendTimeout)
		defer cancel()
		recipients := n.pushableRecipients(ring.UserIDs, ring.CallerID)
		if len(recipients) == 0 {
			return
		}
		nameFor := n.namesFor(ctx, ring.CallerID, ring.CallerName, recipients)
		n.deliverEach(ctx, recipients, func(userID string) fcm.Message {
			return groupRingPush(ring, nameFor(userID))
		})
	})
}

// groupRingPush: o tipo é o da mensagem do grupo, e não call_invite. O Android
// antigo atenderia como DM (e sairia da chamada quando qualquer um saísse); assim
// ele só abre a conversa. O novo reconhece a chamada pelo call_id.
func groupRingPush(ring GroupRing, caller string) fcm.Message {
	title := groupTitle(ring.GroupName)
	return fcm.Message{
		Title:   title,
		Body:    caller + " está ligando para o grupo",
		Channel: callChannel,
		Data: map[string]string{
			"type": "dm", "conversation_type": "group", "conversation_id": ring.ConversationID,
			"name": title, "call_id": ring.CallID, "caller_id": ring.CallerID, "caller_name": caller,
		},
	}
}

// groupTitle: o nome do grupo na notificação.
func groupTitle(name string) string {
	if name == "" {
		return "Grupo"
	}
	return name
}
