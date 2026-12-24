package apidoc

import (
	"gin-quickstart/backend/internal/botevent"
	"gin-quickstart/backend/internal/botgateway"
	"gin-quickstart/backend/internal/interaction"
)

// eventData: o data de cada evento do gateway.
var eventData = map[string]any{
	"ready":                 botgateway.Ready{},
	botevent.MessageCreate:  botevent.MessageData{},
	botevent.MessageUpdate:  botevent.MessageData{},
	botevent.MessageDelete:  botevent.MessageDeleteData{},
	botevent.ReactionAdd:    botevent.ReactionData{},
	botevent.ReactionRemove: botevent.ReactionData{},
	botevent.MemberJoin:     botevent.MemberData{},
	botevent.MemberUpdate:   botevent.MemberData{},
	botevent.MemberLeave:    botevent.MemberLeaveData{},
	botevent.ChannelCreate:  botevent.ChannelData{},
	botevent.ChannelUpdate:  botevent.ChannelData{},
	botevent.ChannelDelete:  botevent.ChannelDeleteData{},
	botevent.RoleCreate:     botevent.RoleData{},
	botevent.RoleUpdate:     botevent.RoleData{},
	botevent.RoleDelete:     botevent.RoleDeleteData{},
	botevent.ServerJoin:     botevent.ServerData{},
	botevent.ServerUpdate:   botevent.ServerData{},
	botevent.ServerLeave:    botevent.ServerLeaveData{},
	botevent.Interaction:    interaction.Event{},
}

// events põe em Eventos o formato de cada evento do gateway.
func (t *types) events() {
	properties := object{}
	for name, data := range eventData {
		properties[name] = t.of(data)
	}
	t.named["Eventos"] = object{"type": "object", "description": "O data de cada evento do gateway, pelo nome do evento.", "properties": properties}
}
