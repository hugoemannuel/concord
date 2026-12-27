package oficial

import (
	"context"
	"errors"
	"log"
	"net/http"

	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/authctx"
	"gin-quickstart/backend/internal/server"

	"github.com/gin-gonic/gin"
)

// Home é o que as rotas usam do Service.
type Home interface {
	View(ctx context.Context, userID string) (*View, error)
	Join(ctx context.Context, userID string) (*View, error)
	Answer(ctx context.Context, userID string, stay bool) (*View, error)
}

type Handler struct {
	home Home
}

func NewHandler(home Home) *Handler { return &Handler{home: home} }

// Get: GET /official-server. {"server": null} onde não há um (servidor próprio).
func (h *Handler) Get(c *gin.Context) {
	h.respond(c, h.home.View)
}

// Join: POST /official-server/join, a volta de quem saiu.
func (h *Handler) Join(c *gin.Context) {
	h.respond(c, h.home.Join)
}

// Intro: POST /official-server/intro {stay}, a resposta à janela da primeira abertura.
func (h *Handler) Intro(c *gin.Context) {
	var in struct {
		Stay *bool `json:"stay" binding:"required"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "stay is required"})
		return
	}
	h.respond(c, func(ctx context.Context, userID string) (*View, error) {
		return h.home.Answer(ctx, userID, *in.Stay)
	})
}

// refusals: a resposta de cada recusa; o app traduz pelo code.
var refusals = []struct {
	err    error
	status int
	code   string
}{
	{ErrNoServer, http.StatusNotFound, "no_official_server"},
	{ErrNotMember, http.StatusForbidden, "not_member"},
	{permission.ErrNotMember, http.StatusForbidden, "not_member"},
	{server.ErrBanned, http.StatusForbidden, "banned"},
	{server.ErrOwnerCannotLeave, http.StatusBadRequest, "owner_cannot_leave"},
}

func (h *Handler) respond(c *gin.Context, run func(ctx context.Context, userID string) (*View, error)) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	view, err := run(c.Request.Context(), userID)
	if err == nil {
		c.JSON(http.StatusOK, gin.H{"server": view})
		return
	}
	for _, r := range refusals {
		if errors.Is(err, r.err) {
			c.JSON(r.status, gin.H{"error": err.Error(), "code": r.code})
			return
		}
	}
	log.Printf("[oficial] %s %s: %v", c.Request.Method, c.FullPath(), err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "internal error"})
}
