package main

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/apicredential"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/authctx"
)

// Os bots no app inteiro: criar, instalar e usar a API pelo HTTP de verdade.

// newBot cria um bot de owner, deixa público e guarda o token em w.tokens[name].
func (w *adultApp) newBot(owner, name string, patch map[string]any) string {
	w.t.Helper()
	created := w.must(owner, http.MethodPost, "/bots", map[string]any{"name": name}, http.StatusCreated)
	var body struct {
		Bot   struct{ ID string }
		Token string
	}
	if err := json.Unmarshal([]byte(created.body), &body); err != nil || !strings.HasPrefix(body.Token, "sb_") {
		w.t.Fatalf("POST /bots = %s", created.body)
	}
	w.tokens[name] = body.Token
	w.t.Cleanup(func() { w.db.Exec(context.Background(), `DELETE FROM users WHERE id = $1`, body.Bot.ID) })
	change := map[string]any{"visibility": "public"}
	for k, v := range patch {
		change[k] = v
	}
	w.must(owner, http.MethodPatch, "/bots/"+body.Bot.ID, change, http.StatusOK)
	return body.Bot.ID
}

func (w *adultApp) installBot(owner, botID string, perms int64, reads bool) {
	w.t.Helper()
	w.must(owner, http.MethodPut, "/servers/"+w.server+"/bots/"+botID, map[string]any{"permissions": perms, "reads_messages": reads}, http.StatusOK)
}

func TestDBBotNoAppInteiro(t *testing.T) {
	w := newAdultApp(t)
	open, adult := w.channel("papo", "text", false), w.channel("adulto", "text", true)
	botID := w.newBot("ana", "Ajudante", nil)

	// Fora do servidor não vê nada; ana, sem Gerenciar servidor, não instala.
	w.must("Ajudante", http.MethodGet, "/servers/"+w.server, nil, http.StatusForbidden)
	w.must("ana", http.MethodPut, "/servers/"+w.server+"/bots/"+botID, map[string]any{}, http.StatusForbidden)
	w.installBot("dono", botID, permission.SendMessages, false)

	if r := w.must("Ajudante", http.MethodGet, "/bots/@me/servers", nil, http.StatusOK); !strings.Contains(r.body, w.server) {
		t.Errorf("servidores do bot = %s", r.body)
	}
	human := w.must("ana", http.MethodPost, "/channels/"+open+"/messages", map[string]any{"content": "segredo da ana"}, http.StatusCreated).field("id")
	sent := w.must("Ajudante", http.MethodPost, "/channels/"+open+"/messages", map[string]any{"content": "oi", "reply_to_id": human}, http.StatusCreated)
	if sent.field("author_id") != botID || strings.Contains(sent.body, "segredo da ana") {
		t.Errorf("resposta do bot sem leitura = %s", sent.body)
	}
	for _, path := range []string{"/channels/" + open + "/messages", "/channels/" + open + "/pins", "/servers/" + w.server + "/messages/search?q=segredo"} {
		if r := w.must("Ajudante", http.MethodGet, path, nil, http.StatusForbidden); r.field("code") != "reads_messages_off" {
			t.Errorf("%s = %s", path, r.body)
		}
	}
	w.must("Ajudante", http.MethodPost, "/channels/"+open+"/messages/"+human+"/forward", map[string]any{"channel_id": open}, http.StatusForbidden)
	// Canal 18+: o bot não confirma idade.
	if r := w.call("Ajudante", http.MethodPost, "/channels/"+adult+"/messages", map[string]any{"content": "oi"}); r.status != http.StatusForbidden && r.status != http.StatusNotFound {
		t.Errorf("canal 18+ = %d %s", r.status, r.body)
	}

	// Pede para ler e o servidor aceita: agora lê.
	w.must("ana", http.MethodPatch, "/bots/"+botID, map[string]any{"reads_messages": true}, http.StatusOK)
	w.must("Ajudante", http.MethodGet, "/channels/"+open+"/messages", nil, http.StatusForbidden)
	w.installBot("dono", botID, permission.SendMessages, true)
	if r := w.must("Ajudante", http.MethodGet, "/channels/"+open+"/messages", nil, http.StatusOK); !strings.Contains(r.body, "segredo da ana") {
		t.Errorf("com o aceite = %s", r.body)
	}

	// Não tem amizade, chamada, convite nem posse; a DM pede um servidor em comum.
	var username string
	w.db.QueryRow(context.Background(), `SELECT username FROM users WHERE id = $1`, botID).Scan(&username)
	w.must("ana", http.MethodPost, "/friends/request", map[string]any{"username": username}, http.StatusBadRequest)
	w.must("dono", http.MethodPut, "/servers/"+w.server+"/owner", map[string]any{"user_id": botID}, http.StatusBadRequest)
	dm := w.must("ana", http.MethodGet, "/conversations/with/"+botID, nil, http.StatusOK).field("id")
	w.must("ana", http.MethodPost, "/conversations/"+dm+"/messages", map[string]any{"content": "oi, bot"}, http.StatusCreated)
	if r := w.must("Ajudante", http.MethodGet, "/conversations/"+dm+"/messages", nil, http.StatusOK); !strings.Contains(r.body, "oi, bot") {
		t.Errorf("DM do bot = %s", r.body)
	}
	if r := w.call("ana", http.MethodPost, "/calls", map[string]any{"type": "dm", "conversation_id": dm}); r.status < 400 {
		t.Errorf("ligar para o bot = %d %s", r.status, r.body)
	}

	// Bloqueado, expulso e com o token trocado.
	w.must("ana", http.MethodPut, "/users/"+botID+"/block", nil, http.StatusOK)
	if r := w.call("Ajudante", http.MethodPost, "/conversations/"+dm+"/messages", map[string]any{"content": "ei"}); r.status < 400 {
		t.Errorf("DM de bot bloqueado = %d", r.status)
	}
	w.must("dono", http.MethodDelete, "/servers/"+w.server+"/members/"+botID, nil, http.StatusOK)
	w.must("Ajudante", http.MethodGet, "/servers/"+w.server, nil, http.StatusForbidden)
	w.must("ana", http.MethodPost, "/bots/"+botID+"/token", nil, http.StatusOK)
	w.must("Ajudante", http.MethodGet, "/bots/@me", nil, http.StatusUnauthorized)
}

// O token de bot não chega nas rotas da pessoa, nem o da pessoa nas do bot.
func TestDBTokenTrocadoDeLugar(t *testing.T) {
	w := newAdultApp(t)
	botID := w.newBot("ana", "Ajudante", nil)
	w.tokens["ia"] = w.issue(apicredential.New{Kind: authctx.Personal, UserID: w.ids["ana"], Name: "ia", Scopes: []string{apicredential.ScopeBotsManage}})

	w.must("Ajudante", http.MethodGet, "/bots", nil, http.StatusForbidden)
	w.must("Ajudante", http.MethodPatch, "/bots/"+botID, map[string]any{"reads_messages": true}, http.StatusForbidden)
	w.must("Ajudante", http.MethodPost, "/bots/"+botID+"/token", nil, http.StatusForbidden)
	w.must("ia", http.MethodPost, "/bots/"+botID+"/token", nil, http.StatusForbidden)
	w.must("ia", http.MethodGet, "/bots/@me", nil, http.StatusForbidden)
	w.must("ana", http.MethodGet, "/bots/@me", nil, http.StatusForbidden)
	w.must("bia", http.MethodPatch, "/bots/"+botID, map[string]any{"name": "Meu"}, http.StatusNotFound)
	w.must("bia", http.MethodDelete, "/bots/"+botID, nil, http.StatusNotFound)

	created := w.must("ia", http.MethodPost, "/bots", map[string]any{"name": "Da IA"}, http.StatusCreated)
	if strings.Contains(created.body, "token") {
		t.Errorf("a IA recebeu o token do bot: %s", created.body)
	}
	if r := w.must("Ajudante", http.MethodPatch, "/bots/@me", map[string]any{"name": "Novo Nome", "visibility": "private", "reads_messages": true}, http.StatusOK); r.field("name") != "Novo Nome" || r.field("visibility") != "public" || strings.Contains(r.body, `"reads_messages":true`) {
		t.Errorf("PATCH /bots/@me = %s", r.body)
	}
	if r := w.must("Ajudante", http.MethodPatch, "/bots/@me", map[string]any{"name": "Maestro"}, http.StatusBadRequest); r.field("code") != "reserved_name" {
		t.Errorf("imitar pelo token = %s", r.body)
	}
}
