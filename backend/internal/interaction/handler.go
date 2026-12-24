package interaction

import (
	"errors"
	"log"
	"net/http"
	"net/url"
	"strconv"

	"gin-quickstart/backend/internal/botcommand"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

type Handler struct{ interactions *Service }

func NewHandler(interactions *Service) *Handler { return &Handler{interactions} }

// Open: POST /channels/:channelId/interactions e /conversations/:id/interactions.
// Só abre: a resposta do bot chega ao app pelo WebSocket.
func (h *Handler) Open(room func(c *gin.Context) message.Room) gin.HandlerFunc {
	return func(c *gin.Context) {
		// A tabela da API já recusa qualquer token aqui; isto é a segunda tranca:
		// bot não dispara comando de bot.
		if !authctx.IsSession(c) {
			c.JSON(http.StatusForbidden, gin.H{"error": "só pessoas, pelo app, usam comandos e botões", "code": "session_only"})
			return
		}
		var in Input
		if err := c.ShouldBindJSON(&in); err != nil {
			respondOpenError(c, ErrInvalidUse)
			return
		}
		opened, err := h.interactions.Open(c.Request.Context(), room(c), c.GetString(authctx.UserIDKey), in)
		if err != nil {
			respondOpenError(c, err)
			return
		}
		c.JSON(http.StatusAccepted, gin.H{"interaction_id": opened.ID})
		// O app fica sabendo o id antes de os eventos chegarem.
		c.Writer.Flush()
		opened.Deliver()
	}
}

type errorRow struct {
	err    error
	status int
	code   string
}

var openErrors = []errorRow{
	{ErrInvalidUse, http.StatusBadRequest, "invalid_request"},
	{botcommand.ErrNotFound, http.StatusNotFound, "command_not_found"},
	{ErrBotGone, http.StatusNotFound, "bot_not_found"},
	{ErrComponentNotFound, http.StatusNotFound, "component_not_found"},
	{ErrComponentDisabled, http.StatusConflict, "component_disabled"},
	{ErrExpired, http.StatusGone, "interaction_expired"},
}

// respondFrom responde pela tabela; false = o erro não está nela.
func respondFrom(c *gin.Context, table []errorRow, err error) bool {
	for _, e := range table {
		if errors.Is(err, e.err) {
			c.JSON(e.status, gin.H{"error": err.Error(), "code": e.code})
			return true
		}
	}
	return false
}

func respondOpenError(c *gin.Context, err error) {
	var invalid *InvalidValue
	switch {
	case errors.As(err, &invalid):
		body := gin.H{"error": invalid.Reason, "code": "invalid_option"}
		if invalid.Name != "" {
			body[invalid.Kind] = invalid.Name
		}
		c.JSON(http.StatusBadRequest, body)
	case respondFrom(c, openErrors, err):
	default:
		botcommand.RespondRoomError(c, err)
	}
}

// tokenKey: onde hideToken deixa o token para as rotas.
const tokenKey = "interactionToken"

// hideToken tira o token do pedido antes de qualquer outra coisa: um panic mais
// adiante não tem como mostrá-lo no log. (O log de pedidos usa httplog.)
func hideToken(c *gin.Context) {
	c.Set(tokenKey, c.Param("token"))
	hidden := "/api/interactions/" + c.Param("id") + "/REDACTED"
	for i := range c.Params {
		if c.Params[i].Key == "token" {
			c.Params[i].Value = "REDACTED"
		}
	}
	c.Request.URL = &url.URL{Path: hidden}
	c.Request.RequestURI = hidden
	c.Next()
}

// Callback: POST /interactions/:id/:token/callback, a primeira resposta do bot. O
// token da interação é a autorização: só o bot dela o recebeu.
func (h *Handler) Callback(c *gin.Context) {
	var cb Callback
	if !bindBot(c, &cb) {
		return
	}
	msg, err := h.interactions.Respond(c.Request.Context(), c.Param("id"), c.GetString(tokenKey), cb)
	respondBot(c, gin.H{"message": msg}, err)
}

// EditOriginal: PATCH /interactions/:id/:token/messages/@original.
func (h *Handler) EditOriginal(c *gin.Context) {
	var d Data
	if !bindBot(c, &d) {
		return
	}
	msg, err := h.interactions.EditOriginal(c.Request.Context(), c.Param("id"), c.GetString(tokenKey), d)
	respondBot(c, msg, err)
}

// DeleteOriginal: DELETE /interactions/:id/:token/messages/@original.
func (h *Handler) DeleteOriginal(c *gin.Context) {
	if err := h.interactions.DeleteOriginal(c.Request.Context(), c.Param("id"), c.GetString(tokenKey)); err != nil {
		respondBot(c, nil, err)
		return
	}
	c.Status(http.StatusNoContent)
}

// FollowUp: POST /interactions/:id/:token/messages.
func (h *Handler) FollowUp(c *gin.Context) {
	var d Data
	if !bindBot(c, &d) {
		return
	}
	msg, err := h.interactions.FollowUp(c.Request.Context(), c.Param("id"), c.GetString(tokenKey), d)
	respondBot(c, msg, err)
}

func bindBot(c *gin.Context, into any) bool {
	if err := c.ShouldBindJSON(into); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": `o corpo não é o JSON esperado (ex.: {"type":"reply","data":{"content":"oi"}})`, "code": "invalid_body"})
		return false
	}
	return true
}

var botErrors = []errorRow{
	{ErrNotFound, http.StatusNotFound, "interaction_not_found"},
	{ErrAlreadyAnswered, http.StatusConflict, "already_answered"},
	{ErrInvalidType, http.StatusBadRequest, "invalid_type"},
	{ErrNoSource, http.StatusBadRequest, "invalid_type"},
	{ErrModalInModal, http.StatusBadRequest, "invalid_type"},
	{ErrNoOriginal, http.StatusNotFound, "message_not_found"},
	{ErrTooManyMessages, http.StatusConflict, "too_many_messages"},
	{message.ErrMessageNotFound, http.StatusNotFound, "message_not_found"},
	{message.ErrNotEditable, http.StatusBadRequest, "not_editable"},
	{message.ErrRoomNotFound, http.StatusForbidden, "missing_permission"},
	{message.ErrNoRoomAccess, http.StatusForbidden, "missing_permission"},
	{message.ErrAgeRestricted, http.StatusForbidden, "missing_permission"},
	{message.ErrSystemChannelDelete, http.StatusForbidden, "missing_permission"},
	{permission.ErrMissingPermission, http.StatusForbidden, "missing_permission"},
	{message.ErrBlocked, http.StatusForbidden, "cannot_message"},
	{message.ErrCannotMessage, http.StatusForbidden, "cannot_message"},
}

func respondBot(c *gin.Context, body any, err error) {
	var limit *LimitError
	switch {
	case err == nil:
		c.JSON(http.StatusOK, body)
	case errors.As(err, &limit):
		c.Header("Retry-After", strconv.Itoa(limit.Seconds()))
		c.JSON(http.StatusTooManyRequests, gin.H{"error": limit.Error(), "code": "rate_limited", "retry_after": limit.Seconds()})
	case message.RespondRichError(c, err), respondFrom(c, botErrors, err):
	default:
		log.Printf("[interaction] resposta do bot: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "internal error", "code": "internal"})
	}
}
