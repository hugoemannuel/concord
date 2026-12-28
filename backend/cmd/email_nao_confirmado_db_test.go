package main

import (
	"net/http"
	"testing"

	"github.com/google/uuid"
)

// Conta sem o e-mail confirmado usa tudo (decisão do dono, 2026-12-27). A
// única diferença é não contar para o badge dos outros (internal/badge).
func TestDBContaSemEmailConfirmadoUsaTudo(t *testing.T) {
	w := newOfficialApp(t)
	w.register("novata")
	w.exec(`UPDATE users SET email_verified_at = NULL WHERE id = $1`, w.ids["novata"])

	mine := w.must("novata", http.MethodPost, "/servers", map[string]any{"name": "Da novata"}, http.StatusCreated).field("id")
	card := w.must("novata", http.MethodPost, "/proposals", map[string]any{"title": "Mais cores", "description": "Quero mais cores no perfil"}, http.StatusCreated).field("id")
	w.must("novata", http.MethodPost, "/bots", map[string]any{"name": "Robozinho"}, http.StatusCreated)

	id := uuid.NewString()
	for _, r := range []struct {
		what, method, path string
		body               any
	}{
		{"convidar alguém", http.MethodPost, "/servers/" + mine + "/invite", map[string]any{"user_id": w.ids["ana"]}},
		{"editar proposta", http.MethodPatch, "/proposals/" + card, map[string]any{"title": "Mais cores ainda"}},
		{"votar", http.MethodPut, "/proposals/" + card + "/vote", map[string]any{"approve": true}},
		{"comentar", http.MethodPost, "/proposals/" + card + "/comments", map[string]any{"body": "eu quero"}},
		{"reagir", http.MethodPost, "/proposals/" + card + "/comments/" + id + "/reactions", map[string]any{"emoji": "👍"}},
		{"imagem de proposta", http.MethodPost, "/proposal-media", nil},
		{"anexo de comentário", http.MethodPost, "/proposal-comment-media", nil},
		{"criar plugin", http.MethodPost, "/plugins", map[string]any{"name": "Meu plugin", "source": "hosted", "html": "<p>oi</p>"}},
		{"publicar plugin", http.MethodPost, "/plugins/" + id + "/versions", map[string]any{"html": "<p>oi</p>"}},
		{"denunciar plugin", http.MethodPost, "/plugins/" + id + "/reports", map[string]any{"reason": "outro"}},
		{"denunciar", http.MethodPost, "/reports", map[string]any{}},
		{"publicar partida", http.MethodPost, "/salinhas", map[string]any{}},
		{"pegar vaga", http.MethodPost, "/salinhas/" + id + "/seats", nil},
		{"aceitar desafio", http.MethodPost, "/salinhas/" + id + "/challenge", nil},
		{"presentes de Natal", http.MethodGet, "/natal/presentes", nil},
	} {
		// Pedido incompleto pode ser recusado por outro motivo; pelo e-mail, não.
		if got := w.call("novata", r.method, r.path, r.body); got.status == http.StatusForbidden || got.status == http.StatusUnauthorized {
			t.Errorf("%s: %d %s", r.what, got.status, got.body)
		}
	}
}
