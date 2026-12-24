package botapp

import (
	"net/http"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

// As rotas do próprio bot (/bots/@me), só com o token dele.

// OnlyBot recusa a sessão do app e os tokens de pessoa.
func OnlyBot(c *gin.Context) {
	if !authctx.IsBot(c) {
		c.AbortWithStatusJSON(http.StatusForbidden, gin.H{"error": "esta rota é só para o token de um bot", "code": "bot_only"})
	}
}

// self: o bot dono do token (senão já respondeu).
func (h *Handler) self(c *gin.Context) (Bot, bool) {
	bot, err := h.bots.Self(c.Request.Context(), c.GetString(authctx.UserIDKey))
	if err != nil {
		respondError(c, err)
	}
	return bot, err == nil
}

// Me: GET /bots/@me.
func (h *Handler) Me(c *gin.Context) {
	bot, err := h.bots.Self(c.Request.Context(), c.GetString(authctx.UserIDKey))
	respond(c, http.StatusOK, bot, err)
}

// UpdateMe: PATCH /bots/@me. O bot muda a própria cara; quem o vê, o que ele lê e
// para onde vão as interações são decisões do dono.
func (h *Handler) UpdateMe(c *gin.Context) {
	var in struct {
		Name        *string `json:"name"`
		Description *string `json:"description"`
		Bio         *string `json:"bio"`
		AccentColor *string `json:"accent_color"`
	}
	if !bind(c, &in) {
		return
	}
	bot, ok := h.self(c)
	if !ok {
		return
	}
	updated, err := h.bots.Update(c.Request.Context(), bot, Patch{Name: in.Name, Description: in.Description, Bio: in.Bio, AccentColor: in.AccentColor})
	respond(c, http.StatusOK, updated, err)
}

// MyServers: GET /bots/@me/servers.
func (h *Handler) MyServers(c *gin.Context) {
	list, err := h.bots.Servers(c.Request.Context(), c.GetString(authctx.UserIDKey))
	respond(c, http.StatusOK, list, err)
}
