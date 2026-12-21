package websocket

import (
	"reflect"
	"testing"

	"gin-quickstart/backend/internal/channel"
	"gin-quickstart/backend/internal/message"
)

// Mensagem de tópico: quem está com ele aberto recebe message:create; quem
// participa, topic:message; o resto do servidor (e os apps antigos), nada.
func TestMensagemDeTopicoSoAlcancaQuemParticipa(t *testing.T) {
	snap := visibilitySnapshot().WithTopic("topico", "geral", false).WithTopic("secreto", "segredo", false)
	h, clients := hubWithServerMembers(snap, "dono", "vip", "ana")
	h.Subscribe(clients["dono"], "channel:topico")
	for _, c := range clients {
		events(c)
	}

	id := "topico"
	h.PublishMessageCreate(message.CreateEvent{ServerID: "s1", ChannelID: &id, Topic: &message.TopicDelivery{ID: id, MemberIDs: []string{"dono", "vip"}}})
	h.PublishMessageUpdate(message.UpdateEvent{ServerID: "s1", ChannelID: &id})
	h.PublishMessageDelete(message.DeleteEvent{ServerID: "s1", ChannelID: &id, MessageID: "m1"})
	secret := "secreto"
	h.PublishMessageCreate(message.CreateEvent{ServerID: "s1", ChannelID: &secret, Topic: &message.TopicDelivery{ID: secret, MemberIDs: []string{"ana"}}})

	want := map[string][]string{
		"dono": {"message:create", "message:update", "message:delete"},
		"vip":  {"topic:message"},
		"ana":  nil, // não participa do primeiro e não vê o canal do segundo
	}
	for user, c := range clients {
		if got := events(c); len(got)+len(want[user]) > 0 && !reflect.DeepEqual(got, want[user]) {
			t.Errorf("%s recebeu %v, queria %v", user, got, want[user])
		}
	}
}

func TestRevalidateTiraDoTopicoQuemPerdeuOCanal(t *testing.T) {
	snap := visibilitySnapshot().WithTopic("secreto", "segredo", false)
	h, clients := hubWithServerMembers(snap, "vip")
	h.Subscribe(clients["vip"], "channel:secreto")
	h.Subscribe(clients["vip"], "channel:de-outro-servidor")

	snap.WithMember("vip") // perde o cargo que via o canal
	h.RevalidateServer("s1")

	if got := roomsOf(clients["vip"]); !reflect.DeepEqual(got, []string{"channel:de-outro-servidor", "server:s1"}) {
		t.Fatalf("salas do vip: %v", got)
	}
}

func TestCanalDeForumTemEventoProprio(t *testing.T) {
	h, clients := hubWithServerMembers(visibilitySnapshot(), "ana")
	events(clients["ana"])
	h.PublishChannelCreate(channel.CreateEvent{ServerID: "s1", Channel: channel.Channel{ID: "geral", Type: channel.TypeForum}})
	h.PublishChannelUpdate(channel.CreateEvent{ServerID: "s1", Channel: channel.Channel{ID: "geral", Type: channel.TypeForum}})
	h.PublishToChannelViewers("s1", "segredo", "topic:create", nil)
	h.PublishToChannelViewers("s1", "geral", "topic:create", nil)
	want := []string{"forum:channel:create", "forum:channel:update", "topic:create"}
	if got := events(clients["ana"]); !reflect.DeepEqual(got, want) {
		t.Errorf("ana recebeu %v, queria %v", got, want)
	}
}
