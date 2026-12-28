package admin

import (
	"context"
	"errors"
	"io"

	"github.com/gin-gonic/gin"
)

type serverAction func(a *ServerActions, ctx context.Context, actorID, serverID string) (ActionResult, error)

func (h *Handler) runServerAction(c *gin.Context, act serverAction) {
	id, ok := idParam(c)
	if !ok {
		return
	}
	res, err := act(h.serverActions, c.Request.Context(), actorID(c), id)
	reply(c, res, err)
}

func bindOptionalJSON(c *gin.Context, dst any) bool {
	if err := c.ShouldBindJSON(dst); err != nil && !errors.Is(err, io.EOF) {
		fail(c, ErrInvalid)
		return false
	}
	return true
}

// SuspendServer: POST /admin/servidores/:id/suspender {motivo}.
func (h *Handler) SuspendServer(c *gin.Context) {
	var in struct {
		Motivo string `json:"motivo"`
	}
	if !bindJSON(c, &in) {
		return
	}
	h.runServerAction(c, func(a *ServerActions, ctx context.Context, actorID, serverID string) (ActionResult, error) {
		return a.Suspend(ctx, actorID, serverID, in.Motivo)
	})
}

// ReactivateServer: POST /admin/servidores/:id/reativar {}.
func (h *Handler) ReactivateServer(c *gin.Context) {
	var in struct{}
	if !bindOptionalJSON(c, &in) {
		return
	}
	h.runServerAction(c, (*ServerActions).Reactivate)
}

// DeleteServer: DELETE /admin/servidores/:id {confirmacao, motivo?}.
func (h *Handler) DeleteServer(c *gin.Context) {
	var in struct {
		Confirmacao string `json:"confirmacao"`
		Motivo      string `json:"motivo"`
	}
	if !bindJSON(c, &in) {
		return
	}
	h.runServerAction(c, func(a *ServerActions, ctx context.Context, actorID, serverID string) (ActionResult, error) {
		return a.Delete(ctx, actorID, serverID, in.Confirmacao, in.Motivo)
	})
}

// RenameServer: PATCH /admin/servidores/:id/nome {nome, motivo?}.
func (h *Handler) RenameServer(c *gin.Context) {
	var in struct {
		Nome   string `json:"nome"`
		Motivo string `json:"motivo"`
	}
	if !bindJSON(c, &in) {
		return
	}
	h.runServerAction(c, func(a *ServerActions, ctx context.Context, actorID, serverID string) (ActionResult, error) {
		return a.Rename(ctx, actorID, serverID, in.Nome, in.Motivo)
	})
}

// CleanServer: POST /admin/servidores/:id/limpar {itens, motivo?}.
func (h *Handler) CleanServer(c *gin.Context) {
	var in struct {
		Itens  []string `json:"itens"`
		Motivo string   `json:"motivo"`
	}
	if !bindJSON(c, &in) {
		return
	}
	h.runServerAction(c, func(a *ServerActions, ctx context.Context, actorID, serverID string) (ActionResult, error) {
		return a.Clean(ctx, actorID, serverID, in.Itens, in.Motivo)
	})
}

// TransferServerOwner: POST /admin/servidores/:id/transferir-posse {novo_dono_id, motivo?}.
func (h *Handler) TransferServerOwner(c *gin.Context) {
	var in struct {
		NovoDonoID string `json:"novo_dono_id"`
		Motivo     string `json:"motivo"`
	}
	if !bindJSON(c, &in) {
		return
	}
	h.runServerAction(c, func(a *ServerActions, ctx context.Context, actorID, serverID string) (ActionResult, error) {
		return a.TransferOwner(ctx, actorID, serverID, in.NovoDonoID, in.Motivo)
	})
}

// RevokeServerInvites: POST /admin/servidores/:id/revogar-convites {motivo?}.
func (h *Handler) RevokeServerInvites(c *gin.Context) {
	var in struct {
		Motivo string `json:"motivo"`
	}
	if !bindOptionalJSON(c, &in) {
		return
	}
	h.runServerAction(c, func(a *ServerActions, ctx context.Context, actorID, serverID string) (ActionResult, error) {
		return a.RevokeInvites(ctx, actorID, serverID, in.Motivo)
	})
}
