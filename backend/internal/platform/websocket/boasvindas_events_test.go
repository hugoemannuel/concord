package websocket

import (
	"reflect"
	"testing"
)

// O acesso de uma pessoa mudou: só ela relê os canais; quem perdeu o canal sai da sala.
func TestAcessoDeUmaPessoaEBoasVindas(t *testing.T) {
	snap := visibilitySnapshot()
	h, clients := hubWithServerMembers(snap, "ana", "vip")
	for user, c := range clients {
		h.Subscribe(c, "user:"+user)
		events(c)
	}
	h.Subscribe(clients["vip"], "channel:segredo")
	hooked := make(chan string, 1)
	h.SetPermissionsChangedHook(func(serverID string) { hooked <- serverID })

	snap.WithMember("vip") // perdeu o cargo
	h.PublishMemberAccessChanged("s1", "vip")
	if got := <-hooked; got != "s1" {
		t.Errorf("chamadas reajustadas em %q", got)
	}
	if _, in := h.rooms["channel:segredo"][clients["vip"]]; in {
		t.Error("quem não vê mais o canal continua na sala")
	}
	h.PublishBoasVindasMember("s1", "vip")
	h.PublishBoasVindasConfig("s1")
	for user, want := range map[string][]string{
		"vip": {"server:permissions:invalidate", "boasvindas:member", "boasvindas:config"},
		"ana": {"boasvindas:config"},
	} {
		if got := events(clients[user]); !reflect.DeepEqual(got, want) {
			t.Errorf("%s recebeu %v, quer %v", user, got, want)
		}
	}
}
