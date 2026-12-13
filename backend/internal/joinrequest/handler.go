package joinrequest

import (
	"context"
	"errors"
	"net/http"

	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// Permissions confere os bits no servidor (permission.Service).
type Permissions interface {
	Require(ctx context.Context, serverID, userID string, want int64) error
}

type Handler struct {
	svc   *Service
	perms Permissions
}

func NewHandler(svc *Service, perms Permissions) *Handler {
	return &Handler{svc: svc, perms: perms}
}

// Status: GET /servers/:id/join-request (o estado do meu pedido).
func (h *Handler) Status(c *gin.Context) {
	serverID, userID, ok := serverAndUser(c)
	if !ok {
		return
	}
	st, err := h.svc.Status(c.Request.Context(), serverID, userID)
	respond(c, http.StatusOK, st, err)
}

// Request: POST /servers/:id/join-request.
func (h *Handler) Request(c *gin.Context) {
	serverID, userID, ok := serverAndUser(c)
	if !ok {
		return
	}
	st, err := h.svc.Request(c.Request.Context(), serverID, userID)
	respond(c, http.StatusCreated, st, err)
}

// Cancel: DELETE /servers/:id/join-request.
func (h *Handler) Cancel(c *gin.Context) {
	serverID, userID, ok := serverAndUser(c)
	if !ok {
		return
	}
	respondEmpty(c, h.svc.Cancel(c.Request.Context(), serverID, userID))
}

// List: GET /servers/:id/join-requests (Gerenciar servidor).
func (h *Handler) List(c *gin.Context) {
	serverID, ok := h.manager(c)
	if !ok {
		return
	}
	list, err := h.svc.ListPending(c.Request.Context(), serverID)
	if list == nil {
		list = []Pending{}
	}
	respond(c, http.StatusOK, list, err)
}

// Approve: POST /servers/:id/join-requests/:requestId/approve (Gerenciar servidor).
func (h *Handler) Approve(c *gin.Context) {
	h.resolve(c, h.svc.Approve)
}

// Decline: POST /servers/:id/join-requests/:requestId/decline (Gerenciar servidor).
func (h *Handler) Decline(c *gin.Context) {
	h.resolve(c, h.svc.Decline)
}

func (h *Handler) resolve(c *gin.Context, fn func(ctx context.Context, serverID, requestID, actorID string) error) {
	requestID := c.Param("requestId")
	if _, err := uuid.Parse(requestID); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request id"})
		return
	}
	serverID, ok := h.manager(c)
	if !ok {
		return
	}
	userID, _ := authctx.UserID(c)
	respondEmpty(c, fn(c.Request.Context(), serverID, requestID, userID))
}

// manager confere Gerenciar servidor e devolve o servidor.
func (h *Handler) manager(c *gin.Context) (string, bool) {
	serverID, userID, ok := serverAndUser(c)
	if !ok {
		return "", false
	}
	err := h.perms.Require(c.Request.Context(), serverID, userID, permission.ManageServer)
	if err == nil {
		return serverID, true
	}
	if status, code, known := permission.HTTPError(err); known {
		c.JSON(status, gin.H{"error": err.Error(), "code": code})
	} else {
		c.JSON(http.StatusNotFound, gin.H{"error": "server not found"})
	}
	return "", false
}

func serverAndUser(c *gin.Context) (string, string, bool) {
	serverID := c.Param("id")
	if _, err := uuid.Parse(serverID); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid server id"})
		return "", "", false
	}
	userID, ok := authctx.UserID(c)
	return serverID, userID, ok
}

// errorStatus traduz o erro do domínio em status e code.
var errorStatus = []struct {
	err    error
	status int
	code   string
}{
	{ErrNotListed, http.StatusForbidden, "not_listed"},
	{ErrBanned, http.StatusForbidden, "banned"},
	{ErrAlreadyMember, http.StatusConflict, "already_member"},
	{ErrNotPending, http.StatusConflict, "not_pending"},
	{ErrCooldown, http.StatusTooManyRequests, "cooldown"},
	{ErrNotFound, http.StatusNotFound, "not_found"},
}

// respondError responde o erro do domínio; false se err é nil.
func respondError(c *gin.Context, err error, body gin.H) bool {
	if err == nil {
		return false
	}
	for _, e := range errorStatus {
		if errors.Is(err, e.err) {
			body["error"], body["code"] = err.Error(), e.code
			c.JSON(e.status, body)
			return true
		}
	}
	c.JSON(http.StatusInternalServerError, gin.H{"error": "join request failed"})
	return true
}

func respond(c *gin.Context, status int, payload any, err error) {
	body := gin.H{}
	if st, ok := payload.(Status); ok && st.RetryAt != nil {
		body["retry_at"] = st.RetryAt
	}
	if !respondError(c, err, body) {
		c.JSON(status, payload)
	}
}

func respondEmpty(c *gin.Context, err error) {
	if !respondError(c, err, gin.H{}) {
		c.Status(http.StatusNoContent)
	}
}
