package main

import (
	"context"
	"net/http"
	"slices"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/usageobs"
)

// Rota renomeada deixaria de contar sem ninguém notar: o painel diria "ninguém usa".
func TestDBUsoSoContaRotasQueExistem(t *testing.T) {
	w := newAdultApp(t)
	registered := map[string]bool{}
	for _, r := range w.router.Routes() {
		registered[r.Method+" "+r.Path] = true
	}
	for _, r := range usageobs.CountedRoutes() {
		if !registered[r] {
			t.Errorf("a tabela de uso tem %s, que não existe no roteador", r)
		}
	}
}

// Do pedido ao banco: a busca (servidor), a mesa de sons (WebSocket) e a câmera
// (app) da Ana, gravadas até no desligamento; o painel só abre para dev.
func TestDBUsoDoPedidoAoPainel(t *testing.T) {
	w := newAdultApp(t)
	if s := w.call("ana", http.MethodGet, "/servers/"+w.server+"/messages/search?q=oi", nil).status; s != http.StatusOK {
		t.Fatalf("busca = %d", s)
	}
	w.app.usage.CallRouter(w.app.callService).HandleCallMessage(w.ids["ana"], "call:soundboard", []byte(`{}`))
	w.must("ana", http.MethodPost, "/obs/usage", m{"platform": "web", "app_version": "0.8.0", "minutes": 2, "uses": m{"camera": 1}}, http.StatusNoContent)

	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	w.app.usage.Run(ctx) // como no desligamento

	rows, err := w.db.Query(context.Background(), `SELECT feature || ' ' || times FROM usage_people WHERE user_id = $1 ORDER BY 1`, w.ids["ana"])
	if err != nil {
		t.Fatal(err)
	}
	var got []string
	for rows.Next() {
		var line string
		if err := rows.Scan(&line); err != nil {
			t.Fatal(err)
		}
		got = append(got, line)
	}
	if want := []string{"busca 1", "camera 1", "mesa_de_sons 1"}; !slices.Equal(got, want) {
		t.Errorf("usos da Ana = %v, quer %v", got, want)
	}

	w.must("ana", http.MethodGet, "/obs/usage", nil, http.StatusForbidden)
	if _, err := w.db.Exec(context.Background(), `INSERT INTO dev_badge_users (user_id) VALUES ($1)`, w.ids["bia"]); err != nil {
		t.Fatal(err)
	}
	w.must("bia", http.MethodGet, "/obs/usage?days=14", nil, http.StatusBadRequest)
	res := w.must("bia", http.MethodGet, "/obs/usage?days=7", nil, http.StatusOK)
	for _, name := range []string{"ana", "bia"} {
		if strings.Contains(res.body, w.ids[name]) {
			t.Errorf("o painel devolveu o id de alguém: %s", res.body)
		}
	}
}
