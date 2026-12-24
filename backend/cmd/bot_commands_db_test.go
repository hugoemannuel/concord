package main

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/interaction"
	"gin-quickstart/backend/internal/permission"

	"github.com/coder/websocket"
)

// Comandos e interações no app inteiro: HTTP, WebSocket do app e gateway do bot.

// gateway conecta o bot e devolve como esperar a próxima interação.
func (w *adultApp) gateway(bot string) (next func() interaction.Event) {
	w.t.Helper()
	ticket := w.must(bot, http.MethodGet, "/bots/@me/gateway", nil, http.StatusOK)
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	conn, _, err := websocket.Dial(ctx, ticket.field("url")+"?ticket="+ticket.field("ticket"), nil)
	if err != nil {
		w.t.Fatal(err)
	}
	conn.SetReadLimit(1 << 20)
	w.t.Cleanup(func() { _ = conn.CloseNow(); cancel() })
	read := func(typ string) json.RawMessage {
		w.t.Helper()
		for {
			_, raw, err := conn.Read(ctx)
			if err != nil {
				w.t.Fatalf("esperando %s: %v", typ, err)
			}
			var frame struct {
				Type string
				Data json.RawMessage
			}
			if json.Unmarshal(raw, &frame) == nil && frame.Type == typ {
				return frame.Data
			}
		}
	}
	read("ready")
	return func() (ev interaction.Event) {
		w.t.Helper()
		if err := json.Unmarshal(read("interaction.create"), &ev); err != nil {
			w.t.Fatal(err)
		}
		return ev
	}
}

// follow é o app da pessoa: tudo o que chegou a ela até agora.
func (w *adultApp) follow(who string, rooms ...string) (seen func() string) {
	w.t.Helper()
	drain := w.listen(who, append(rooms, "user:"+w.ids[who])...)
	all := ""
	return func() string { all += drain(); return all }
}

// eventually espera o app receber um texto.
func (w *adultApp) eventually(seen func() string, want string) {
	w.t.Helper()
	for deadline := time.Now().Add(5 * time.Second); time.Now().Before(deadline); time.Sleep(20 * time.Millisecond) {
		if strings.Contains(seen(), want) {
			return
		}
	}
	w.t.Fatalf("o app não recebeu %q: %s", want, seen())
}

func (w *adultApp) refuse(who, method, path string, body any, status int, code string) {
	w.t.Helper()
	if r := w.call(who, method, path, body); r.status != status || r.field("code") != code {
		w.t.Errorf("%s %s %v = %d %s; quero %d %s", who, path, body, r.status, r.body, status, code)
	}
}

func TestDBComandosNoAppInteiro(t *testing.T) {
	w := newAdultApp(t)
	open, adult := w.channel("papo", "text", false), w.channel("adulto", "text", true)
	botID := w.newBot("ana", "Ajudante", nil)
	commands := []any{map[string]any{"name": "ola", "description": "Diz oi", "options": []any{map[string]any{"name": "quem", "description": "Quem", "type": "user"}}}}

	w.refuse("Ajudante", http.MethodPut, "/bots/@me/commands", []any{map[string]any{"name": "Olá"}}, http.StatusBadRequest, "invalid_message")
	w.must("Ajudante", http.MethodPut, "/bots/@me/commands", commands, http.StatusOK)
	w.refuse("ana", http.MethodPut, "/bots/@me/commands", commands, http.StatusForbidden, "bot_only")
	w.refuse("bia", http.MethodPut, "/bots/"+botID+"/commands", commands, http.StatusNotFound, "bot_not_found")
	if r := w.must("ana", http.MethodGet, "/bots/"+botID+"/commands", nil, http.StatusOK); !strings.Contains(r.body, `"name":"ola"`) {
		t.Errorf("o dono vê %s", r.body)
	}

	use := map[string]any{"type": "command", "bot_id": botID, "command": "ola", "options": map[string]any{"quem": w.ids["bia"]}}
	path := "/channels/" + open + "/interactions"
	// Fora do servidor, o comando não aparece nem funciona.
	if r := w.must("ana", http.MethodGet, "/channels/"+open+"/commands", nil, http.StatusOK); r.body != `{"bots":[]}` {
		t.Errorf("antes de instalar: %s", r.body)
	}
	w.refuse("ana", http.MethodPost, path, use, http.StatusNotFound, "command_not_found")
	w.installBot("dono", botID, permission.ViewChannel|permission.SendMessages, false)
	if r := w.must("ana", http.MethodGet, "/channels/"+open+"/commands", nil, http.StatusOK); !strings.Contains(r.body, `"display_name":"Ajudante"`) || !strings.Contains(r.body, `"quem"`) {
		t.Errorf("no canal: %s", r.body)
	}
	w.refuse("Ajudante", http.MethodPost, path, use, http.StatusForbidden, "route_not_allowed")
	w.refuse("ana", http.MethodGet, "/channels/"+adult+"/commands", nil, http.StatusForbidden, "age_restricted")

	seen := w.follow("ana", "channel:"+open)
	others := w.follow("caio", "channel:"+open)
	// Bot desconectado: falha na hora.
	w.must("ana", http.MethodPost, path, use, http.StatusAccepted)
	w.eventually(seen, `"reason":"unavailable"`)

	next := w.gateway("Ajudante")
	id := w.must("ana", http.MethodPost, path, use, http.StatusAccepted).field("interaction_id")
	ev := next()
	if ev.ID != id || ev.Command.Options["quem"] != w.ids["bia"] || ev.Member == nil || ev.User.ID != w.ids["ana"] || ev.ServerID != w.server {
		t.Fatalf("evento = %+v", ev)
	}
	callback := func(ev interaction.Event) string { return "/interactions/" + ev.ID + "/" + ev.Token + "/callback" }
	button := []any{map[string]any{"type": 1, "components": []any{map[string]any{"type": 2, "label": "Mais", "custom_id": "mais"}}}}
	w.refuse("", http.MethodPost, "/interactions/"+ev.ID+"/chute/callback", map[string]any{"type": "defer"}, http.StatusNotFound, "interaction_not_found")
	w.must("", http.MethodPost, callback(ev), map[string]any{"type": "reply", "data": map[string]any{"content": "0", "components": button}}, http.StatusOK)
	w.eventually(others, `"command":"ola"`)
	w.eventually(seen, `"interaction_id":"`+id+`"`)

	// O botão da mensagem, trocando a própria mensagem.
	var list []struct{ ID, Content string }
	_ = json.Unmarshal([]byte(w.must("ana", http.MethodGet, "/channels/"+open+"/messages", nil, http.StatusOK).body), &list)
	press := map[string]any{"type": "component", "message_id": list[0].ID, "custom_id": "mais"}
	w.refuse("bia", http.MethodPost, "/channels/"+w.channel("outro", "text", false)+"/interactions", press, http.StatusNotFound, "component_not_found")
	w.must("bia", http.MethodPost, path, press, http.StatusAccepted)
	w.must("", http.MethodPost, callback(next()), map[string]any{"type": "update", "data": map[string]any{"content": "1"}}, http.StatusOK)
	w.eventually(seen, `"content":"1"`)

	// Efêmera: só quem usou recebe, e não fica no banco.
	w.must("ana", http.MethodPost, path, use, http.StatusAccepted)
	hidden := next()
	w.must("", http.MethodPost, callback(hidden), map[string]any{"type": "reply", "data": map[string]any{"content": "só-você", "ephemeral": true}}, http.StatusOK)
	w.eventually(seen, "só-você")
	w.must("", http.MethodPost, "/interactions/"+hidden.ID+"/"+hidden.Token+"/messages", map[string]any{"content": "pública"}, http.StatusOK)
	w.eventually(others, "pública")
	if strings.Contains(others(), "só-você") {
		t.Error("a efêmera chegou a outra pessoa")
	}
	if r := w.must("ana", http.MethodGet, "/channels/"+open+"/messages", nil, http.StatusOK); strings.Contains(r.body, "só-você") {
		t.Error("a efêmera foi gravada")
	}
	// ... e o bot apaga o que é dele, mesmo sem Gerenciar mensagens.
	w.must("", http.MethodDelete, "/interactions/"+ev.ID+"/"+ev.Token+"/messages/@original", nil, http.StatusNoContent)
	w.eventually(seen, "message:delete")

	// Sem Enviar mensagens, a pública é recusada e a efêmera sai.
	w.installBot("dono", botID, 0, false)
	w.must("dono", http.MethodPut, fmt.Sprintf("/servers/%s/channels/%s/overwrites/role/%s", w.server, open, w.everyone()), map[string]any{"allow": 0, "deny": permission.SendMessages}, http.StatusOK)
	w.refuse("ana", http.MethodPost, path, use, http.StatusForbidden, "missing_permission")
	w.must("dono", http.MethodPost, path, use, http.StatusAccepted)
	mute := next()
	w.refuse("", http.MethodPost, callback(mute), map[string]any{"type": "reply", "data": map[string]any{"content": "oi"}}, http.StatusForbidden, "missing_permission")
	w.must("", http.MethodPost, callback(mute), map[string]any{"type": "reply", "data": map[string]any{"content": "oi", "ephemeral": true}}, http.StatusOK)

	// Trocar o token derruba a interação em aberto.
	w.must("ana", http.MethodPost, "/bots/"+botID+"/token", nil, http.StatusOK)
	for deadline := time.Now().Add(2 * time.Second); ; time.Sleep(20 * time.Millisecond) {
		r := w.call("", http.MethodPost, "/interactions/"+mute.ID+"/"+mute.Token+"/messages", map[string]any{"content": "x", "ephemeral": true})
		if r.status == http.StatusNotFound {
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("depois de trocar o token: %d %s", r.status, r.body)
		}
	}
}

func (w *adultApp) everyone() string {
	w.t.Helper()
	var id string
	if err := w.db.QueryRow(context.Background(), `SELECT id::text FROM roles WHERE server_id = $1 AND is_default`, w.server).Scan(&id); err != nil {
		w.t.Fatal(err)
	}
	return id
}

func TestDBComandoNaDM(t *testing.T) {
	w := newAdultApp(t)
	botID := w.newBot("ana", "Ajudante", nil)
	w.must("Ajudante", http.MethodPut, "/bots/@me/commands", map[string]any{"commands": []any{map[string]any{"name": "ola", "description": "Diz oi"}}}, http.StatusOK)
	w.installBot("dono", botID, permission.ViewChannel, false)
	dm := w.must("bia", http.MethodGet, "/conversations/with/"+botID, nil, http.StatusOK).field("id")
	if r := w.must("bia", http.MethodGet, "/conversations/"+dm+"/commands", nil, http.StatusOK); !strings.Contains(r.body, `"ola"`) {
		t.Errorf("comandos da DM = %s", r.body)
	}
	use := map[string]any{"type": "command", "bot_id": botID, "command": "ola"}
	w.refuse("caio", http.MethodPost, "/conversations/"+dm+"/interactions", use, http.StatusForbidden, "missing_permission")
	next := w.gateway("Ajudante")
	seen := w.follow("bia")
	w.must("bia", http.MethodPost, "/conversations/"+dm+"/interactions", use, http.StatusAccepted)
	ev := next()
	w.must("", http.MethodPost, "/interactions/"+ev.ID+"/"+ev.Token+"/callback", map[string]any{"type": "defer"}, http.StatusOK)
	w.eventually(seen, "interaction:deferred")
	w.must("", http.MethodPatch, "/interactions/"+ev.ID+"/"+ev.Token+"/messages/@original", map[string]any{"content": "oi na DM"}, http.StatusOK)
	w.eventually(seen, "oi na DM")
	w.must("", http.MethodDelete, "/interactions/"+ev.ID+"/"+ev.Token+"/messages/@original", nil, http.StatusNoContent)

	// Reiniciar o servidor avisa quem ainda esperava, antes de o WebSocket fechar.
	w.must("bia", http.MethodPost, "/conversations/"+dm+"/interactions", use, http.StatusAccepted)
	next()
	ctx, cancel := context.WithTimeout(context.Background(), time.Second)
	defer cancel()
	w.app.stopInteractions()
	w.eventually(seen, `"reason":"restarted"`)
	w.app.closeSockets(ctx)
}

// O endereço HTTP: recusado ao salvar se não responde, desligado depois de falhar
// demais e religado ao salvar de novo.
func TestDBEnderecoDasInteracoes(t *testing.T) {
	w := newAdultApp(t)
	botID := w.newBot("ana", "Ajudante", nil)
	for url, code := range map[string]string{"http://ex.com/": "invalid_url", "https://127.0.0.1/x": "interactions_url_failed", "https://169.254.169.254/": "interactions_url_failed"} {
		w.refuse("ana", http.MethodPatch, "/bots/"+botID, map[string]any{"interactions_url": url}, http.StatusBadRequest, code)
	}
	ctx := context.Background()
	const hook = "https://bot.ex.com/x"
	if _, err := w.db.Exec(ctx, `UPDATE bots SET interactions_url = $2 WHERE user_id = $1`, botID, hook); err != nil {
		t.Fatal(err)
	}
	bots := w.app.interactions.Bots
	target, err := bots.InteractionTarget(ctx, botID)
	if err != nil || target.URL != hook || len(target.Key) != 64 {
		t.Fatalf("InteractionTarget = %q, %v", target.URL, err)
	}
	if err := bots.DisableInteractions(ctx, botID, "https://velho.ex.com", "x"); err != nil {
		t.Fatal(err)
	}
	if target, _ := bots.InteractionTarget(ctx, botID); target.URL != hook {
		t.Error("a falha do endereço antigo desligou o novo")
	}
	if err := bots.DisableInteractions(ctx, botID, hook, "respondeu com o código 500"); err != nil {
		t.Fatal(err)
	}
	if target, _ := bots.InteractionTarget(ctx, botID); target.URL != "" {
		t.Error("o endereço desligado ainda recebe")
	}
	r := w.must("ana", http.MethodGet, "/bots/"+botID, nil, http.StatusOK)
	if r.field("interactions_disabled_at") == "" || r.field("interactions_error") != "respondeu com o código 500" || strings.Contains(r.body, "private") {
		t.Errorf("ficha = %s", r.body)
	}
	if r := w.must("bia", http.MethodGet, "/bots/"+botID, nil, http.StatusOK); strings.Contains(r.body, "interactions") {
		t.Errorf("ficha pública = %s", r.body)
	}
	w.must("ana", http.MethodPatch, "/bots/"+botID, map[string]any{"description": "x"}, http.StatusOK)
	if r := w.must("ana", http.MethodPatch, "/bots/"+botID, map[string]any{"interactions_url": ""}, http.StatusOK); r.field("interactions_disabled_at") != "" {
		t.Errorf("tirar o endereço limpa o aviso: %s", r.body)
	}
	if _, err := bots.InteractionTarget(ctx, w.ids["bia"]); err == nil {
		t.Error("pessoa não é bot")
	}
}

// Botão pede só ver o canal (o de cargo num canal em que ninguém escreve); comando
// pede escrever. De castigo, que é das calls, a pessoa reage e aperta botão.
func TestDBBotaoParaQuemSoLe(t *testing.T) {
	w := newAdultApp(t)
	open, secret := w.channel("regras", "text", false), w.channel("segredo", "text", false)
	botID := w.newBot("dono", "Ajudante", nil)
	w.must("Ajudante", http.MethodPut, "/bots/@me/commands", []any{map[string]any{"name": "ola", "description": "Diz oi"}}, http.StatusOK)
	w.installBot("dono", botID, permission.ViewChannel|permission.SendMessages, false)
	button := []any{map[string]any{"type": 1, "components": []any{map[string]any{"type": 2, "label": "Aceito", "custom_id": "aceito"}}}}
	post := func(channelID string) string {
		return w.must("Ajudante", http.MethodPost, "/channels/"+channelID+"/messages", map[string]any{"content": "Regras", "components": button}, http.StatusCreated).field("id")
	}
	inOpen, inSecret := post(open), post(secret)
	deny := func(channelID string, perms int64) {
		w.must("dono", http.MethodPut, "/servers/"+w.server+"/channels/"+channelID+"/overwrites/role/"+w.everyone(), map[string]any{"allow": 0, "deny": perms}, http.StatusOK)
	}
	deny(open, permission.SendMessages)
	deny(secret, permission.ViewChannel)
	w.must("dono", http.MethodPost, "/servers/"+w.server+"/castigos", map[string]any{"user_id": w.ids["ana"], "effects": map[string]any{"speak": true}, "duration": 300}, http.StatusOK)

	press := func(messageID string) map[string]any {
		return map[string]any{"type": "component", "message_id": messageID, "custom_id": "aceito"}
	}
	use := map[string]any{"type": "command", "bot_id": botID, "command": "ola"}
	next := w.gateway("Ajudante")
	w.must("ana", http.MethodPost, "/channels/"+open+"/messages/"+inOpen+"/reactions", map[string]any{"emoji": "👍"}, http.StatusOK)
	w.must("ana", http.MethodPost, "/channels/"+open+"/interactions", press(inOpen), http.StatusAccepted)
	if ev := next(); ev.User.ID != w.ids["ana"] || ev.Component.CustomID != "aceito" {
		t.Errorf("evento = %+v", ev)
	}
	w.refuse("ana", http.MethodPost, "/channels/"+open+"/interactions", use, http.StatusForbidden, "missing_permission")
	for _, body := range []any{press(inSecret), use} {
		w.refuse("ana", http.MethodPost, "/channels/"+secret+"/interactions", body, http.StatusNotFound, "channel_not_found")
	}
}
