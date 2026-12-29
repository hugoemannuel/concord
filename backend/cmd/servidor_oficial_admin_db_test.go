package main

import (
	"context"
	"net/http"
	"testing"
)

// O dono do servidor oficial é o admin: qualquer pessoa escreve para ele no privado, mesmo
// fora do oficial e mesmo que ele não aceite mensagem de membros de servidores; ele
// responde a quem escreveu. Ligar continua só para amigos.
func TestDBQualquerPessoaMandaMensagemParaOAdmin(t *testing.T) {
	w := newOfficialApp(t)
	w.register("novata")
	w.register("calada")
	w.must("novata", http.MethodPost, "/official-server/intro", map[string]any{"stay": false}, http.StatusOK)
	w.exec(`UPDATE users SET allow_server_dms = FALSE WHERE id = ANY($1::uuid[])`, []string{w.ids["dono"], w.ids["novata"]})
	admin, me := w.ids["dono"], w.ids["novata"]

	profile := w.must("novata", http.MethodGet, "/users/"+admin+"/profile", nil, http.StatusOK)
	if profile.field("relationship") != "official_owner" || profile.field("username") == "" {
		t.Errorf("cartão do admin: %s", profile.body)
	}
	if r := w.call("dono", http.MethodGet, "/conversations/with/"+me, nil); r.status != http.StatusForbidden {
		t.Errorf("o admin puxando conversa: %d %s", r.status, r.body)
	}

	dm := w.must("novata", http.MethodGet, "/conversations/with/"+admin, nil, http.StatusOK).field("id")
	send := func(who string) reply {
		return w.call(who, http.MethodPost, "/conversations/"+dm+"/messages", map[string]any{"content": "oi"})
	}
	if r := send("dono"); r.status != http.StatusForbidden {
		t.Errorf("o admin escrevendo antes de ela escrever: %d %s", r.status, r.body)
	}
	if r := send("novata"); r.status != http.StatusCreated {
		t.Fatalf("a mensagem para o admin: %d %s", r.status, r.body)
	}
	if r := send("dono"); r.status != http.StatusCreated {
		t.Errorf("a resposta do admin: %d %s", r.status, r.body)
	}

	w.app.hub.BotConnected(admin) // só para ele contar como online
	t.Cleanup(func() { w.app.hub.BotDisconnected(admin) })
	if _, err := w.app.callService.StartDM(context.Background(), me, dm); err == nil {
		t.Error("ligou para o admin sem amizade")
	}

	// Entre duas pessoas do oficial, nada muda.
	if r := w.call("novata", http.MethodGet, "/conversations/with/"+w.ids["calada"], nil); r.status != http.StatusForbidden {
		t.Errorf("mensagem para outra pessoa: %d %s", r.status, r.body)
	}
	w.must("dono", http.MethodPut, "/users/"+me+"/block", nil, http.StatusOK)
	if r := send("novata"); r.status != http.StatusForbidden {
		t.Errorf("bloqueada pelo admin: %d %s", r.status, r.body)
	}
}
