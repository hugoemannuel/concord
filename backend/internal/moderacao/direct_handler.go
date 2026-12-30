package moderacao

import (
	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

type DirectHandler struct{ svc *Direct }

func NewDirectHandler(svc *Direct) *DirectHandler { return &DirectHandler{svc: svc} }

// DirectRoutes: qualquer conta pergunta o que pode; o resto responde 404 a
// quem não é do time nem moderador global.
func DirectRoutes(api *gin.RouterGroup, h *DirectHandler, authMiddleware gin.HandlerFunc) {
	g := api.Group("/salinha/moderation", authMiddleware)
	g.GET("/access", h.Access)

	users := g.Group("/users/:id", h.requirePunisher)
	users.GET("", h.Status)
	users.POST("/suspend", h.Suspend)
	users.POST("/ban", h.Ban)
	users.POST("/reactivate", h.Reactivate)
}

func (h *DirectHandler) requirePunisher(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		c.Abort()
		return
	}
	access, err := h.svc.Access(c.Request.Context(), userID)
	if err == nil && !access.Punish {
		err = ErrNotFound
	}
	if err != nil {
		respond(c, nil, err)
		c.Abort()
	}
}

func (h *DirectHandler) Access(c *gin.Context) {
	if userID, ok := authctx.UserID(c); ok {
		out, err := h.svc.Access(c.Request.Context(), userID)
		respond(c, out, err)
	}
}

func (h *DirectHandler) Status(c *gin.Context) {
	if actor, id, ok := target(c, "id"); ok {
		out, err := h.svc.Status(c.Request.Context(), actor, id)
		respond(c, out, err)
	}
}

func (h *DirectHandler) Suspend(c *gin.Context) {
	actor, id, ok := target(c, "id")
	var in DirectSuspendInput
	if ok && bind(c, &in) {
		respond(c, nil, h.svc.Suspend(c.Request.Context(), actor, id, in))
	}
}

func (h *DirectHandler) Ban(c *gin.Context) {
	actor, id, ok := target(c, "id")
	var in struct {
		Reason string `json:"reason"`
	}
	if ok && bind(c, &in) {
		respond(c, nil, h.svc.Ban(c.Request.Context(), actor, id, in.Reason))
	}
}

func (h *DirectHandler) Reactivate(c *gin.Context) {
	if actor, id, ok := target(c, "id"); ok {
		respond(c, nil, h.svc.Reactivate(c.Request.Context(), actor, id))
	}
}

// refusalCode: o código do erro de domínio ("" = nenhum).
func refusalCode(err error) string {
	if r, ok := refusalOf(err); ok {
		return r.code
	}
	return ""
}
