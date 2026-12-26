package websocket

import (
	"gin-quickstart/backend/internal/platform/wsevent"
	"gin-quickstart/backend/internal/user"
)

// Eventos de amizade e bloqueio (friendship.EventPublisher).

func (h *Hub) PublishFriendRequest(recipientID string, requester *user.User) {
	h.publishFriendEvent("friend:request", recipientID, requester)
	h.syncFriends(requester)
}

func (h *Hub) PublishFriendAccepted(requesterID string, friend *user.User) {
	h.publishFriendEvent("friend:request:accepted", requesterID, friend)
	h.syncFriends(friend)
}

func (h *Hub) PublishFriendDeclined(requesterID string, declined *user.User) {
	h.publishFriendEvent("friend:request:declined", requesterID, declined)
	h.syncFriends(declined)
}

func (h *Hub) PublishFriendCancelled(recipientID string, requester *user.User) {
	h.publishFriendEvent("friend:request:cancelled", recipientID, requester)
	h.syncFriends(requester)
}

func (h *Hub) PublishFriendRemoved(recipientID string, removed *user.User) {
	h.publishFriendEvent("friend:removed", recipientID, removed)
}

func (h *Hub) PublishUserBlocked(blockerID string, blocked *user.User) {
	h.publishFriendEvent("relationship:blocked", blockerID, blocked)
}

func (h *Hub) PublishUserUnblocked(blockerID string, unblocked *user.User) {
	h.publishFriendEvent("relationship:unblocked", blockerID, unblocked)
}

func (h *Hub) publishFriendEvent(eventType string, recipientID string, target *user.User) {
	if recipientID == "" || target == nil {
		return
	}
	h.BroadcastToRoom("user:"+recipientID, wsevent.Marshal(eventType, map[string]interface{}{
		"user_id": target.ID,
		"user":    target,
	}))
}

// syncFriends avisa os outros aparelhos de quem agiu (pediu, aceitou, recusou ou
// cancelou): a lista dele também mudou e o evento da ação só vai para a outra
// pessoa. O app relê as listas; versões antigas ignoram o tipo ou releem.
func (h *Hub) syncFriends(actor *user.User) {
	if actor == nil || actor.ID == "" {
		return
	}
	h.PublishFriendSync(actor.ID)
}

// PublishFriendSync manda os aparelhos da pessoa relerem as listas de amizade.
func (h *Hub) PublishFriendSync(userID string) {
	h.SendToUser(userID, wsevent.Marshal("friend:sync", map[string]string{}))
}
