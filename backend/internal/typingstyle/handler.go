package typingstyle

import (
	"errors"
	"log"
	"net/http"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

type Handler struct {
	service *Service
}

func NewHandler(service *Service) *Handler { return &Handler{service: service} }

func Routes(router *gin.RouterGroup, h *Handler, authMiddleware gin.HandlerFunc) {
	me := router.Group("/users/me", authMiddleware)
	me.GET("/typing-style", h.Get)
	me.PUT("/typing-style", h.Set)
}

// response: a escolha e o catálogo, para a tela não ter cópia das frases.
type response struct {
	Animation  string   `json:"animation"`
	PhraseID   string   `json:"phrase_id"`
	Text       string   `json:"text"`
	Animations []string `json:"animations"`
	Phrases    []Phrase `json:"phrases"`
	MaxText    int      `json:"max_text"`
}

// Get: GET /users/me/typing-style.
func (h *Handler) Get(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	style, err := h.service.Get(c.Request.Context(), userID)
	respond(c, style, err)
}

// Set: PUT /users/me/typing-style {animation, phrase_id, text}.
func (h *Handler) Set(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	var in struct {
		Animation string `json:"animation"`
		PhraseID  string `json:"phrase_id"`
		Text      string `json:"text"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "pedido inválido"})
		return
	}
	style, err := h.service.Set(c.Request.Context(), userID, Style{Animation: in.Animation, PhraseID: in.PhraseID, Text: in.Text})
	respond(c, style, err)
}

// refusals: erros da escolha, com o motivo que a pessoa lê.
var refusals = []error{ErrUnknownAnimation, ErrUnknownPhrase, ErrTextTooLong, ErrTextChars, ErrTextLink, ErrTextFormat, ErrTextOthers}

func respond(c *gin.Context, style Style, err error) {
	for _, refusal := range refusals {
		if errors.Is(err, refusal) {
			c.JSON(http.StatusBadRequest, gin.H{"error": refusal.Error()})
			return
		}
	}
	if err != nil {
		log.Printf("[digitando] %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "não deu para carregar ou salvar o seu digitando"})
		return
	}
	c.JSON(http.StatusOK, response{
		Animation: style.Animation, PhraseID: style.PhraseID, Text: style.Text,
		Animations: Animations(), Phrases: Phrases(), MaxText: MaxTextLength,
	})
}
