package push

import (
	"testing"

	"gin-quickstart/backend/internal/message"
)

func TestDirect(t *testing.T) {
	enviar := func(r *rig) { r.n.Direct("u-ana", "Lembrete", "Caio: oi", map[string]string{"type": "reminder"}) }

	t.Run("manda título, texto e dados, sem o Responder", func(t *testing.T) {
		r := newRig()
		enviar(r)
		expectTokens(t, r, "tok-ana")
		if m := r.sender.sent[0]; m.Title != "Lembrete" || m.Body != "Caio: oi" || m.Data["type"] != "reminder" || m.Category != "" {
			t.Fatalf("push = %+v", m)
		}
	})
	t.Run("em Não perturbe não vai", func(t *testing.T) {
		r := newRig()
		r.presence.status["u-ana"] = "dnd"
		r.build()
		enviar(r)
		expectTokens(t, r)
	})
	t.Run("sem credenciais não faz nada", func(t *testing.T) {
		r := newRig()
		r.sender.disabled = true
		enviar(r)
		expectTokens(t, r)
	})
}

func TestMessagePreviewNaoMostraVisualizacaoUnica(t *testing.T) {
	if got := MessagePreview(message.Message{ViewOnce: &message.ViewOnceMedia{Kind: "image"}}); got != "Foto de visualização única" {
		t.Errorf("prévia = %q", got)
	}
}
