package websocket

import (
	"gin-quickstart/backend/internal/channel"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/wsevent"
)

// channelEventName: o fórum tem evento próprio, que os apps de antes dele ignoram
// (senão ele apareceria como canal de texto).
func channelEventName(event channel.CreateEvent, action string) string {
	if event.Channel.Type == channel.TypeForum {
		return "forum:channel:" + action
	}
	return "channel:" + action
}

func (h *Hub) PublishChannelCreate(event channel.CreateEvent) {
	h.BroadcastToServerListing(event.ServerID, event.Channel.ID, wsevent.Marshal(channelEventName(event, "create"), event))
}

func (h *Hub) PublishChannelUpdate(event channel.CreateEvent) {
	h.BroadcastToServerListing(event.ServerID, event.Channel.ID, wsevent.Marshal(channelEventName(event, "update"), event))
}

// BroadcastToServerListing manda para a sala do servidor o que é da lista de
// canais (o canal em si e quem está na voz dele), a quem o vê nela. O canal 18+
// aparece na lista de quem não confirmou a idade; o que está dentro do canal vai
// por BroadcastToServerChannel ou publishToChannel.
func (h *Hub) BroadcastToServerListing(serverID, channelID string, event []byte) {
	snap := h.snapshot(serverID)
	if snap == nil {
		return
	}
	h.BroadcastToRoomFiltered("server:"+serverID, event, func(userID string) bool {
		return snap.CanList(channelID, userID)
	})
}

// ChannelViewers: quem vê o canal na lista neste momento (nil = não deu para saber).
func (h *Hub) ChannelViewers(serverID, channelID string) func(userID string) bool {
	snap := h.snapshot(serverID)
	if snap == nil {
		return nil
	}
	seen := map[string]bool{}
	for userID := range snap.MemberRoles {
		seen[userID] = snap.CanList(channelID, userID)
	}
	return func(userID string) bool { return seen[userID] }
}

func (h *Hub) PublishChannelDelete(event channel.DeleteEvent) {
	room, payload := "server:"+event.ServerID, wsevent.Marshal("channel:delete", event)
	if event.Viewers == nil {
		h.BroadcastToRoom(room, payload)
		return
	}
	h.BroadcastToRoomFiltered(room, payload, event.Viewers)
}

// PublishChannelReorder manda a cada um só os ids que ele vê: a ordem dos canais não
// pode entregar quais canais privados existem.
func (h *Hub) PublishChannelReorder(event channel.ReorderEvent) {
	snap := h.snapshot(event.ServerID)
	if snap == nil {
		return
	}
	h.mu.RLock()
	defer h.mu.RUnlock()
	payloads := map[string][]byte{}
	for client := range h.rooms["server:"+event.ServerID] {
		payload, ready := payloads[client.userID]
		if !ready {
			payload = wsevent.Marshal("channel:reorder", reorderSeenBy(event, snap, client.userID))
			payloads[client.userID] = payload
		}
		select {
		case client.send <- payload:
		default:
			// cliente lento: perde este aviso, como nos outros eventos
		}
	}
}

func reorderSeenBy(event channel.ReorderEvent, snap *permission.Snapshot, userID string) channel.ReorderEvent {
	visible := make([]string, 0, len(event.ChannelIDs))
	for _, id := range event.ChannelIDs {
		if snap.CanList(id, userID) {
			visible = append(visible, id)
		}
	}
	event.ChannelIDs = visible
	return event
}
