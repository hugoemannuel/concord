package apoio

import (
	"context"
	"errors"
	"log"
	"net/http"

	"github.com/gin-gonic/gin"
)

type source interface {
	View(ctx context.Context, userID string) (View, error)
	Donate(ctx context.Context, userID string, cents int) (ChargeView, error)
	Charge(ctx context.Context, userID, id string) (ChargeView, error)
	Sync(ctx context.Context, paymentID string) error
}

type Handler struct {
	service source
	// secret: o segredo do webhook da AbacatePay (ABACATEPAY_WEBHOOK_SECRET);
	// vazio, o webhook responde 503.
	secret string
}

func NewHandler(service source, webhookSecret string) *Handler {
	return &Handler{service: service, secret: webhookSecret}
}

var httpErrors = []struct {
	err    error
	status int
	code   string
}{
	{ErrDisabled, http.StatusNotFound, "disabled"},
	{ErrClosed, http.StatusConflict, "closed"},
	{ErrInvalidAmount, http.StatusBadRequest, "invalid_amount"},
	{ErrNotEligible, http.StatusForbidden, "not_eligible"},
	{ErrTooManyPending, http.StatusTooManyRequests, "too_many_pending"},
	{ErrNotFound, http.StatusNotFound, "not_found"},
}

// respond devolve body com status, ou traduz o erro (o resto vira 500).
func respond(c *gin.Context, status int, body any, err error) {
	if err == nil {
		c.JSON(status, body)
		return
	}
	for _, e := range httpErrors {
		if errors.Is(err, e.err) {
			c.JSON(e.status, gin.H{"error": e.err.Error(), "code": e.code})
			return
		}
	}
	log.Printf("[apoio] %s %s: %v", c.Request.Method, c.FullPath(), err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "erro interno"})
}

func userID(c *gin.Context) string { return c.GetString("userID") }

func (h *Handler) View(c *gin.Context) {
	v, err := h.service.View(c.Request.Context(), userID(c))
	respond(c, http.StatusOK, v, err)
}

func (h *Handler) Donate(c *gin.Context) {
	var in struct {
		AmountCents int `json:"amount_cents" binding:"required"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "pedido inválido", "code": "invalid_amount"})
		return
	}
	res, err := h.service.Donate(c.Request.Context(), userID(c), in.AmountCents)
	respond(c, http.StatusCreated, res, err)
}

func (h *Handler) Charge(c *gin.Context) {
	res, err := h.service.Charge(c.Request.Context(), userID(c), c.Param("id"))
	respond(c, http.StatusOK, res, err)
}
