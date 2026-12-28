package xpevent

import (
	"context"
	"errors"
	"log"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
)

type source interface {
	Active() ActiveView
	StartBy(ctx context.Context, actorID string, kind Kind, d time.Duration) (Event, error)
	CancelActiveBy(ctx context.Context, actorID string) error
}

type Handler struct {
	service source
	tech    map[string]bool
}

// NewHandler: techIDs (TECH_TEAM_USER_IDS) podem disparar e cancelar.
func NewHandler(service source, techIDs []string) *Handler {
	tech := make(map[string]bool, len(techIDs))
	for _, id := range techIDs {
		tech[id] = true
	}
	return &Handler{service: service, tech: tech}
}

var httpErrors = []struct {
	err    error
	status int
}{
	{ErrInvalid, http.StatusBadRequest},
	{ErrNoActive, http.StatusNotFound},
	{ErrNotFound, http.StatusNotFound},
	{ErrHoliday, http.StatusConflict},
	{ErrConflict, http.StatusConflict},
	{ErrNotEditable, http.StatusConflict},
}

// fail traduz o erro do domínio (o resto vira 500).
func fail(c *gin.Context, err error) {
	for _, e := range httpErrors {
		if errors.Is(err, e.err) {
			c.JSON(e.status, gin.H{"error": e.err.Error()})
			return
		}
	}
	log.Printf("[xpevent] %s %s: %v", c.Request.Method, c.FullPath(), err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "erro interno"})
}

func (h *Handler) Active(c *gin.Context) {
	c.JSON(http.StatusOK, h.service.Active())
}

// isTech: barra quem não é do time tech (403).
func (h *Handler) isTech(c *gin.Context) bool {
	if h.tech[c.GetString("userID")] {
		return true
	}
	c.JSON(http.StatusForbidden, gin.H{"error": "só o time tech"})
	return false
}

func (h *Handler) Start(c *gin.Context) {
	if !h.isTech(c) {
		return
	}
	var in struct {
		Kind    Kind `json:"kind"`
		Minutes int  `json:"minutes"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "pedido inválido"})
		return
	}
	duration, err := minutesDuration(in.Minutes)
	if err != nil {
		fail(c, err)
		return
	}
	ev, err := h.service.StartBy(c.Request.Context(), c.GetString("userID"), in.Kind, duration)
	if err != nil {
		fail(c, err)
		return
	}
	c.JSON(http.StatusCreated, ev)
}

func (h *Handler) Cancel(c *gin.Context) {
	if !h.isTech(c) {
		return
	}
	if err := h.service.CancelActiveBy(c.Request.Context(), c.GetString("userID")); err != nil {
		fail(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}
