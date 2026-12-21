package call

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

// SetGroups liga as chamadas em grupo às rotas de chamada.
func (h *Handler) SetGroups(g *Groups) { h.groups = g }

// GroupCalls: GET /calls/groups. As chamadas em andamento nos meus grupos.
func (h *Handler) GroupCalls(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	states, err := h.groups.List(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to list group calls"})
		return
	}
	c.JSON(http.StatusOK, states)
}

// RingGroup: POST /calls/:id/ring {user_ids?}. Chama de novo quem não entrou na
// chamada do grupo (todos, sem user_ids). Responde quem está sendo chamado.
func (h *Handler) RingGroup(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	var input struct {
		UserIDs []string `json:"user_ids"`
	}
	// Corpo vazio = todos.
	_ = c.ShouldBindJSON(&input)
	rung, err := h.groups.Ring(c.Request.Context(), c.Param("id"), userID, input.UserIDs)
	if err != nil {
		c.JSON(mapJoinError(err), gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"ringing": rung})
}

// accept: atender. No grupo, vale também para entrar depois; rejoin é o app
// voltando sozinho de uma queda (?rejoin=1).
func (h *Handler) accept(ctx context.Context, callID, userID string, rejoin bool) error {
	if h.groups.Has(callID) && rejoin {
		return h.groups.Rejoin(ctx, callID, userID)
	}
	if h.groups.Has(callID) {
		return h.groups.Join(ctx, callID, userID)
	}
	return h.service.Accept(ctx, callID, userID)
}

// end: a chamada do grupo não é de quem pede para encerrar: ele só sai dela.
func (h *Handler) end(ctx context.Context, callID, userID string) error {
	if h.groups.Has(callID) {
		return h.service.Leave(ctx, callID, userID)
	}
	return h.service.EndByUser(ctx, callID, userID)
}

func mapJoinError(err error) int {
	switch {
	case errors.Is(err, ErrNotParticipant):
		return http.StatusForbidden
	case errors.Is(err, ErrRingLimit):
		return http.StatusTooManyRequests
	}
	return mapAcceptError(err)
}

// Router embrulha o roteador de chamadas do WebSocket: atender e recusar a chamada
// de um grupo vêm para cá, o resto segue.
func (g *Groups) Router(next callMessageRouter) GroupRouter {
	return GroupRouter{callMessageRouter: next, groups: g}
}

type GroupRouter struct {
	callMessageRouter
	groups *Groups
}

func (r GroupRouter) HandleCallMessage(userID string, evType string, payload json.RawMessage) {
	if evType != "call:accept" && evType != "call:decline" {
		r.callMessageRouter.HandleCallMessage(userID, evType, payload)
		return
	}
	var p LeavePayload
	if json.Unmarshal(payload, &p) != nil || !r.groups.Has(p.CallID) {
		r.callMessageRouter.HandleCallMessage(userID, evType, payload)
		return
	}
	if err := r.groups.answer(evType, p.CallID, userID); err != nil {
		r.groups.calls.sendError(userID, p.CallID, err.Error())
	}
}

func (g *Groups) answer(evType, callID, userID string) error {
	if evType == "call:decline" {
		return g.Decline(callID, userID)
	}
	return g.Join(context.Background(), callID, userID)
}
