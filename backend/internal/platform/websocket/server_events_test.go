package websocket

import (
	"testing"

	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/server"
)

func TestPublishServerEventsToUsers(t *testing.T) {
	h := NewHub()
	ana, bia, cris := newTestClient(h, "ana"), newTestClient(h, "bia"), newTestClient(h, "cris")
	h.Register(ana)
	h.Register(bia)
	h.Register(cris)
	h.Subscribe(ana, "user:ana")
	h.Subscribe(bia, "user:bia")
	h.Subscribe(cris, "user:cris")
	for _, c := range []*Client{ana, bia, cris} {
		for len(c.send) > 0 {
			<-c.send
		}
	}

	h.PublishServerUpdateToUsers(server.UpdateEvent{ServerID: "s1", Server: server.Server{ID: "s1", Name: "Sala"}}, []string{"ana", "bia"})
	if got := nextType(t, ana); got != "server:update" {
		t.Errorf("ana recebeu %q, quer server:update", got)
	}
	if got := nextType(t, bia); got != "server:update" {
		t.Errorf("bia recebeu %q, quer server:update", got)
	}
	if got := nextType(t, cris); got != "" {
		t.Errorf("cris (fora da lista) recebeu %q", got)
	}

	h.PublishServerDeleteToUsers(server.DeleteEvent{ServerID: "s1"}, []string{"ana"})
	if got := nextType(t, ana); got != "server:delete" {
		t.Errorf("ana recebeu %q, quer server:delete", got)
	}
	if got := nextType(t, bia); got != "" {
		t.Errorf("bia recebeu %q", got)
	}
}

func TestRevalidateServerDerrubaSalasDeServidorSuspenso(t *testing.T) {
	snap := permission.NewSnapshot("s1", "dono", permission.DefaultEveryone).
		WithMember("dono").
		WithMember("ana").
		WithChannel("c1", permission.ChannelText)
	store := &permission.StaticStore{Snapshots: map[string]*permission.Snapshot{"s1": snap}}
	perms := permission.NewService(store)

	h := NewHub()
	h.SetVisibility(perms)
	dono, ana := newTestClient(h, "dono"), newTestClient(h, "ana")
	h.Register(dono)
	h.Register(ana)
	h.Subscribe(dono, "server:s1")
	h.Subscribe(dono, "channel:c1")
	h.Subscribe(ana, "server:s1")
	h.Subscribe(ana, "channel:c1")

	// Suspende o servidor e invalida o snapshot.
	snap.WithSuspended()
	perms.InvalidateServer("s1")
	h.RevalidateServer("s1")

	h.mu.RLock()
	serverCount := len(h.rooms["server:s1"])
	channelCount := len(h.rooms["channel:c1"])
	h.mu.RUnlock()
	if serverCount != 0 || channelCount != 0 {
		t.Fatalf("salas após suspensão: server=%d channel=%d, quer 0 e 0", serverCount, channelCount)
	}
}
