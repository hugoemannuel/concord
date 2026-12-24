package main

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"testing"
	"time"

	"gin-quickstart/backend/internal/apicredential"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/authctx"
)

// O bot sem código no app inteiro: salvar pela API, e as regras agindo pelo
// barramento, pelos comandos e pela agenda de verdade.

type m = map[string]any

func rulesOf(rules ...m) m { return m{"rules": rules} }

func (w *adultApp) role(name string) string {
	w.t.Helper()
	return w.must("dono", http.MethodPost, "/servers/"+w.server+"/roles", m{"name": name}, http.StatusCreated).field("id")
}

func (w *adultApp) saves(botID string, rules ...m) string {
	w.t.Helper()
	return w.must("ana", http.MethodPut, "/bots/"+botID+"/rules", rulesOf(rules...), http.StatusOK).body
}

func (w *adultApp) ruleError(botID, want string) {
	w.t.Helper()
	body := ""
	for deadline := time.Now().Add(5 * time.Second); time.Now().Before(deadline); time.Sleep(20 * time.Millisecond) {
		if body = w.must("ana", http.MethodGet, "/bots/"+botID+"/rules", nil, http.StatusOK).body; strings.Contains(body, want) {
			return
		}
	}
	w.t.Fatalf("a ficha não diz %q: %s", want, body)
}

func TestDBBotSemCodigoNoAppInteiro(t *testing.T) {
	w := newAdultApp(t)
	open, closed := w.channel("papo", "text", false), w.channel("avisos-do-bot", "text", false)
	vip := w.role("Vip")
	botID := w.newBot("ana", "Porteiro", nil)
	rules := "/bots/" + botID + "/rules"

	// Quem pode: só o dono, pelo app ou por token com bots.gerenciar.
	greet := m{"name": "Oi", "trigger": m{"type": "member_join"}, "actions": []m{{"type": "send_message", "channel_id": open, "content": "Chegou {usuario}!"}}}
	w.refuse("bia", http.MethodGet, rules, nil, http.StatusNotFound, "bot_not_found")
	w.refuse("bia", http.MethodPut, rules, rulesOf(greet), http.StatusNotFound, "bot_not_found")
	w.refuse("bia", http.MethodPost, rules+"/test", m{"rule": greet, "server_id": w.server}, http.StatusNotFound, "bot_not_found")
	w.refuse("Porteiro", http.MethodPut, rules, rulesOf(greet), http.StatusForbidden, "route_not_allowed")
	w.tokens["ia"] = w.issue(apicredential.New{Kind: authctx.Personal, UserID: w.ids["ana"], Name: "ia", Scopes: []string{apicredential.ScopeBotsManage}})
	w.refuse("ia", http.MethodPost, rules+"/test", m{"rule": greet, "server_id": w.server}, http.StatusForbidden, "route_not_allowed")
	bad := m{"trigger": m{"type": "member_join"}, "actions": []m{{"type": "reply", "content": "oi"}}}
	w.refuse("ia", http.MethodPut, rules, rulesOf(bad), http.StatusBadRequest, "invalid_rules")
	if r := w.must("ia", http.MethodPost, rules+"/validate", rulesOf(bad), http.StatusOK); !strings.Contains(r.body, `"valid":false`) || !strings.Contains(r.body, `"path":"rules[0].actions[0].type"`) {
		t.Errorf("validate = %s", r.body)
	}
	if r := w.call("", http.MethodGet, "/bots/rules/schema", nil); r.status != http.StatusOK || !json.Valid([]byte(r.body)) {
		t.Errorf("schema = %d", r.status)
	}
	big := m{"trigger": m{"type": "member_join"}, "actions": []m{{"type": "dm", "content": strings.Repeat("a", 600<<10)}}}
	w.refuse("ana", http.MethodPut, rules, rulesOf(big), http.StatusRequestEntityTooLarge, "too_large")

	w.saves(botID,
		m{"trigger": m{"type": "command", "name": "vip", "description": "Pega o cargo"}, "actions": []m{{"type": "toggle_role", "role_id": vip}}},
		m{"trigger": m{"type": "command", "name": "regras", "description": "As regras"}, "actions": []m{{"type": "reply", "content": "Seja legal, {usuario.nome}"}}},
		m{"trigger": m{"type": "message", "match": "contains", "text": "oi"}, "actions": []m{{"type": "reply", "content": "eco: {mensagem}"}}},
		greet,
	)
	w.installBot("dono", botID, permission.ViewChannel|permission.SendMessages|permission.ManageRoles, false)
	if r := w.must("bia", http.MethodGet, "/channels/"+open+"/commands", nil, http.StatusOK); !strings.Contains(r.body, `"regras"`) || !strings.Contains(r.body, `"vip"`) {
		t.Errorf("comandos = %s", r.body)
	}
	seen := w.follow("bia", "channel:"+open)
	use := func(who, command string) {
		w.must(who, http.MethodPost, "/channels/"+open+"/interactions", m{"type": "command", "bot_id": botID, "command": command}, http.StatusAccepted)
	}
	use("bia", "regras")
	w.eventually(seen, "Seja legal, bia")

	// O cargo do bot nasce abaixo do Vip? Suba-o e tente de novo.
	use("bia", "vip")
	var above bool
	if err := w.db.QueryRow(context.Background(), `SELECT b.position > v.position FROM roles b, roles v WHERE b.bot_id = $1 AND b.server_id = $2 AND v.id = $3`, botID, w.server, vip).Scan(&above); err != nil {
		t.Fatal(err)
	}
	if !above {
		w.eventually(seen, "O bot não conseguiu fazer isso")
		w.ruleError(botID, "Suba o cargo do bot")
		if _, err := w.db.Exec(context.Background(), `UPDATE roles SET position = position + 100 WHERE bot_id = $1`, botID); err != nil {
			t.Fatal(err)
		}
		w.app.permissionService.InvalidateServer(w.server)
		use("bia", "vip")
	}
	w.eventually(seen, "Agora você tem o cargo **Vip**.")
	if snap, _ := w.app.permissionService.Snapshot(context.Background(), w.server); len(snap.RolesOf(w.ids["bia"])) != 1 {
		t.Error("o cargo não foi dado")
	}

	// Sem ler as mensagens, só o que fala com o bot; com o aceite, tudo, e o @all de
	// uma pessoa não vira @all do bot.
	w.must("dono", http.MethodPost, "/channels/"+open+"/messages", m{"content": "oi gente"}, http.StatusCreated)
	w.must("ana", http.MethodPatch, "/bots/"+botID, m{"reads_messages": true}, http.StatusOK)
	w.installBot("dono", botID, permission.ViewChannel|permission.SendMessages|permission.ManageRoles|permission.MentionEveryone, true)
	w.must("dono", http.MethodPost, "/channels/"+open+"/messages", m{"content": "oi @all"}, http.StatusCreated)
	w.eventually(seen, "eco: oi @\u200ball")
	if all := seen(); strings.Contains(all, "eco: oi gente") {
		t.Error("o bot leu sem o aceite")
	}
	var pinged int
	if err := w.db.QueryRow(context.Background(), `SELECT count(*) FROM messages WHERE author_id = $1 AND mention_everyone IS NOT NULL`, botID).Scan(&pinged); err != nil || pinged != 0 {
		t.Errorf("menções em massa do bot: %d, %v", pinged, err)
	}

	// Canal apagado: a regra fica marcada, sem parar as outras.
	greet["actions"].([]m)[0]["channel_id"] = closed
	w.saves(botID, greet)
	w.must("dono", http.MethodDelete, "/servers/"+w.server+"/channels/"+closed, nil, http.StatusOK)
	r := w.must("ana", http.MethodPost, rules+"/test", m{"rule": greet, "server_id": w.server}, http.StatusOK)
	if !strings.Contains(r.body, `"status":"failed"`) || !strings.Contains(r.body, "O canal não existe mais") {
		t.Errorf("teste = %s", r.body)
	}
	w.refuse("ana", http.MethodPost, rules+"/test", m{"rule": greet, "server_id": botID}, http.StatusForbidden, "not_in_server")

	// A agenda, vencida agora.
	w.saves(botID, m{"trigger": m{"type": "schedule", "every_minutes": 5}, "actions": []m{{"type": "send_message", "channel_id": open, "content": "tique {contador:tique}"}}})
	if _, err := w.db.Exec(context.Background(), `UPDATE bot_rules SET next_run_at = now() WHERE bot_id = $1`, botID); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	go w.app.botRules.Schedule(ctx, 50*time.Millisecond)
	w.eventually(seen, "tique 1")
	time.Sleep(200 * time.Millisecond)
	if strings.Contains(seen(), "tique 2") {
		t.Error("a agenda rodou duas vezes")
	}
	if r := w.must("bia", http.MethodGet, "/channels/"+open+"/commands", nil, http.StatusOK); r.body != `{"bots":[]}` {
		t.Errorf("os comandos tirados continuam: %s", r.body)
	}
}

func TestDBBotSemCodigoParaComOBot(t *testing.T) {
	w := newAdultApp(t)
	botID := w.newBot("ana", "Porteiro", nil)
	mention := m{"id": "0b9a1c5e-6f0e-4a57-9d0b-6a1f0d5e7c11", "trigger": m{"type": "mention"}, "actions": []m{{"type": "reply", "content": "oi"}}}
	// O id criado por quem salva fica: repetir o pedido não duplica a regra.
	w.saves(botID, mention)
	if body := w.saves(botID, mention); strings.Count(body, `"trigger"`) != 1 || !strings.Contains(body, "0b9a1c5e") {
		t.Errorf("salvar de novo = %s", body)
	}
	if w.app.botRules.Wants(botID) {
		t.Error("roda sem estar em servidor nenhum")
	}
	w.installBot("dono", botID, permission.SendMessages, false)
	if !w.app.botRules.Wants(botID) {
		t.Fatal("as regras não começaram ao instalar")
	}
	// Só o bot suspenso (pelo time): para, e o teste também não o faz agir.
	try := m{"rule": mention, "server_id": w.server}
	if _, err := w.db.Exec(context.Background(), `INSERT INTO server_members (server_id, user_id, role) VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING`, w.server, w.ids["ana"]); err != nil {
		t.Fatal(err)
	}
	w.must("ana", http.MethodPost, "/bots/"+botID+"/rules/test", try, http.StatusOK)
	suspend := func(id, at string) {
		if _, err := w.db.Exec(context.Background(), `UPDATE users SET suspended_at = `+at+` WHERE id = $1`, id); err != nil {
			t.Fatal(err)
		}
	}
	suspend(botID, "now()")
	w.app.apiCredentials.Forget(botID)
	if w.app.botRules.Wants(botID) {
		t.Error("o bot suspenso ainda roda")
	}
	w.refuse("ana", http.MethodPost, "/bots/"+botID+"/rules/test", try, http.StatusForbidden, "bot_suspended")
	suspend(botID, "NULL")
	w.app.botRules.Installed(botID)
	if _, err := w.db.Exec(context.Background(), `UPDATE users SET suspended_at = now() WHERE id = $1`, w.ids["ana"]); err != nil {
		t.Fatal(err)
	}
	w.app.bots.OwnerRevoked(context.Background(), w.ids["ana"])
	if w.app.botRules.Wants(botID) {
		t.Error("o dono suspenso ainda tem bot rodando")
	}
	if _, err := w.db.Exec(context.Background(), `UPDATE users SET suspended_at = NULL WHERE id = $1`, w.ids["ana"]); err != nil {
		t.Fatal(err)
	}
	w.saves(botID, m{"trigger": m{"type": "mention"}, "actions": []m{{"type": "reply", "content": "oi"}}})
	w.must("ana", http.MethodDelete, "/bots/"+botID, nil, http.StatusNoContent)
	if w.app.botRules.Wants(botID) {
		t.Error("o bot apagado ainda roda")
	}
	w.refuse("ana", http.MethodPut, fmt.Sprintf("/bots/%s/rules", botID), rulesOf(), http.StatusNotFound, "bot_not_found")
}
