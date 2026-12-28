package admin

import (
	"context"

	"github.com/gin-gonic/gin"
)

func bindJSON(c *gin.Context, dst any) bool {
	if err := c.ShouldBindJSON(dst); err != nil {
		fail(c, ErrInvalid)
		return false
	}
	return true
}

// ChangeUsername: PATCH /admin/usuarios/:id/username {username, motivo?}.
func (h *Handler) ChangeUsername(c *gin.Context) {
	var in struct {
		Username string `json:"username"`
		Motivo   string `json:"motivo"`
	}
	if !bindJSON(c, &in) {
		return
	}
	h.runAction(c, func(a *Actions, ctx context.Context, actorID, targetID string) (ActionResult, error) {
		return a.ChangeUsername(ctx, actorID, targetID, in.Username, in.Motivo)
	})
}

// ChangeDisplayName: PATCH /admin/usuarios/:id/nome {display_name, motivo?}.
func (h *Handler) ChangeDisplayName(c *gin.Context) {
	var in struct {
		DisplayName string `json:"display_name"`
		Motivo      string `json:"motivo"`
	}
	if !bindJSON(c, &in) {
		return
	}
	h.runAction(c, func(a *Actions, ctx context.Context, actorID, targetID string) (ActionResult, error) {
		return a.ChangeDisplayName(ctx, actorID, targetID, in.DisplayName, in.Motivo)
	})
}

// ChangeEmail: PATCH /admin/usuarios/:id/email {email, verificado, encerrar_sessoes, motivo?}.
func (h *Handler) ChangeEmail(c *gin.Context) {
	var in struct {
		Email           string `json:"email"`
		Verificado      bool   `json:"verificado"`
		EncerrarSessoes bool   `json:"encerrar_sessoes"`
		Motivo          string `json:"motivo"`
	}
	if !bindJSON(c, &in) {
		return
	}
	h.runAction(c, func(a *Actions, ctx context.Context, actorID, targetID string) (ActionResult, error) {
		return a.ChangeEmail(ctx, actorID, targetID, in.Email, in.Verificado, in.EncerrarSessoes, in.Motivo)
	})
}

// CleanProfile: POST /admin/usuarios/:id/limpar-perfil {itens, motivo?}.
func (h *Handler) CleanProfile(c *gin.Context) {
	var in struct {
		Itens  []string `json:"itens"`
		Motivo string   `json:"motivo"`
	}
	if !bindJSON(c, &in) {
		return
	}
	h.runAction(c, func(a *Actions, ctx context.Context, actorID, targetID string) (ActionResult, error) {
		return a.CleanProfile(ctx, actorID, targetID, in.Itens, in.Motivo)
	})
}
