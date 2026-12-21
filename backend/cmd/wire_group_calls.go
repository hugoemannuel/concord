package main

import (
	"gin-quickstart/backend/internal/call"
	"gin-quickstart/backend/internal/friendship"
	"gin-quickstart/backend/internal/push"
)

// wireGroupCalls: a chamada das conversas em grupo (ADR 0121), sobre o mesmo
// serviço de chamadas.
func (a *app) wireGroupCalls() {
	a.groupCalls = call.NewGroups(a.callService, call.GroupDeps{
		Directory:  a.conversationService,
		BlockersOf: friendship.FriendshipRepository(a.db).BlockersOf,
		Status:     a.hub.EffectiveStatus,
	})
	// Quem sai do grupo cai da chamada; quem entra passa a vê-la.
	a.conversationService.OnMembersChanged(a.groupCalls.MembersChanged)
}

// pushGroupRing: o grupo tocando vira notificação para quem está com o app fechado.
func (a *app) pushGroupRing(r call.GroupRing) {
	a.pushNotifier.OnGroupRing(push.GroupRing{
		CallID: r.CallID, ConversationID: r.ConversationID, GroupName: r.GroupName,
		CallerID: r.CallerID, CallerName: r.CallerName, UserIDs: r.UserIDs,
	})
}
