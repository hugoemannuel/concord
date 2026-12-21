package push

import (
	"testing"
	"time"

	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/notifysettings"
)

func topicEvent() message.CreateEvent {
	id := "t1"
	return message.CreateEvent{ChannelID: &id, ServerID: "s1",
		Message: message.Message{ID: "m1", AuthorID: "u-ana", Content: "oi", Author: &message.Author{DisplayName: "Ana"}},
		Topic:   &message.TopicDelivery{ID: id, ParentID: "geral", MemberIDs: []string{"u-ana", "u-bia"}, MentionedIDs: []string{"u-caio"}}}
}

func TestPushDeTopicoVaiParaQuemParticipa(t *testing.T) {
	r := newRig()
	r.n.OnMessage(topicEvent())
	if len(r.sender.sent) != 1 || r.sender.sent[0].Token != "tok-bia" {
		t.Fatalf("enviados: %+v", r.sender.sent)
	}
	m := r.sender.sent[0]
	if m.Title != "Ana em geral" || m.Data["channel_id"] != "t1" || m.Data["parent_id"] != "geral" || m.Data["type"] != "mention" {
		t.Errorf("notificação: %+v", m)
	}
}

func TestPreferenciasNoTopico(t *testing.T) {
	now := time.Unix(1000, 0)
	muted := notifysettings.Settings{Muted: true, Level: notifysettings.LevelAll}
	mentions := notifysettings.Settings{Level: notifysettings.LevelMentions}
	nothing := notifysettings.Settings{Level: notifysettings.LevelNothing}
	rooms := []string{"t1", "geral"}
	type scopes = map[string]notifysettings.Settings
	tests := []struct {
		name             string
		server, channels scopes
		member, direct   bool
	}{
		{"sem preferência recebe tudo", nil, nil, true, true},
		{"tópico silenciado", nil, scopes{"t1": muted}, false, false},
		{"canal silenciado cala o tópico", nil, scopes{"geral": muted}, false, false},
		{"canal só com menções", nil, scopes{"geral": mentions}, false, true},
		{"servidor só com menções", scopes{"s1": mentions}, nil, false, true},
		{"o tópico vale mais que o canal", nil, scopes{"t1": mentions, "geral": nothing}, false, true},
		{"nada é nada", nil, scopes{"t1": nothing}, false, false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			all := notifysettings.All{Servers: tt.server, Channels: tt.channels}
			if got := allowed(all, "s1", rooms, reachMember, now); got != tt.member {
				t.Errorf("participante: %v", got)
			}
			if got := allowed(all, "s1", rooms, reachDirect, now); got != tt.direct {
				t.Errorf("citado: %v", got)
			}
		})
	}
}

// "Ignorar @all" não pode render menos aviso que uma mensagem comum do tópico.
func TestQuemIgnoraMencaoEmMassaRecebeComoParticipante(t *testing.T) {
	r := newRig()
	r.settings.all["u-bia"] = notifysettings.All{Servers: map[string]notifysettings.Settings{"s1": {SuppressEveryone: true}}}
	r.settings.all["u-caio"] = r.settings.all["u-bia"]
	all := message.MentionAll
	ev := topicEvent()
	ev.Message.MentionEveryone = &all
	r.n.OnMessage(ev)
	expectTokens(t, r, "tok-bia") // o caio não participa: segue sem o @all
}
