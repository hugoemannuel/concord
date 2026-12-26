package websocket

import (
	"strings"
	"testing"

	"gin-quickstart/backend/internal/server"
	"gin-quickstart/backend/internal/user"
)

// online liga um aparelho de cada pessoa e devolve quantas vezes ela recebeu um tipo.
func online(t *testing.T, h *Hub, ids ...string) func(id, eventType string) int {
	t.Helper()
	clients := map[string]*Client{}
	for _, id := range ids {
		cl := newTestClient(h, id)
		h.Register(cl)
		h.Subscribe(cl, "user:"+id)
		for len(cl.send) > 0 {
			<-cl.send
		}
		clients[id] = cl
	}
	seen := map[string][]string{}
	return func(id, eventType string) int {
		for len(clients[id].send) > 0 {
			seen[id] = append(seen[id], string(<-clients[id].send))
		}
		n := 0
		for _, raw := range seen[id] {
			if strings.Contains(raw, `"type":"`+eventType+`"`) {
				n++
			}
		}
		return n
	}
}

// Pedir, aceitar, recusar e cancelar mudam também a lista de quem agiu: os
// outros aparelhos dessa pessoa precisam saber. Remover e bloquear já avisam os
// dois lados pelo evento próprio.
func TestQuemAgeNaAmizadeAvisaOsPropriosAparelhos(t *testing.T) {
	h := NewHub()
	got := online(t, h, "ana", "bia")
	ana := &user.User{ID: "ana", Username: "ana"}

	for i, publish := range []func(string, *user.User){
		h.PublishFriendRequest, h.PublishFriendAccepted, h.PublishFriendDeclined, h.PublishFriendCancelled,
	} {
		publish("bia", ana)
		if n := got("ana", "friend:sync"); n != i+1 {
			t.Errorf("ação %d: quem agiu recebeu %d friend:sync, quer %d", i, n, i+1)
		}
	}
	h.PublishFriendRemoved("bia", ana)
	h.PublishUserBlocked("bia", ana)
	h.PublishUserUnblocked("bia", ana)
	if n := got("ana", "friend:sync"); n != 4 {
		t.Errorf("remover e bloquear mandaram friend:sync: %d, quer 4", n)
	}
	if n := got("bia", "friend:sync"); n != 0 {
		t.Errorf("a outra pessoa recebeu %d friend:sync, quer 0 (ela tem o evento da ação)", n)
	}
}

func TestQuemEntraNoServidorAvisaOsPropriosAparelhos(t *testing.T) {
	h := NewHub()
	got := online(t, h, "ana", "bia")

	h.PublishMemberJoin(server.MemberJoinEvent{ServerID: "s1", Member: server.ServerMember{UserID: "ana"}})

	if n := got("ana", "server:joined"); n != 1 {
		t.Errorf("quem entrou recebeu %d server:joined, quer 1", n)
	}
	if n := got("bia", "server:joined"); n != 0 {
		t.Errorf("outra pessoa recebeu %d server:joined, quer 0", n)
	}
}
