package botrules

import (
	"context"
	"errors"
	"io"
	"log"
	"net/http"
	"time"

	"gin-quickstart/backend/internal/botapp"
	"gin-quickstart/backend/internal/platform/authctx"
	"gin-quickstart/backend/internal/platform/ratelimit"
	"gin-quickstart/backend/internal/richmessage"

	"github.com/gin-gonic/gin"
)

// Owners diz se o bot é da pessoa (botapp.Service).
type Owners interface {
	Owned(ctx context.Context, userID, botID string) (botapp.Bot, error)
}

type Handler struct {
	rules  *Service
	owners Owners
}

func NewHandler(rules *Service, owners Owners) *Handler {
	return &Handler{rules: rules, owners: owners}
}

// owned: um bot de quem chama; senão, já respondeu.
func (h *Handler) owned(c *gin.Context) (botapp.Bot, bool) {
	bot, err := h.owners.Owned(c.Request.Context(), c.GetString(authctx.UserIDKey), c.Param("botId"))
	if err != nil {
		respondError(c, err)
		return bot, false
	}
	return bot, true
}

func respondError(c *gin.Context, err error) {
	var invalid *richmessage.Error
	switch {
	case errors.As(err, &invalid):
		c.JSON(http.StatusBadRequest, gin.H{"error": invalid.Error(), "code": "invalid_rules", "errors": invalid.Problems})
	case errors.Is(err, botapp.ErrNotFound), errors.Is(err, ErrBotGone):
		c.JSON(http.StatusNotFound, gin.H{"error": botapp.ErrNotFound.Error(), "code": "bot_not_found"})
	case errors.Is(err, ErrSuspended):
		c.JSON(http.StatusForbidden, gin.H{"error": err.Error(), "code": "bot_suspended"})
	case errors.Is(err, ErrNotThere):
		c.JSON(http.StatusForbidden, gin.H{"error": err.Error(), "code": "not_in_server"})
	default:
		log.Printf("[botrules] %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Algo deu errado. Tente de novo.", "code": "internal"})
	}
}

// Get: GET /bots/:botId/rules.
func (h *Handler) Get(c *gin.Context) {
	bot, ok := h.owned(c)
	if !ok {
		return
	}
	rules, err := h.rules.List(c.Request.Context(), bot.ID)
	respondRules(c, rules, err)
}

func respondRules(c *gin.Context, rules []Rule, err error) {
	if err != nil {
		respondError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"rules": rules})
}

// maxBody: a lista pode vir com espaços, e o teto de verdade é o do que se guarda.
const maxBody = 4 * maxRulesBytes

func readBodyOf(c *gin.Context) ([]byte, bool) {
	raw, err := io.ReadAll(http.MaxBytesReader(c.Writer, c.Request.Body, maxBody))
	if err != nil {
		c.JSON(http.StatusRequestEntityTooLarge, gin.H{"error": "a lista de regras é grande demais", "code": "too_large"})
		return nil, false
	}
	return raw, true
}

// Put: PUT /bots/:botId/rules troca a lista inteira.
func (h *Handler) Put(c *gin.Context) {
	bot, ok := h.owned(c)
	if !ok {
		return
	}
	raw, ok := readBodyOf(c)
	if !ok {
		return
	}
	rules, err := h.rules.Save(c.Request.Context(), bot.ID, raw)
	respondRules(c, rules, err)
}

// Validate: POST /bots/:botId/rules/validate confere sem salvar.
func (h *Handler) Validate(c *gin.Context) {
	bot, ok := h.owned(c)
	if !ok {
		return
	}
	raw, ok := readBodyOf(c)
	if !ok {
		return
	}
	report, err := Validate(raw, bot.ReadsMessages)
	if err != nil {
		respondError(c, err)
		return
	}
	c.JSON(http.StatusOK, report)
}

// Test: POST /bots/:botId/rules/test (só com a sessão do app).
func (h *Handler) Test(c *gin.Context) {
	bot, ok := h.owned(c)
	if !ok {
		return
	}
	if bot.Suspended {
		respondError(c, ErrSuspended)
		return
	}
	var in Try
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Pedido inválido.", "code": "invalid_body"})
		return
	}
	results, err := h.rules.Test(c.Request.Context(), bot.ID, c.GetString(authctx.UserIDKey), in)
	if err != nil {
		respondError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"results": results})
}

// GetSchema: GET /bots/rules/schema, sem login: é documentação.
func GetSchema(c *gin.Context) {
	c.Header("Cache-Control", "public, max-age=3600")
	c.Data(http.StatusOK, "application/schema+json; charset=utf-8", Schema)
}

// Salvar relê as regras do bot e testar manda mensagem: por pessoa, por minuto.
const (
	savesPerMinute  = 30
	triesPerMinute  = 10
	checksPerMinute = 60
)

func Routes(router *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc) {
	limit := func(n int) gin.HandlerFunc {
		return ratelimit.ByUser(ratelimit.New(n, time.Minute, limiterKeys), "Você fez isso muitas vezes seguidas. Espere um pouco.")
	}
	router.GET("/bots/rules/schema", GetSchema)
	rules := router.Group("/bots/:botId/rules", authMiddleware)
	rules.GET("", h.Get)
	rules.PUT("", limit(savesPerMinute), h.Put)
	rules.POST("/validate", limit(checksPerMinute), h.Validate)
	rules.POST("/test", limit(triesPerMinute), h.Test)
}
