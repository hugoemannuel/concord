package profilecopy

import (
	"errors"
	"log"
	"net/http"

	"gin-quickstart/backend/internal/memberprofile"
	"gin-quickstart/backend/internal/platform/authctx"
	"gin-quickstart/backend/internal/user"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// mediaRemover apaga o arquivo de uma URL do perfil, se ninguém mais usar
// (user.ProfileHandler, ADR 0011).
type mediaRemover interface {
	RemoveMediaURL(url *string)
}

type Handler struct {
	service *Service
	media   mediaRemover
}

func NewHandler(service *Service, media mediaRemover) *Handler {
	return &Handler{service: service, media: media}
}

type copyInput struct {
	UserID   string `json:"user_id"`
	ServerID string `json:"server_id"`
}

func (in copyInput) valid() bool {
	return isUUID(in.UserID) && (in.ServerID == "" || isUUID(in.ServerID))
}

func isUUID(s string) bool {
	_, err := uuid.Parse(s)
	return err == nil
}

// Copy: POST /users/me/profile/copy {user_id, server_id?} responde com a conta,
// como PUT /users/me/profile.
func (h *Handler) Copy(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	var in copyInput
	if err := c.ShouldBindJSON(&in); err != nil || !in.valid() {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request"})
		return
	}
	u, old, err := h.service.Copy(c.Request.Context(), userID, Source{UserID: in.UserID, ServerID: in.ServerID})
	if err != nil {
		fail(c, err)
		return
	}
	h.media.RemoveMediaURL(old)
	c.JSON(http.StatusOK, u.Self())
}

func fail(c *gin.Context, err error) {
	switch {
	case errors.Is(err, ErrCannotCopy):
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
	case errors.Is(err, user.ErrUserNotFound):
		c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
	case errors.Is(err, memberprofile.ErrNotMember):
		c.JSON(http.StatusForbidden, gin.H{"error": err.Error()})
	default:
		log.Printf("[profilecopy] %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "internal error"})
	}
}
