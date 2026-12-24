package botcommand

import (
	"context"
	"errors"
	"io"
	"net/http"

	"gin-quickstart/backend/internal/botapp"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

// Owners diz se o bot é da pessoa (botapp.Service).
type Owners interface {
	Owned(ctx context.Context, userID, botID string) (botapp.Bot, error)
}

type Handler struct {
	commands *Service
	owners   Owners
}

func NewHandler(commands *Service, owners Owners) *Handler {
	return &Handler{commands: commands, owners: owners}
}

// target: de qual bot é a lista. Já respondeu quando devolve false.
type target func(c *gin.Context) (botID string, ok bool)

// self: o próprio bot (/bots/@me).
func self(c *gin.Context) (string, bool) { return authctx.UserID(c) }

// owned: um bot de quem chama (/bots/:botId).
func (h *Handler) owned(c *gin.Context) (string, bool) {
	bot, err := h.owners.Owned(c.Request.Context(), c.GetString(authctx.UserIDKey), c.Param("botId"))
	if err != nil {
		respondListError(c, err)
		return "", false
	}
	return bot.ID, true
}

// Get: a lista que o bot registrou.
func (h *Handler) Get(of target) gin.HandlerFunc {
	return func(c *gin.Context) {
		botID, ok := of(c)
		if !ok {
			return
		}
		commands, err := h.commands.Own(c.Request.Context(), botID)
		if err != nil {
			respondListError(c, err)
			return
		}
		c.JSON(http.StatusOK, commands)
	}
}

// Put troca a lista inteira.
func (h *Handler) Put(of target) gin.HandlerFunc {
	return func(c *gin.Context) {
		botID, ok := of(c)
		if !ok {
			return
		}
		raw, err := io.ReadAll(c.Request.Body)
		if err != nil {
			c.JSON(http.StatusRequestEntityTooLarge, gin.H{"error": "a lista é grande demais", "code": "too_large"})
			return
		}
		commands, err := h.commands.Replace(c.Request.Context(), botID, raw)
		if err != nil {
			respondListError(c, err)
			return
		}
		c.JSON(http.StatusOK, commands)
	}
}

func respondListError(c *gin.Context, err error) {
	switch {
	case message.RespondRichError(c, err):
	case errors.Is(err, botapp.ErrNotFound), errors.Is(err, ErrNotFound):
		c.JSON(http.StatusNotFound, gin.H{"error": botapp.ErrNotFound.Error(), "code": "bot_not_found"})
	default:
		RespondRoomError(c, err)
	}
}

// InRoom: os comandos que a pessoa pode usar no canal ou na DM.
func (h *Handler) InRoom(room func(c *gin.Context) message.Room) gin.HandlerFunc {
	return func(c *gin.Context) {
		bots, err := h.commands.ForRoom(c.Request.Context(), room(c), c.GetString(authctx.UserIDKey))
		if err != nil {
			RespondRoomError(c, err)
			return
		}
		c.JSON(http.StatusOK, gin.H{"bots": bots})
	}
}

// ChannelRoom e ConversationRoom: a sala do caminho.
func ChannelRoom(c *gin.Context) message.Room { return message.Room{ChannelID: c.Param("channelId")} }
func ConversationRoom(c *gin.Context) message.Room {
	return message.Room{ConversationID: c.Param("id")}
}

func Routes(router *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc) {
	router.GET("/bots/@me/commands", authMiddleware, botapp.OnlyBot, h.Get(self))
	router.PUT("/bots/@me/commands", authMiddleware, botapp.OnlyBot, h.Put(self))
	router.GET("/bots/:botId/commands", authMiddleware, h.Get(h.owned))
	router.PUT("/bots/:botId/commands", authMiddleware, h.Put(h.owned))
	router.GET("/channels/:channelId/commands", authMiddleware, h.InRoom(ChannelRoom))
	router.GET("/conversations/:id/commands", authMiddleware, h.InRoom(ConversationRoom))
}
