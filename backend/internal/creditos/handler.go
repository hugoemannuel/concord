package creditos

import (
	"context"
	"errors"
	"log"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
)

// source: o que o handler usa do Service.
type source interface {
	View(ctx context.Context, userID string) (View, error)
	Entries(ctx context.Context, userID string, before int64) ([]Entry, error)
	Coins(ctx context.Context) ([]Coin, error)
	CreateTopUp(ctx context.Context, userID string, in CreateInput) (TopUp, error)
	TopUpStatus(ctx context.Context, userID, id string) (TopUp, error)
	SyncByProviderRef(ctx context.Context, provider, ref string) error
	SyncByPaymentRef(ctx context.Context, ref string) error
	SyncByPaymentIntent(ctx context.Context, id string) error
	CancelTopUp(ctx context.Context, userID, id string) (TopUp, error)
	Transfer(ctx context.Context, fromID string, in TransferInput) (TransferResult, error)
	UnseenGifts(ctx context.Context, userID string) ([]Entry, error)
	MarkGiftsSeen(ctx context.Context, userID string, ids []int64) error
	Visible(userID string) bool
}

type Handler struct {
	service source
	// Segredos dos avisos (STRIPE_WEBHOOK_SECRET, NOWPAYMENTS_IPN_SECRET);
	// vazio, o webhook daquele provedor responde 503.
	stripeSecret string
	ipnSecret    string
}

func NewHandler(service source, stripeSecret, ipnSecret string) *Handler {
	return &Handler{service: service, stripeSecret: stripeSecret, ipnSecret: ipnSecret}
}

var httpErrors = []struct {
	err    error
	status int
	code   string
}{
	{ErrDisabled, http.StatusServiceUnavailable, "disabled"},
	{ErrProviderOff, http.StatusServiceUnavailable, "disabled"},
	{ErrInvalidAmount, http.StatusBadRequest, "invalid_amount"},
	{ErrInvalidCoin, http.StatusBadRequest, "invalid_coin"},
	{ErrBelowMinimum, http.StatusUnprocessableEntity, "below_minimum"},
	{ErrNotEligible, http.StatusForbidden, "not_eligible"},
	{ErrTooManyPending, http.StatusTooManyRequests, "too_many_pending"},
	{ErrNotFound, http.StatusNotFound, "not_found"},
	{ErrNotFriend, http.StatusForbidden, "not_friend"},
	{ErrSameUser, http.StatusBadRequest, "same_user"},
	{ErrRecipientNotEligible, http.StatusConflict, "recipient_not_eligible"},
	{ErrInsufficient, http.StatusConflict, "insufficient"},
	{ErrKeyReused, http.StatusConflict, "key_reused"},
	{ErrInvalidMessage, http.StatusBadRequest, "invalid_message"},
	{ErrInvalidKey, http.StatusBadRequest, "invalid_request"},
}

// respond devolve body com status, ou traduz o erro (o resto vira 500, com
// o detalhe só no log).
func respond(c *gin.Context, status int, body any, err error) {
	if err == nil {
		c.JSON(status, body)
		return
	}
	for _, e := range httpErrors {
		if errors.Is(err, e.err) {
			c.JSON(e.status, errorBody(err, e.err, e.code))
			return
		}
	}
	log.Printf("[creditos] %s %s: %v", c.Request.Method, c.FullPath(), err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "erro interno"})
}

// errorBody: o corpo do erro conhecido, com o motivo do bloqueio
// (not_eligible).
func errorBody(err, known error, code string) gin.H {
	out := gin.H{"error": known.Error(), "code": code}
	if known == ErrNotEligible {
		out["blocked"] = BlockedReason(err)
	}
	return out
}

func userID(c *gin.Context) string { return c.GetString("userID") }

// requireVisible: fora da prévia do time, a rota não existe (404 disabled).
func (h *Handler) requireVisible(c *gin.Context) {
	if !h.service.Visible(userID(c)) {
		c.AbortWithStatusJSON(http.StatusNotFound, gin.H{"error": ErrDisabled.Error(), "code": "disabled"})
		return
	}
	c.Next()
}

func (h *Handler) View(c *gin.Context) {
	v, err := h.service.View(c.Request.Context(), userID(c))
	respond(c, http.StatusOK, v, err)
}

// Entries: GET /creditos/lancamentos?antes=<id>.
func (h *Handler) Entries(c *gin.Context) {
	var before int64
	if raw := c.Query("antes"); raw != "" {
		n, err := strconv.ParseInt(raw, 10, 64)
		if err != nil || n < 0 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "parâmetro antes inválido", "code": "invalid_request"})
			return
		}
		before = n
	}
	list, err := h.service.Entries(c.Request.Context(), userID(c), before)
	respond(c, http.StatusOK, gin.H{"entries": list}, err)
}

func (h *Handler) Coins(c *gin.Context) {
	coins, err := h.service.Coins(c.Request.Context())
	respond(c, http.StatusOK, gin.H{"coins": coins}, err)
}

func (h *Handler) CreateTopUp(c *gin.Context) {
	var in CreateInput
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "pedido inválido", "code": "invalid_amount"})
		return
	}
	t, err := h.service.CreateTopUp(c.Request.Context(), userID(c), in)
	respond(c, http.StatusCreated, t, err)
}

func (h *Handler) TopUp(c *gin.Context) {
	t, err := h.service.TopUpStatus(c.Request.Context(), userID(c), c.Param("id"))
	respond(c, http.StatusOK, t, err)
}

// CancelTopUp: POST /creditos/recargas/:id/cancelar (a própria recarga
// pendente; repetir é seguro). Devolve a recarga como ficou.
func (h *Handler) CancelTopUp(c *gin.Context) {
	t, err := h.service.CancelTopUp(c.Request.Context(), userID(c), c.Param("id"))
	respond(c, http.StatusOK, t, err)
}

// Transfer: POST /creditos/transferencias {to_user_id, amount_cents,
// message, key}: pontos do próprio saldo para um amigo (ADR 0088).
func (h *Handler) Transfer(c *gin.Context) {
	var in TransferInput
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "pedido inválido", "code": "invalid_request"})
		return
	}
	res, err := h.service.Transfer(c.Request.Context(), userID(c), in)
	respond(c, http.StatusOK, res, err)
}
