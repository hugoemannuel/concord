package topic

import (
	"context"
	"errors"
	"net/http"

	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

// Topics é o que o Handler usa do Service.
type Topics interface {
	Create(ctx context.Context, userID, parentID string, in CreateInput) (*Topic, error)
	Get(ctx context.Context, userID, id string) (*Topic, error)
	List(ctx context.Context, userID, parentID string, archived bool, after *Cursor, limit int) (Page, error)
	Active(ctx context.Context, userID, serverID string) ([]Topic, error)
	Edit(ctx context.Context, userID, id string, change Change) (*Topic, error)
	Delete(ctx context.Context, userID, id string) error
	Members(ctx context.Context, userID, id string) ([]string, error)
	Follow(ctx context.Context, userID, id string) (*Topic, error)
	Leave(ctx context.Context, userID, id string) (*Topic, error)
}

type Handler struct{ service Topics }

func NewHandler(s Topics) *Handler { return &Handler{service: s} }

// Routes registra as rotas dos tópicos.
func Routes(router *gin.RouterGroup, h *Handler, auth gin.HandlerFunc) {
	router.GET("/channels/:channelId/topics", auth, h.list)
	router.POST("/channels/:channelId/topics", auth, h.create)
	router.GET("/servers/:id/topics", auth, h.active)
	topics := router.Group("/topics/:id", auth)
	topics.GET("", h.get)
	topics.PATCH("", h.edit)
	topics.DELETE("", h.delete)
	topics.GET("/members", h.members)
	topics.PUT("/members/me", h.follow)
	topics.DELETE("/members/me", h.leave)
}

// httpErrors: status e code de cada erro do domínio (o app traduz pelo code).
var httpErrors = []struct {
	err    error
	status int
	code   string
}{
	{ErrNotFound, http.StatusNotFound, "topic_not_found"},
	{ErrInvalidName, http.StatusBadRequest, "invalid_name"},
	{ErrInvalidArchive, http.StatusBadRequest, "invalid_archive"},
	{ErrInvalidParent, http.StatusBadRequest, "invalid_parent"},
	{ErrInvalidSource, http.StatusNotFound, "message_not_found"},
	{ErrInvalidCursor, http.StatusBadRequest, "invalid_cursor"},
	{ErrInvalidChange, http.StatusBadRequest, "invalid_change"},
	{ErrLocked, http.StatusForbidden, "topic_locked"},
	{ErrTooMany, http.StatusTooManyRequests, "too_many_topics"},
	{ErrTagRequired, http.StatusBadRequest, "tag_required"},
	{ErrInvalidTags, http.StatusBadRequest, "invalid_tags"},
}

// RespondError traduz os erros de tópico, de permissão e do modo lento.
func RespondError(c *gin.Context, err error) {
	var exists *ExistsError
	if errors.As(err, &exists) {
		c.JSON(http.StatusConflict, gin.H{"error": err.Error(), "code": "topic_exists", "topic": exists.Topic})
		return
	}
	if message.RespondSlowmode(c, err) {
		return
	}
	for _, e := range httpErrors {
		if errors.Is(err, e.err) {
			c.JSON(e.status, gin.H{"error": err.Error(), "code": e.code})
			return
		}
	}
	if status, code, ok := permission.HTTPError(err); ok {
		c.JSON(status, gin.H{"error": err.Error(), "code": code})
		return
	}
	c.JSON(http.StatusInternalServerError, gin.H{"error": "internal error", "code": "internal"})
}

func respond[T any](c *gin.Context, status int, body T, err error) {
	if err != nil {
		RespondError(c, err)
		return
	}
	c.JSON(status, body)
}

func badRequest(c *gin.Context) {
	c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request", "code": "invalid_request"})
}

func (h *Handler) create(c *gin.Context) {
	var in struct {
		Name               string  `json:"name"`
		SourceMessageID    *string `json:"source_message_id"`
		AutoArchiveMinutes int     `json:"auto_archive_minutes"`
	}
	if c.ShouldBindJSON(&in) != nil {
		badRequest(c)
		return
	}
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	t, err := h.service.Create(c.Request.Context(), userID, c.Param("channelId"), CreateInput(in))
	respond(c, http.StatusCreated, t, err)
}

// list: GET /channels/:channelId/topics?status=active|archived&cursor=&limit=
func (h *Handler) list(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	after, err := ParseCursor(c.Query("cursor"))
	if err != nil {
		RespondError(c, err)
		return
	}
	page, err := h.service.List(c.Request.Context(), userID, c.Param("channelId"), c.Query("status") == "archived", after, PageLimit(c.Query("limit")))
	respond(c, http.StatusOK, page, err)
}

func (h *Handler) active(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	topics, err := h.service.Active(c.Request.Context(), userID, c.Param("id"))
	respond(c, http.StatusOK, gin.H{"topics": topics}, err)
}

func (h *Handler) get(c *gin.Context) { h.on(c, h.service.Get) }

func (h *Handler) follow(c *gin.Context) { h.on(c, h.service.Follow) }

func (h *Handler) leave(c *gin.Context) { h.on(c, h.service.Leave) }

// on: as rotas que só levam o id e devolvem o tópico.
func (h *Handler) on(c *gin.Context, do func(ctx context.Context, userID, id string) (*Topic, error)) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	t, err := do(c.Request.Context(), userID, c.Param("id"))
	respond(c, http.StatusOK, t, err)
}

func (h *Handler) edit(c *gin.Context) {
	var in struct {
		Name               *string   `json:"name"`
		AutoArchiveMinutes *int      `json:"auto_archive_minutes"`
		Closed             *bool     `json:"closed"`
		Pinned             *bool     `json:"pinned"`
		TagIDs             *[]string `json:"tag_ids"`
	}
	if c.ShouldBindJSON(&in) != nil {
		badRequest(c)
		return
	}
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	t, err := h.service.Edit(c.Request.Context(), userID, c.Param("id"), Change(in))
	respond(c, http.StatusOK, t, err)
}

func (h *Handler) delete(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	err := h.service.Delete(c.Request.Context(), userID, c.Param("id"))
	respond(c, http.StatusOK, gin.H{"message": "topic deleted"}, err)
}

func (h *Handler) members(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	ids, err := h.service.Members(c.Request.Context(), userID, c.Param("id"))
	respond(c, http.StatusOK, gin.H{"user_ids": ids}, err)
}
