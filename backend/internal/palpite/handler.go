package palpite

import (
	"context"
	"errors"
	"log"
	"net/http"

	"github.com/gin-gonic/gin"
)

// source: o que o handler usa do Service.
type source interface {
	Points(ctx context.Context, userID string) (PointsView, error)
	List(ctx context.Context, callID, userID string) (ListView, error)
	Open(ctx context.Context, callID, userID string, in OpenInput) (Palpite, error)
	Stake(ctx context.Context, id, userID string, in StakeInput) (Palpite, error)
	Lock(ctx context.Context, id, userID string) (Palpite, error)
	Resolve(ctx context.Context, id, userID string, in ResolveInput) (Palpite, error)
	Cancel(ctx context.Context, id, userID string) (Palpite, error)
	SetExcess(ctx context.Context, id, userID string, in ExcessInput) (Palpite, error)
	AcceptCancel(ctx context.Context, id, userID string) (Palpite, error)
	RefuseCancel(ctx context.Context, id, userID string) (Palpite, error)
	Visible(userID string) bool
}

type Handler struct {
	service source
}

func NewHandler(service source) *Handler { return &Handler{service: service} }

var httpErrors = []struct {
	err    error
	status int
	code   string
}{
	{ErrNotFound, http.StatusNotFound, "not_found"},
	{ErrNotParticipant, http.StatusForbidden, "not_participant"},
	{ErrNotEligible, http.StatusForbidden, "not_eligible"},
	{ErrForbidden, http.StatusForbidden, "forbidden"},
	{ErrInvalid, http.StatusBadRequest, "invalid"},
	{ErrNoLive, http.StatusConflict, "no_live"},
	{ErrAlreadyActive, http.StatusConflict, "already_active"},
	{ErrClosed, http.StatusConflict, "closed"},
	{ErrStale, http.StatusConflict, "closed"},
	{ErrWrongSide, http.StatusConflict, "wrong_side"},
	{ErrStakeLimit, http.StatusBadRequest, "stake_limit"},
	{ErrInsufficientPoints, http.StatusConflict, "insufficient_points"},
	{ErrAutoUnavailable, http.StatusConflict, "auto_unavailable"},
	{ErrGameTooOld, http.StatusConflict, "game_too_old"},
	{ErrNoBet, http.StatusConflict, "no_bet"},
	{ErrNoRequest, http.StatusNotFound, "not_found"},
	{ErrCancelWait, http.StatusTooManyRequests, "cancel_wait"},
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
			out := gin.H{"error": e.err.Error(), "code": e.code}
			if e.err == ErrNotEligible {
				out["blocked"] = BlockedReason(err)
			}
			c.JSON(e.status, out)
			return
		}
	}
	log.Printf("[palpite] %s %s: %v", c.Request.Method, c.FullPath(), err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "erro interno"})
}

func userID(c *gin.Context) string { return c.GetString("userID") }

// bind lê o corpo JSON; inválido responde 400 invalid.
func bind(c *gin.Context, out any) bool {
	if err := c.ShouldBindJSON(out); err != nil {
		respond(c, 0, nil, ErrInvalid)
		return false
	}
	return true
}

// requireVisible: fora da prévia do time, a ação não existe (404 disabled).
func (h *Handler) requireVisible(c *gin.Context) {
	if !h.service.Visible(userID(c)) {
		c.AbortWithStatusJSON(http.StatusNotFound, gin.H{"error": ErrNotFound.Error(), "code": "disabled"})
		return
	}
	c.Next()
}

func (h *Handler) Points(c *gin.Context) {
	v, err := h.service.Points(c.Request.Context(), userID(c))
	respond(c, http.StatusOK, v, err)
}

func (h *Handler) List(c *gin.Context) {
	view, err := h.service.List(c.Request.Context(), c.Param("id"), userID(c))
	respond(c, http.StatusOK, view, err)
}

func (h *Handler) Open(c *gin.Context) {
	var in OpenInput
	if !bind(c, &in) {
		return
	}
	p, err := h.service.Open(c.Request.Context(), c.Param("id"), userID(c), in)
	respond(c, http.StatusCreated, p, err)
}

func (h *Handler) Stake(c *gin.Context) {
	var in StakeInput
	if !bind(c, &in) {
		return
	}
	p, err := h.service.Stake(c.Request.Context(), c.Param("id"), userID(c), in)
	respond(c, http.StatusOK, p, err)
}

// SetExcess: POST /palpites/:id/excedente (a escolha do excesso).
func (h *Handler) SetExcess(c *gin.Context) {
	var in ExcessInput
	if !bind(c, &in) {
		return
	}
	p, err := h.service.SetExcess(c.Request.Context(), c.Param("id"), userID(c), in)
	respond(c, http.StatusOK, p, err)
}

func (h *Handler) Lock(c *gin.Context) {
	p, err := h.service.Lock(c.Request.Context(), c.Param("id"), userID(c))
	respond(c, http.StatusOK, p, err)
}

func (h *Handler) Resolve(c *gin.Context) {
	var in ResolveInput
	if !bind(c, &in) {
		return
	}
	p, err := h.service.Resolve(c.Request.Context(), c.Param("id"), userID(c), in)
	respond(c, http.StatusOK, p, err)
}

// AcceptCancel: POST /palpites/:id/cancelar/aceitar.
func (h *Handler) AcceptCancel(c *gin.Context) {
	p, err := h.service.AcceptCancel(c.Request.Context(), c.Param("id"), userID(c))
	respond(c, http.StatusOK, p, err)
}

// RefuseCancel: POST /palpites/:id/cancelar/recusar.
func (h *Handler) RefuseCancel(c *gin.Context) {
	p, err := h.service.RefuseCancel(c.Request.Context(), c.Param("id"), userID(c))
	respond(c, http.StatusOK, p, err)
}

// Cancel: POST /palpites/:id/cancelar; travado, sem poder cancelar direto,
// vira o pedido ao outro lado.
func (h *Handler) Cancel(c *gin.Context) {
	p, err := h.service.Cancel(c.Request.Context(), c.Param("id"), userID(c))
	respond(c, http.StatusOK, p, err)
}
