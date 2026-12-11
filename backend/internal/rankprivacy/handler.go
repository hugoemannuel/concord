package rankprivacy

import (
	"net/http"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

type Handler struct {
	visibility *Visibility
}

func NewHandler(visibility *Visibility) *Handler {
	return &Handler{visibility: visibility}
}

// Get: GET /users/me/rank-visibility.
func (h *Handler) Get(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	show, err := h.visibility.Get(c.Request.Context(), userID)
	respond(c, show, err)
}

// Set: PUT /users/me/rank-visibility {"show": bool}.
func (h *Handler) Set(c *gin.Context) {
	userID, ok := authctx.UserID(c)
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
	err := h.visibility.Set(c.Request.Context(), userID, *input.Show)
	respond(c, *input.Show, err)
}

func respond(c *gin.Context, show bool, err error) {
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update rank visibility"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"show": show})
}
