package auth

import (
	"context"
	"log"
	"net/http"

	"github.com/gin-gonic/gin"

	"gin-quickstart/backend/internal/user"
)

// passwordReplacer grava a senha nova e derruba as sessões (Passwords).
type passwordReplacer interface {
	Replace(ctx context.Context, userID, hash string) error
}

type passwordChange struct {
	Password    string `json:"password"`
	NewPassword string `json:"new_password"`
}

// WithPasswords liga a troca de senha em Minha conta (sem ela a rota responde 404).
func (h *AccountHandler) WithPasswords(p passwordReplacer) *AccountHandler {
	h.passwords = p
	return h
}

// ChangePassword: PUT /users/me/password {password, new_password}. Troca a
// senha de quem está logado, com a senha atual, e encerra todas as sessões
// (inclusive esta): a pessoa entra de novo com a senha nova, e quem estava
// dentro com a antiga sai. É como sai da senha provisória do painel (ADR 0109).
func (h *AccountHandler) ChangePassword(c *gin.Context) {
	if h.passwords == nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "not found"})
		return
	}
	var in passwordChange
	if !bindJSON(c, &in) {
		return
	}
	if reason := newPasswordError(in); reason != "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": reason})
		return
	}
	userID, ok := h.ConfirmPassword(c, in.Password)
	if !ok {
		return
	}
	hashed, ok := h.hashNew(c, in.NewPassword)
	if !ok {
		return
	}
	if err := h.passwords.Replace(c.Request.Context(), userID, hashed); err != nil {
		log.Printf("[auth] troca de senha de %s: %v", userID, err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update account"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "password changed"})
}

// newPasswordError: por que a senha nova não serve ("" = serve). Vale a regra
// do cadastro, e ela não pode ser a mesma de agora (senão a provisória ficava).
func newPasswordError(in passwordChange) string {
	if err := user.ValidatePassword(in.NewPassword); err != nil {
		return err.Error()
	}
	if in.NewPassword == in.Password {
		return "A senha nova precisa ser diferente da atual."
	}
	return ""
}

// hashNew: o bcrypt da senha nova, numa vaga do login. false = já respondeu.
func (h *AccountHandler) hashNew(c *gin.Context, password string) (string, bool) {
	if !h.guard.acquireBcrypt(c.Request.Context()) {
		tooManyAttempts(c, h.guard.bcryptWait)
		return "", false
	}
	defer h.guard.releaseBcrypt()
	hashed, err := h.hashPassword([]byte(password))
	if err != nil {
		log.Printf("[auth] troca de senha, hash: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to hash password"})
		return "", false
	}
	return string(hashed), true
}
