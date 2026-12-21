package websocket

import (
	"reflect"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/message"
)

// Mensagem de canal chega uma vez só a quem está na sala do canal e na do
// servidor; quem só está no servidor recebe se vê o canal; quem não vê, nada.
func TestChannelMessageReachesEachConnectionOnce(t *testing.T) {
	h, clients := hubWithServerMembers(visibilitySnapshot(), "dono", "vip", "ana")
	h.Subscribe(clients["dono"], "channel:geral")
	h.Subscribe(clients["vip"], "channel:segredo")
	for _, c := range clients {
		events(c)
	}

	general, secret := "geral", "segredo"
	h.PublishMessageCreate(message.CreateEvent{ServerID: "s1", ChannelID: &general})
	h.PublishMessageCreate(message.CreateEvent{ServerID: "s1", ChannelID: &secret})

	want := map[string][]string{
		"dono": {"message:create", "message:create"}, // geral aberto + segredo pelo servidor
		"vip":  {"message:create", "message:create"}, // geral pelo servidor + segredo aberto
		"ana":  {"message:create"},                   // só o geral, pelo servidor
	}
	for user, c := range clients {
		if got := events(c); !reflect.DeepEqual(got, want[user]) {
			t.Errorf("%s recebeu %v, want %v", user, got, want[user])
		}
	}
}

// Sem provedor de permissões a sala do servidor não recebe, mas quem está com o
// canal aberto (já validado ao entrar na sala) continua recebendo.
func TestChannelRoomReceivesWithoutVisibility(t *testing.T) {
	h := NewHub()
	c := newTestClient(h, "ana")
	h.Register(c)
	h.Subscribe(c, "server:s1")
	h.Subscribe(c, "channel:geral")
	events(c)

	general := "geral"
	h.PublishMessageCreate(message.CreateEvent{ServerID: "s1", ChannelID: &general})
	if got := events(c); !reflect.DeepEqual(got, []string{"message:create"}) {
		t.Fatalf("recebeu %v, want uma message:create", got)
	}
}

// DM chega uma vez a quem está com a conversa aberta e na sala pessoal.
func TestConversationMessageReachesEachConnectionOnce(t *testing.T) {
	h := NewHub()
	ana, bia := newTestClient(h, "ana"), newTestClient(h, "bia")
	for _, c := range []*Client{ana, bia} {
		h.Register(c)
		h.Subscribe(c, "user:"+c.userID)
	}
	h.Subscribe(ana, "conversation:dm1")
	events(ana)
	events(bia)

	dm := "dm1"
	h.PublishMessageCreate(message.CreateEvent{ConversationID: &dm, UserIDs: []string{"ana", "bia"}})
	for _, c := range []*Client{ana, bia} {
		if got := events(c); !reflect.DeepEqual(got, []string{"message:create"}) {
			t.Errorf("%s recebeu %v, want uma message:create", c.userID, got)
		}
	}
}

// Canal 18+: quem não confirmou a idade não recebe a mensagem, nem com a sala do
// canal pedida; quem recebe sabe que o aviso não pode mostrar o texto.
func TestCanal18SoVaiParaQuemConfirmou(t *testing.T) {
	snap := visibilitySnapshot().WithAgeRestricted("geral").WithAdult("vip", time.Now().Add(-time.Hour))
	h, clients := hubWithServerMembers(snap, "dono", "vip", "ana")
	h.Subscribe(clients["ana"], "channel:geral")
	h.RevalidateServer("s1") // o canal acabou de virar 18+
	for _, c := range clients {
		events(c)
	}
	general := "geral"
	h.PublishMessageCreate(message.CreateEvent{ServerID: "s1", ChannelID: &general})
	for _, who := range []string{"dono", "ana"} {
		if got := events(clients[who]); len(got) != 0 {
			t.Errorf("%s recebeu %v", who, got)
		}
	}
	if raw := string(<-clients["vip"].send); !strings.Contains(raw, `"age_restricted":true`) {
		t.Errorf("vip: %s", raw)
	}
	// O canal em si continua na lista de todos.
	h.BroadcastToServerListing("s1", "geral", []byte(`{"type":"channel:update"}`))
	if got := events(clients["ana"]); !reflect.DeepEqual(got, []string{"channel:update"}) {
		t.Errorf("lista da ana: %v", got)
	}
}

func TestSoCanal18LevaAMarca(t *testing.T) {
	h, _ := hubWithServerMembers(visibilitySnapshot().WithAgeRestricted("segredo"), "dono")
	general, secret, gone := "geral", "segredo", "nao-existe"
	for _, tt := range []struct {
		server  string
		channel *string
		want    bool
	}{{"s1", &secret, true}, {"s1", &general, false}, {"s1", &gone, false}, {"s1", nil, false}, {"", &secret, false}} {
		if got := h.ageRestricted(tt.server, tt.channel); got != tt.want {
			t.Errorf("ageRestricted(%q, %v) = %v", tt.server, tt.channel, got)
		}
	}
}
