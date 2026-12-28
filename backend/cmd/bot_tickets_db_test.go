package main

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"testing"

	"gin-quickstart/backend/internal/permission"
)

// O bot de ticket pronto no app inteiro: nasce no boot, entra no servidor oficial e na
// vitrine, e o ticket abre, é privado e fecha.

// press aperta o botão deste rótulo na última mensagem que a pessoa recebeu com ele.
func (w *adultApp) press(who string, seen func() string, channelID, label string) {
	w.t.Helper()
	w.eventually(seen, `"label":"`+label+`"`)
	var messageID, customID string
	for decoder := json.NewDecoder(strings.NewReader(seen())); ; {
		var frame any
		if decoder.Decode(&frame) != nil {
			break
		}
		if m, c := buttonIn(frame, "", label); c != "" {
			messageID, customID = m, c
		}
	}
	w.must(who, http.MethodPost, "/channels/"+channelID+"/interactions", m{"type": "component", "message_id": messageID, "custom_id": customID}, http.StatusAccepted)
}

// buttonIn procura o botão e a mensagem em que ele está.
func buttonIn(v any, id, label string) (messageID, customID string) {
	switch v := v.(type) {
	case []any:
		for _, item := range v {
			if m, c := buttonIn(item, id, label); c != "" {
				return m, c
			}
		}
	case map[string]any:
		if own, _ := v["id"].(string); own != "" {
			id = own
		}
		if v["label"] == label {
			customID, _ = v["custom_id"].(string)
			return id, customID
		}
		for _, item := range v {
			if m, c := buttonIn(item, id, label); c != "" {
				return m, c
			}
		}
	}
	return "", ""
}

func (w *adultApp) channelNamed(prefix string) (id string) {
	_ = w.db.QueryRow(context.Background(), `SELECT id::text FROM channels WHERE server_id = $1 AND name LIKE $2 || '%'`, w.server, prefix).Scan(&id)
	return id
}

func TestDBBotDeTicketPronto(t *testing.T) {
	w := newOfficialApp(t)
	ctx := context.Background()
	w.exec(`DELETE FROM ready_bots`)
	w.app.ensureReadyBots()
	var botID string
	if err := w.db.QueryRow(ctx, `SELECT bot_id::text FROM ready_bots WHERE key = 'ticket' AND finished_at IS NOT NULL`).Scan(&botID); err != nil {
		t.Fatalf("o bot não ficou pronto: %v", err)
	}
	t.Cleanup(func() { _, _ = w.db.Exec(ctx, `DELETE FROM users WHERE id = $1`, botID) })
	if n := w.count(`SELECT count(*) FROM bot_installs WHERE bot_id = $1 AND server_id = $2`, botID, w.id); n != 1 {
		t.Error("não entrou no servidor oficial")
	}
	if r := w.must("bia", http.MethodGet, "/bots/directory?q=ticket", nil, http.StatusOK); !strings.Contains(r.body, botID) || !strings.Contains(r.body, `"avatar_url":"/api/bot-media/ticket"`) {
		t.Errorf("vitrine = %s", r.body)
	}
	// Outro boot não mexe em nada, nem quando o dono apagou o bot.
	w.app.ensureReadyBots()
	if n := w.count(`SELECT count(*) FROM bots WHERE owner_id = $1`, w.ids["dono"]); n != 1 {
		t.Errorf("%d bots", n)
	}

	// Num servidor comum, só adicionar: ana pede ajuda, bia modera e caio não tem nada com isso.
	mod := w.must("dono", http.MethodPost, "/servers/"+w.server+"/roles", m{"name": "Moderação", "permissions": permission.ManageMessages}, http.StatusCreated).field("id")
	w.must("dono", http.MethodPut, "/servers/"+w.server+"/members/"+w.ids["bia"]+"/roles/"+mod, nil, http.StatusOK)
	var ready struct {
		Permissions int64 `json:"default_permissions"`
	}
	_ = json.Unmarshal([]byte(w.must("dono", http.MethodGet, "/bots/"+botID, nil, http.StatusOK).body), &ready)
	w.installBot("dono", botID, ready.Permissions, false)
	open := w.channel("atendimento", "text", false)
	ana, bia, caio := w.follow("ana", "channel:"+open), w.follow("bia", "server:"+w.server), w.follow("caio", "channel:"+open, "server:"+w.server)
	w.must("ana", http.MethodPost, "/channels/"+open+"/interactions", m{"type": "command", "bot_id": botID, "command": "painel"}, http.StatusAccepted)
	w.eventually(ana, "Só quem gerencia o servidor pode usar isto.")
	w.must("dono", http.MethodPost, "/channels/"+open+"/interactions", m{"type": "command", "bot_id": botID, "command": "painel"}, http.StatusAccepted)
	w.press("ana", ana, open, "Abrir ticket")
	w.eventually(ana, "Pronto! Seu ticket está aberto em **#ticket-ana")
	ticket := w.channelNamed("ticket-ana")
	for who, status := range map[string]int{"ana": http.StatusOK, "bia": http.StatusOK, "dono": http.StatusOK, "caio": http.StatusNotFound} {
		if r := w.call(who, http.MethodGet, "/channels/"+ticket+"/messages", nil); r.status != status {
			t.Errorf("%s lendo o ticket: %d %s", who, r.status, r.body)
		}
	}
	// A equipe é avisada pela menção do cargo.
	if n := w.count(`SELECT count(*) FROM messages WHERE channel_id = $1 AND content LIKE '@moderação%' AND mention_roles::text LIKE '%' || $2 || '%'`, ticket, mod); n != 1 {
		t.Error("a mensagem não chamou a equipe")
	}
	if strings.Contains(caio(), ticket) {
		t.Error("quem não é da equipe soube do ticket")
	}
	w.must("ana", http.MethodPost, "/channels/"+ticket+"/messages", m{"content": "preciso de ajuda"}, http.StatusCreated)
	w.press("ana", ana, open, "Abrir ticket")
	w.eventually(ana, "Você já tem um ticket aberto: #ticket-ana")

	inside := w.follow("bia", "channel:"+ticket)
	r := w.must("bia", http.MethodGet, "/channels/"+ticket+"/messages", nil, http.StatusOK)
	w.press("bia", func() string { return r.body }, ticket, "Fechar ticket")
	w.press("bia", inside, ticket, "Fechar e apagar")
	w.eventually(bia, `channel:delete`)
	if left := w.channelNamed("ticket-ana"); left != "" {
		t.Error("o canal do ticket continua")
	}
	if n := w.count(`SELECT count(*) FROM bot_tickets WHERE bot_id = $1`, botID); n != 0 {
		t.Errorf("%d tickets anotados", n)
	}
	if n := w.count(`SELECT count(*) FROM server_audit_log WHERE server_id = $1 AND actor_id = $2 AND action IN ('channel.create', 'channel.delete')`, w.server, botID); n != 2 {
		t.Errorf("%d linhas no registro", n)
	}
	w.press("ana", ana, open, "Abrir ticket")
	w.eventually(ana, "ticket-ana")

	w.must("dono", http.MethodDelete, "/bots/"+botID, nil, http.StatusNoContent)
	w.app.ensureReadyBots()
	if n := w.count(`SELECT count(*) FROM bots WHERE owner_id = $1`, w.ids["dono"]); n != 0 {
		t.Error("o bot apagado voltou")
	}
}
