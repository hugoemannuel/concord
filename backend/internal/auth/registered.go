package auth

import (
	"context"
	"log"

	"gin-quickstart/backend/internal/user"
)

// OnRegistered registra o que acontece com cada conta nova antes de a sessão dela
// abrir (só no boot). Uma falha lá não desfaz o cadastro.
func (h *Handler) OnRegistered(fn func(ctx context.Context, userID string)) { h.onRegistered = fn }

// settleIn: o que segue a criação da conta. Nada aqui recusa o cadastro.
func (h *Handler) settleIn(ctx context.Context, account *user.User, birthday user.Birthday) {
	// Link de confirmação de e-mail, em segundo plano.
	if h.emails != nil {
		h.emails.SendVerification(account)
	}
	if birthday.Day != nil {
		if err := h.accounts.SetBirthday(ctx, account.ID, birthday); err != nil {
			log.Printf("[auth] save birthday for %s: %v", account.ID, err)
		}
	}
	if h.onRegistered != nil {
		h.onRegistered(ctx, account.ID)
	}
}
