package salinhasemjogo

import (
	"errors"
	"log"
	"net/http"

	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type Handler struct {
	svc *Service
}

func NewHandler(svc *Service) *Handler {
	return &Handler{svc: svc}
}

// List: GET /salinhas?kind=vagas|duelo|mine.
func (h *Handler) List(c *gin.Context) {
	userID, _ := authctx.UserID(c)
	list, err := h.svc.List(c.Request.Context(), userID, c.DefaultQuery("kind", string(KindVagas)))
	respond(c, http.StatusOK, list, err)
}

// Get: GET /salinhas/:id.
func (h *Handler) Get(c *gin.Context) {
	id, userID, ok := matchAndUser(c)
	if !ok {
		return
	}
	v, err := h.svc.Get(c.Request.Context(), userID, id)
	respond(c, http.StatusOK, v, err)
}

// Publish: POST /salinhas.
func (h *Handler) Publish(c *gin.Context) {
	var in PublishInput
	if err := c.ShouldBindJSON(&in); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "pedido inválido", "code": "invalid"})
		return
	}
	userID, _ := authctx.UserID(c)
	v, err := h.svc.Publish(c.Request.Context(), userID, in)
	respond(c, http.StatusCreated, v, err)
}

// Cancel: DELETE /salinhas/:id.
func (h *Handler) Cancel(c *gin.Context) {
	id, userID, ok := matchAndUser(c)
	if !ok {
		return
	}
	respond(c, http.StatusNoContent, nil, h.svc.Cancel(c.Request.Context(), userID, id))
}

// Claim: POST /salinhas/:id/seats {side}.
func (h *Handler) Claim(c *gin.Context) {
	in, ok := seatInput(c)
	if !ok {
		return
	}
	v, err := h.svc.Claim(c.Request.Context(), in)
	respond(c, http.StatusOK, v, err)
}

// Release: DELETE /salinhas/:id/seats/me.
func (h *Handler) Release(c *gin.Context) {
	id, userID, ok := matchAndUser(c)
	if !ok {
		return
	}
	respond(c, http.StatusNoContent, nil, h.svc.Release(c.Request.Context(), userID, id))
}

// AcceptChallenge: POST /salinhas/:id/challenge {server_id}.
func (h *Handler) AcceptChallenge(c *gin.Context) {
	in, ok := seatInput(c)
	if !ok {
		return
	}
	v, err := h.svc.AcceptChallenge(c.Request.Context(), in)
	respond(c, http.StatusOK, v, err)
}

// UndoChallenge: DELETE /salinhas/:id/challenge.
func (h *Handler) UndoChallenge(c *gin.Context) {
	id, userID, ok := matchAndUser(c)
	if !ok {
		return
	}
	respond(c, http.StatusNoContent, nil, h.svc.UndoChallenge(c.Request.Context(), userID, id))
}

// OptIn: GET /servers/:id/salinhas-em-jogo (Gerenciar servidor).
func (h *Handler) OptIn(c *gin.Context) {
	serverID, userID, ok := idAndUser(c)
	if !ok {
		return
	}
	on, err := h.svc.OptIn(c.Request.Context(), userID, serverID)
	respond(c, http.StatusOK, gin.H{"enabled": on}, err)
}

// SetOptIn: PUT /servers/:id/salinhas-em-jogo {enabled}.
func (h *Handler) SetOptIn(c *gin.Context) {
	serverID, userID, ok := idAndUser(c)
	if !ok {
		return
	}
	var body struct {
		Enabled *bool `json:"enabled"`
	}
	if err := c.ShouldBindJSON(&body); err != nil || body.Enabled == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "pedido inválido", "code": "invalid"})
		return
	}
	err := h.svc.SetOptIn(c.Request.Context(), userID, serverID, *body.Enabled)
	respond(c, http.StatusOK, gin.H{"enabled": *body.Enabled}, err)
}

func idAndUser(c *gin.Context) (string, string, bool) {
	id := c.Param("id")
	if _, err := uuid.Parse(id); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "id inválido", "code": "invalid"})
		return "", "", false
	}
	userID, ok := authctx.UserID(c)
	return id, userID, ok
}

func matchAndUser(c *gin.Context) (string, string, bool) { return idAndUser(c) }

// seatInput lê o lado e o servidor do corpo (opcional) e o endereço do app.
func seatInput(c *gin.Context) (SeatInput, bool) {
	id, userID, ok := matchAndUser(c)
	if !ok {
		return SeatInput{}, false
	}
	var body struct {
		Side     Side   `json:"side"`
		ServerID string `json:"server_id"`
	}
	_ = c.ShouldBindJSON(&body) // corpo vazio vale (vagas)
	return SeatInput{UserID: userID, MatchID: id, Side: body.Side, ServerID: body.ServerID, Origin: requestOrigin(c.Request)}, true
}

// requestOrigin: o endereço que o app usou (o Caddy repassa o Host e o
// X-Forwarded-Proto), para o link da DM abrir no mesmo servidor.
func requestOrigin(r *http.Request) string {
	scheme := "http"
	if r.TLS != nil || r.Header.Get("X-Forwarded-Proto") == "https" {
		scheme = "https"
	}
	return scheme + "://" + r.Host
}

// errorStatus traduz o erro do domínio em status e code (spec, seção Erros).
var errorStatus = []struct {
	err    error
	status int
	code   string
}{
	{ErrNotFound, http.StatusNotFound, "not_found"},
	{ErrBanned, http.StatusNotFound, "not_found"},
	{ErrGone, http.StatusGone, "gone"},
	{ErrFull, http.StatusConflict, "full"},
	{ErrAlreadyIn, http.StatusConflict, "already_in"},
	{ErrAlreadyAccepted, http.StatusConflict, "already_accepted"},
	{ErrNoChallenger, http.StatusConflict, "no_challenger"},
	{ErrNotParticipating, http.StatusForbidden, "not_participating"},
	{ErrNotMember, http.StatusForbidden, "not_member"},
	{ErrForbidden, http.StatusForbidden, "forbidden"},
	{ErrSameServer, http.StatusBadRequest, "same_server"},
	{ErrNotDuel, http.StatusBadRequest, "not_duel"},
	{ErrTooManyOpen, http.StatusTooManyRequests, "too_many_open"},
	{ErrInvalidKind, http.StatusBadRequest, "invalid_kind"},
	{ErrInvalidSize, http.StatusBadRequest, "invalid_size"},
	{ErrInvalidGame, http.StatusBadRequest, "invalid_game"},
	{ErrInvalidNote, http.StatusBadRequest, "invalid_note"},
	{ErrInvalidTime, http.StatusBadRequest, "invalid_time"},
	{ErrInvalidChannel, http.StatusBadRequest, "invalid_channel"},
}

func respond(c *gin.Context, status int, payload any, err error) {
	if err == nil {
		if status == http.StatusNoContent {
			c.Status(status)
		} else {
			c.JSON(status, payload)
		}
		return
	}
	for _, e := range errorStatus {
		if errors.Is(err, e.err) {
			c.JSON(e.status, gin.H{"error": err.Error(), "code": e.code})
			return
		}
	}
	log.Printf("[salinhas] %s %s: %v", c.Request.Method, c.FullPath(), err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "falha no Salinhas em Jogo"})
}
