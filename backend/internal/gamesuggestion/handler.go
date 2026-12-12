package gamesuggestion

import (
	"errors"
	"log"
	"net/http"

	"github.com/gin-gonic/gin"
)

type Handler struct {
	service *Service
}

func NewHandler(service *Service) *Handler { return &Handler{service: service} }

func fail(c *gin.Context, err error) {
	if errors.Is(err, ErrInvalid) {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	log.Printf("[sugestão de jogo] %s %s: %v", c.Request.Method, c.FullPath(), err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "erro interno"})
}

func (h *Handler) View(c *gin.Context) {
	v, err := h.service.View(c.Request.Context(), c.GetString("userID"))
	if err != nil {
		fail(c, err)
		return
	}
	c.JSON(http.StatusOK, v)
}

func (h *Handler) Suggest(c *gin.Context) {
	var in Input
	if err := c.ShouldBindJSON(&in); err != nil {
		fail(c, ErrInvalid)
		return
	}
	s, err := h.service.Suggest(c.Request.Context(), c.GetString("userID"), in.Game)
	if err != nil {
		fail(c, err)
		return
	}
	c.JSON(http.StatusCreated, s)
}
