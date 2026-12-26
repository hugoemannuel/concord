package websocket

import (
	"gin-quickstart/backend/internal/platform/wsevent"
	"gin-quickstart/backend/internal/user"
)

// Eventos de amizade e bloqueio (friendship.EventPublisher).

func (h *Hub) PublishFriendRequest(recipientID string, requester *user.User) {
	h.publishFriendEvent("friend:request", recipientID, requester)
}

func (h *Hub) PublishFriendAccepted(requesterID string, friend *user.User) {
	h.publishFriendEvent("friend:request:accepted", requesterID, friend)
}

func (h *Hub) PublishFriendDeclined(requesterID string, declined *user.User) {
	h.publishFriendEvent("friend:request:declined", requesterID, declined)
}

func (h *Hub) PublishFriendCancelled(recipientID string, requester *user.User) {
	h.publishFriendEvent("friend:request:cancelled", recipientID, requester)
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
