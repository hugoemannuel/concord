package main

import (
	"context"
	"encoding/json"
	"net/http"
	"slices"
	"testing"

	"gin-quickstart/backend/internal/platform/websocket"

	"github.com/google/uuid"
)

// Quem vê se a pessoa está online, no servidor inteiro e no Postgres de verdade.
// "dono", "ana", "bia" e "caio" dividem servidor; "fora" não conhece ninguém.
func TestDBStatusSoParaQuemConhece(t *testing.T) {
	w := newAdultApp(t)
	ctx := context.Background()
	w.person("fora")
	w.person("grupo")
	exec := func(sql string, args ...any) {
		t.Helper()
		if _, err := w.db.Exec(ctx, sql, args...); err != nil {
			t.Fatal(err)
		}
	}
	conv := uuid.NewString()
	exec(`INSERT INTO conversations (id, type, name, owner_id) VALUES ($1, 'group', 'turma', $2)`, conv, w.ids["ana"])
	exec(`INSERT INTO conversation_members (conversation_id, user_id) VALUES ($1, $2), ($1, $3)`, conv, w.ids["ana"], w.ids["grupo"])
	exec(`INSERT INTO user_blocks (blocker_id, blocked_id) VALUES ($1, $2)`, w.ids["ana"], w.ids["caio"])

	got, err := websocket.NewSQLAudience(w.db).PresenceAudience(ctx, w.ids["ana"])
	if err != nil {
		t.Fatal(err)
	}
	for name, sees := range map[string]bool{"dono": true, "bia": true, "grupo": true, "caio": false, "fora": false, "ana": false} {
		if slices.Contains(got, w.ids[name]) != sees {
			t.Errorf("%s vê a ana: %v; quer %v", name, !sees, sees)
		}
	}

	known, err := websocket.NewSQLAudience(w.db).Acquaintances(ctx, w.ids["ana"])
	if err != nil {
		t.Fatal(err)
	}
	for name, knows := range map[string]bool{"dono": true, "bia": true, "grupo": true, "caio": true, "fora": false, "ana": false} {
		if slices.Contains(known, w.ids[name]) != knows {
			t.Errorf("%s conhece a ana: %v; quer %v", name, !knows, knows)
		}
	}

	w.app.hub.BotConnected(w.ids["ana"]) // conta como online, sem abrir um WebSocket
	t.Cleanup(func() { w.app.hub.BotDisconnected(w.ids["ana"]) })
	for name, want := range map[string]string{"bia": "online", "grupo": "online", "fora": "offline", "caio": "offline"} {
		r := w.must(name, http.MethodGet, "/presence?ids="+w.ids["ana"], nil, http.StatusOK)
		var statuses map[string]string
		if err := json.Unmarshal([]byte(r.body), &statuses); err != nil {
			t.Fatal(err)
		}
		if statuses[w.ids["ana"]] != want {
			t.Errorf("GET /presence, %s: %s; quer %s", name, r.body, want)
		}
		if r := w.must(name, http.MethodGet, "/users/"+w.ids["ana"]+"/profile", nil, http.StatusOK); r.field("status") != want {
			t.Errorf("perfil, %s: status %q; quer %q", name, r.field("status"), want)
		}
	}
}
