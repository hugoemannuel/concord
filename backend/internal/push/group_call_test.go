package push

import "testing"

func TestOnGroupRing(t *testing.T) {
	ring := GroupRing{CallID: "call-1", ConversationID: "cv-1", GroupName: "Turma", CallerID: "u-autor", CallerName: "Autor", UserIDs: []string{"u-ana", "u-bia"}}

	t.Run("cada um recebe o nome do grupo e quem está ligando", func(t *testing.T) {
		r := newRig()
		r.n.OnGroupRing(ring)
		expectTokens(t, r, "tok-ana", "tok-bia")
		m := r.sender.sent[0]
		if m.Title != "Turma" || m.Body != "Autor está ligando para o grupo" || m.Channel != "chamadas" || m.Category != "" {
			t.Fatalf("push = %+v", m)
		}
		if m.Data["call_id"] != "call-1" || m.Data["caller_name"] != "Autor" {
			t.Fatalf("data = %v", m.Data)
		}
	})

	t.Run("o Android antigo abre a conversa: não é call_invite", func(t *testing.T) {
		r := newRig()
		r.n.OnGroupRing(ring)
		d := r.sender.sent[0].Data
		if d["type"] != "dm" || d["conversation_type"] != "group" || d["conversation_id"] != "cv-1" || d["name"] != "Turma" {
			t.Fatalf("data = %v", d)
		}
	})

	t.Run("grupo sem nome", func(t *testing.T) {
		r := newRig()
		unnamed := ring
		unnamed.GroupName = ""
		r.n.OnGroupRing(unnamed)
		if got := r.sender.sent[0].Title; got != "Grupo" {
			t.Fatalf("título = %q", got)
		}
	})

	t.Run("app aberto, Não perturbe ou sem credenciais: nada", func(t *testing.T) {
		r := newRig()
		r.presence.online["u-ana"] = true
		r.presence.status["u-bia"] = "dnd"
		r.n.OnGroupRing(ring)
		expectTokens(t, r)

		r = newRig()
		r.sender.disabled = true
		r.n.OnGroupRing(ring)
		expectTokens(t, r)
	})
}
