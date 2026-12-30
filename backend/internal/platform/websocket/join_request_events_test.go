package websocket

import (
	"encoding/json"
	"reflect"
	"testing"

	"gin-quickstart/backend/internal/permission"
)

// A lista de pedidos de entrada só chega a quem tem Administrador (ou é o dono).
func TestJoinRequestsChangedSoParaAdministradores(t *testing.T) {
	snap := permission.NewSnapshot("s1", "dono", permission.DefaultEveryone).
		WithRole("admin", 2, permission.Administrator).
		WithRole("gerente", 1, permission.ManageServer).
		WithMember("dono").
		WithMember("admin", "admin").
		WithMember("gerente", "gerente").
		WithMember("ana")
	h, clients := hubWithServerMembers(snap, "dono", "admin", "gerente", "ana")
	for _, c := range clients {
		events(c)
	}
	h.PublishJoinRequestsChanged("s1")
	for user, want := range map[string][]string{
		"dono":    {"server:join_requests"},
		"admin":   {"server:join_requests"},
		"gerente": nil,
		"ana":     nil,
	} {
		if got := events(clients[user]); !reflect.DeepEqual(got, want) {
			t.Errorf("%s recebeu %v, quer %v", user, got, want)
		}
	}
}

// Quem pediu fica sabendo do resultado pela própria sala.
func TestJoinRequestResolvedVaiParaQuemPediu(t *testing.T) {
	h := NewHub()
	ana := newTestClient(h, "ana")
	h.Register(ana)
	h.Subscribe(ana, "user:ana")
	for len(ana.send) > 0 {
		<-ana.send
	}
	h.PublishJoinRequestResolved("ana", "s1", true)
	var ev struct {
		Type    string `json:"type"`
		Payload struct {
			ServerID string `json:"server_id"`
			Approved bool   `json:"approved"`
		} `json:"payload"`
	}
	if len(ana.send) != 1 {
		t.Fatalf("eventos = %d, quer 1", len(ana.send))
	}
	_ = json.Unmarshal(<-ana.send, &ev)
	if ev.Type != "join_request:resolved" || ev.Payload.ServerID != "s1" || !ev.Payload.Approved {
		t.Fatalf("evento = %+v", ev)
	}
}
