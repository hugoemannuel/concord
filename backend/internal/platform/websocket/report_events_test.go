package websocket

import (
	"encoding/json"
	"reflect"
	"testing"

	"gin-quickstart/backend/internal/permission"
)

func TestServerReportsChangedSoParaAdministrator(t *testing.T) {
	snap := permission.NewSnapshot("s1", "dono", permission.DefaultEveryone).
		WithRole("admin", 2, permission.Administrator).
		WithRole("mod", 1, permission.ManageMessages).
		WithMember("dono").
		WithMember("admin", "admin").
		WithMember("mod", "mod").
		WithMember("ana")

	h, clients := hubWithServerMembers(snap, "dono", "admin", "mod", "ana")
	for _, c := range clients {
		events(c)
	}

	h.PublishServerReportsChanged("s1")
	for user, want := range map[string][]string{
		"dono":  {"server:reports"},
		"admin": {"server:reports"},
		"mod":   nil,
		"ana":   nil,
	} {
		if got := events(clients[user]); !reflect.DeepEqual(got, want) {
			t.Errorf("%s recebeu %v, quer %v", user, got, want)
		}
	}
}

func TestSalinhaReportsChangedVaiParaOTime(t *testing.T) {
	h := NewHub()
	tech := newTestClient(h, "tech-1")
	other := newTestClient(h, "ana")
	h.Register(tech)
	h.Register(other)
	h.Subscribe(tech, "user:tech-1")
	h.Subscribe(other, "user:ana")
	events(tech)
	events(other)

	h.PublishSalinhaReportsChanged([]string{"tech-1"})
	if len(other.send) != 0 {
		t.Fatalf("quem não é do time não deveria receber evento")
	}
	if len(tech.send) != 1 {
		t.Fatalf("eventos para tech = %d, quer 1", len(tech.send))
	}
	var ev struct {
		Type string `json:"type"`
	}
	_ = json.Unmarshal(<-tech.send, &ev)
	if ev.Type != "salinha:reports" {
		t.Fatalf("evento = %q, quer salinha:reports", ev.Type)
	}
}
