package topic

import (
	"errors"
	"reflect"
	"slices"
	"testing"

	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
)

// inner guarda o que chegou ao hub.
type inner struct {
	message.EventPublisher
	created []message.CreateEvent
	deleted int
}

func (p *inner) PublishMessageCreate(ev message.CreateEvent) { p.created = append(p.created, ev) }
func (p *inner) PublishMessageDelete(message.DeleteEvent)    { p.deleted++ }

func (r *rig) publisher() (message.EventPublisher, *inner) {
	hub := &inner{}
	return WrapMessages(hub, NewTracker(r.store, r.perms, byNick{}, r.events)), hub
}

func says(channelID, author, content string) message.CreateEvent {
	return message.CreateEvent{ServerID: "s1", ChannelID: &channelID, Message: message.Message{ID: "x", AuthorID: author, Content: content}}
}

func TestMensagemNoTopicoPoeQuemEscreveuEQuemFoiCitado(t *testing.T) {
	r := newRig(t)
	topic := r.opened(t, "geral")
	pub, hub := r.publisher()

	pub.PublishMessageCreate(says(topic.ID, "bia", "oi @mod e @estranho"))

	got := hub.created[0].Topic
	if got == nil || got.ParentID != "geral" || got.Name != "Sorvete" {
		t.Fatalf("entrega: %+v", got)
	}
	if members := slices.Sorted(slices.Values(got.MemberIDs)); !reflect.DeepEqual(members, []string{"ana", "bia", "mod"}) {
		t.Errorf("participantes: %v (quem não é do servidor fica de fora)", members)
	}
	if view := got.View.(Topic); view.MessageCount != 1 || view.Joined != nil {
		t.Errorf("o evento leva a contagem nova e nada de uma pessoa só: %+v", view)
	}
	if want := []string{"topic:joined>mod", "topic:joined>bia", "topic:activity>aberto:geral"}; !reflect.DeepEqual(r.events.log, want) {
		t.Errorf("eventos: %v", r.events.log)
	}
}

func TestMensagemReabreOArquivado(t *testing.T) {
	r := newRig(t)
	topic := r.opened(t, "geral")
	pub, _ := r.publisher()
	r.store.topics[topic.ID].Archived = true

	pub.PublishMessageCreate(says(topic.ID, "ana", "voltei"))

	if !reflect.DeepEqual(r.events.log, []string{"topic:update>geral"}) {
		t.Errorf("reaberto volta para a barra de todos: %v", r.events.log)
	}
}

func TestMencaoEmMassaAvisaSemPorNoTopico(t *testing.T) {
	r := newRig(t)
	topic := r.opened(t, "geral")
	pub, hub := r.publisher()

	role := says(topic.ID, "ana", "@mod")
	role.Message.MentionRoles = []message.RoleMention{{ID: "mod"}}
	role.Message.Content = "olha isso"
	pub.PublishMessageCreate(role)
	all := says(topic.ID, "ana", "olha")
	all.Message.MentionEveryone = ptr(message.MentionAll)
	pub.PublishMessageCreate(all)
	system := says(topic.ID, "bot", "aviso")
	system.Message.SystemKind = ptr("x")
	pub.PublishMessageCreate(system)

	if got := hub.created[0].Topic.MentionedIDs; !reflect.DeepEqual(got, []string{"mod"}) {
		t.Errorf("cargo: %v", got)
	}
	if got := hub.created[1].Topic.MentionedIDs; len(got) != 5 {
		t.Errorf("@all: %v", got)
	}
	if got := r.store.members[topic.ID]; !reflect.DeepEqual(got, []string{"ana"}) {
		t.Errorf("participantes: %v", got)
	}
}

func TestCanalComumPassaDireto(t *testing.T) {
	r := newRig(t)
	pub, hub := r.publisher()
	pub.PublishMessageCreate(says("geral", "ana", "oi"))
	conversation := "dm"
	pub.PublishMessageCreate(message.CreateEvent{ConversationID: &conversation})
	pub.PublishMessageDelete(message.DeleteEvent{ConversationID: &conversation})
	if len(hub.created) != 2 || hub.created[0].Topic != nil || hub.deleted != 1 || len(r.events.log) != 0 {
		t.Errorf("hub %+v, eventos %v", hub, r.events.log)
	}
}

func TestApagarMensagemDescontaDaContagem(t *testing.T) {
	r := newRig(t)
	topic := r.opened(t, "geral")
	pub, hub := r.publisher()
	r.store.topics[topic.ID].MessageCount = 3
	pub.PublishMessageDelete(message.DeleteEvent{ChannelID: &topic.ID, MessageID: "x"})
	if r.store.topics[topic.ID].MessageCount != 2 || hub.deleted != 1 {
		t.Errorf("contagem %d", r.store.topics[topic.ID].MessageCount)
	}
	delete(r.store.topics, topic.ID)
	r.store.topics[topic.ID] = &Topic{ID: topic.ID}
	r.store.err = errors.New("banco fora")
	pub.PublishMessageDelete(message.DeleteEvent{ChannelID: &topic.ID, MessageID: "y"})
	if hub.deleted != 2 {
		t.Error("banco fora não segura o evento")
	}
}

func TestBancoForaNaoSeguraAMensagem(t *testing.T) {
	r := newRig(t)
	topic := r.opened(t, "geral")
	hub := &inner{}
	pub := WrapMessages(hub, NewTracker(r.store, r.perms, byNick{err: errors.New("x")}, r.events))
	r.store.err = errors.New("banco fora")
	pub.PublishMessageCreate(says(topic.ID, "ana", "oi"))
	if len(hub.created) != 1 || hub.created[0].Topic == nil {
		t.Fatalf("a mensagem sai como de tópico (e só para quem está com ele aberto): %+v", hub.created)
	}
	r.store.err = nil
	r.perms.SetTopic("sumiu", permission.ChannelRef{ServerID: "s1", ParentID: "geral"})
	r.store.topics["sumiu"] = &Topic{ID: "sumiu"}
	ev := says("sumiu", "ana", "oi")
	ev.ServerID = "s2"
	pub.PublishMessageCreate(ev)
	if len(hub.created) != 2 || hub.created[1].Topic.MemberIDs != nil {
		t.Error("sem as permissões do servidor ninguém de fora é avisado")
	}
}
