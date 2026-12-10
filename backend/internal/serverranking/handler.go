package serverranking

import (
	"context"
	"errors"
	"net/http"
	"strconv"

	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// Permissions: membro e bits no servidor (permission.Service).
type Permissions interface {
	IsMember(ctx context.Context, serverID, userID string) (bool, error)
	Require(ctx context.Context, serverID, userID string, want int64) error
}

type Handler struct {
	ranking    *Service
	visibility *Visibility
	perms      Permissions
}

func NewHandler(ranking *Service, visibility *Visibility, perms Permissions) *Handler {
	return &Handler{ranking: ranking, visibility: visibility, perms: perms}
}

// Ranking devolve o rank global de servidores: GET /server-ranking?limit=100.
func (h *Handler) Ranking(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	limit, _ := strconv.Atoi(c.Query("limit"))
	ranking, err := h.ranking.Get(c.Request.Context(), userID, limit)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load server ranking"})
		return
	}
	c.JSON(http.StatusOK, ranking)
}

// GetVisibility: GET /servers/:id/ranking-visibility (só membros).
func (h *Handler) GetVisibility(c *gin.Context) {
	serverID, userID, ok := serverAndUser(c)
	if !ok {
		return
	}
	ctx := c.Request.Context()
	if member, err := h.perms.IsMember(ctx, serverID, userID); err != nil || !member {
		c.JSON(http.StatusForbidden, gin.H{"error": "you are not a member of this server"})
		return
	}
	show, err := h.visibility.Get(ctx, serverID)
	respondVisibility(c, show, err)
}

// SetVisibility: PUT /servers/:id/ranking-visibility {"show": bool}
// (Gerenciar servidor; o dono tem todas as permissões).
func (h *Handler) SetVisibility(c *gin.Context) {
	serverID, userID, ok := serverAndUser(c)
	if !ok {
		return
	}
	var input struct {
		Show *bool `json:"show" binding:"required"`
	}
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "show is required"})
		return
	}
	ctx := c.Request.Context()
	if err := h.perms.Require(ctx, serverID, userID, permission.ManageServer); err != nil {
		respondPermission(c, err)
		return
	}
	err := h.visibility.Set(ctx, serverID, userID, *input.Show)
	if err == nil {
		h.ranking.Forget()
	}
	respondVisibility(c, *input.Show, err)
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

func respondPermission(c *gin.Context, err error) {
	if status, code, ok := permission.HTTPError(err); ok {
		c.JSON(status, gin.H{"error": err.Error(), "code": code})
		return
	}
	c.JSON(http.StatusNotFound, gin.H{"error": "server not found"})
}

func respondVisibility(c *gin.Context, show bool, err error) {
	switch {
	case errors.Is(err, ErrServerNotFound):
		c.JSON(http.StatusNotFound, gin.H{"error": "server not found"})
	case err != nil:
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update ranking visibility"})
	default:
		c.JSON(http.StatusOK, gin.H{"show": show})
	}
}
