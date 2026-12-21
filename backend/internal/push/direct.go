package push

import (
	"context"

	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/platform/fcm"
)

// Direct manda um aviso a uma pessoa (lembrete, mensagem agendada que não saiu),
// com a mesma regra dos outros: não vai com o app do celular aberto nem em Não perturbe.
func (n *Notifier) Direct(userID, title, body string, data map[string]string) {
	if !n.Sender.Enabled() {
		return
	}
	n.Run(func() {
		ctx, cancel := context.WithTimeout(context.Background(), sendTimeout)
		defer cancel()
		n.deliver(ctx, userID, fcm.Message{Title: title, Body: body, Data: data})
	})
}

// MessagePreview é o texto curto de uma mensagem para uma notificação.
func MessagePreview(m message.Message) string { return previewBody(m) }
