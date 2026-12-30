package admin

import (
	"context"
	"errors"
	"io"

	"github.com/gin-gonic/gin"
)

// SearchUsers: GET /admin/usuarios?q=&pagina=.
func (h *Handler) SearchUsers(c *gin.Context) {
	page, err := h.accounts.Search(c.Request.Context(), c.Query("q"), pageNumber(c.Query("pagina")))
	reply(c, page, err)
}

// UserDetail: GET /admin/usuarios/:id.
func (h *Handler) UserDetail(c *gin.Context) {
	id, ok := idParam(c)
	if !ok {
		return
	}
	d, err := h.accounts.Detail(c.Request.Context(), id)
	reply(c, d, err)
}

// userAction: o formato comum das ações sem corpo.
type userAction func(a *Actions, ctx context.Context, actorID, targetID string) (ActionResult, error)

func (h *Handler) runAction(c *gin.Context, act userAction) {
	id, ok := idParam(c)
	if !ok {
		return
	}
	res, err := act(h.actions, c.Request.Context(), actorID(c), id)
	reply(c, res, err)
}

func (h *Handler) ConfirmEmail(c *gin.Context)  { h.runAction(c, (*Actions).ConfirmEmail) }
func (h *Handler) EndSessions(c *gin.Context)   { h.runAction(c, (*Actions).EndSessions) }
func (h *Handler) Reactivate(c *gin.Context)    { h.runAction(c, (*Actions).Reactivate) }
func (h *Handler) GrantFounder(c *gin.Context)  { h.runAction(c, (*Actions).GrantFounder) }
func (h *Handler) RevokeFounder(c *gin.Context) { h.runAction(c, (*Actions).RevokeFounder) }
func (h *Handler) ResetPassword(c *gin.Context) { h.runAction(c, (*Actions).ResetPassword) }

// GrantModerator e RevokeModerator: PUT e DELETE /admin/usuarios/:id/moderador.
func (h *Handler) GrantModerator(c *gin.Context)  { h.runAction(c, (*Actions).GrantModerator) }
func (h *Handler) RevokeModerator(c *gin.Context) { h.runAction(c, (*Actions).RevokeModerator) }

// ClearTypingPhrase: POST /admin/usuarios/:id/limpar-digitando.
func (h *Handler) ClearTypingPhrase(c *gin.Context) { h.runAction(c, (*Actions).ClearTypingPhrase) }

// RemoveCastigo: POST /admin/usuarios/:id/remover-castigo.
func (h *Handler) RemoveCastigo(c *gin.Context) { h.runAction(c, (*Actions).RemoveCastigo) }

// Suspend: POST /admin/usuarios/:id/suspender {motivo?}. Corpo vazio vale.
func (h *Handler) Suspend(c *gin.Context) {
	var in struct {
		Motivo string `json:"motivo"`
	}
	if err := c.ShouldBindJSON(&in); err != nil && !errors.Is(err, io.EOF) {
		fail(c, ErrInvalid)
		return
	}
	h.runAction(c, func(a *Actions, ctx context.Context, actorID, targetID string) (ActionResult, error) {
		return a.Suspend(ctx, actorID, targetID, in.Motivo)
	})
}
