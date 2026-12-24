package forum

import (
	"context"
	"errors"
	"net/http"
	"strings"

	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/platform/authctx"
	"gin-quickstart/backend/internal/topic"

	"github.com/gin-gonic/gin"
)

// Forums é o que o Handler usa do Service.
type Forums interface {
	Settings(ctx context.Context, userID, channelID string) (Settings, error)
	SaveSettings(ctx context.Context, userID, channelID string, in Settings) (Settings, error)
	List(ctx context.Context, userID, channelID string, f Filter) (Page, error)
	Create(ctx context.Context, userID, channelID string, in NewPost) (*Post, error)
}

type Handler struct{ service Forums }

func NewHandler(s Forums) *Handler { return &Handler{service: s} }

// Routes registra as rotas do fórum. upload é o envio de anexo de um post que
// ainda não existe (message.AttachmentHandler com o acesso UploadAccess).
func Routes(router *gin.RouterGroup, h *Handler, upload, auth gin.HandlerFunc) {
	forums := router.Group("/forums/:channelId", auth)
	forums.GET("", h.settings)
	forums.PUT("", h.save)
	forums.GET("/posts", h.list)
	forums.POST("/posts", h.create)
	forums.POST("/attachments", upload)
}

// httpErrors: os erros só do fórum e os da mensagem do post; o resto é de tópico.
var httpErrors = []struct {
	err    error
	status int
	code   string
}{
	{ErrInvalidSettings, http.StatusBadRequest, "invalid_forum_settings"},
	{message.ErrContentRequired, http.StatusBadRequest, "content_required"},
	{message.ErrContentTooLong, http.StatusBadRequest, "content_too_long"},
	{message.ErrInvalidAttachment, http.StatusBadRequest, "invalid_attachment"},
	{message.ErrTooManyAttachments, http.StatusBadRequest, "too_many_attachments"},
	{message.ErrInvalidSticker, http.StatusBadRequest, "invalid_sticker"},
	{message.ErrStickerPackClosed, http.StatusBadRequest, "sticker_pack_closed"},
	{message.ErrInvalidGifURL, http.StatusBadRequest, "invalid_gif"},
}

func respond[T any](c *gin.Context, status int, body T, err error) {
	if err == nil {
		c.JSON(status, body)
		return
	}
	for _, e := range httpErrors {
		if errors.Is(err, e.err) {
			c.JSON(e.status, gin.H{"error": err.Error(), "code": e.code})
			return
		}
	}
	topic.RespondError(c, err)
}

func badRequest(c *gin.Context) {
	c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request", "code": "invalid_request"})
}

func (h *Handler) settings(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	settings, err := h.service.Settings(c.Request.Context(), userID, c.Param("channelId"))
	respond(c, http.StatusOK, settings, err)
}

func (h *Handler) save(c *gin.Context) {
	var in Settings
	if c.ShouldBindJSON(&in) != nil {
		badRequest(c)
		return
	}
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	settings, err := h.service.SaveSettings(c.Request.Context(), userID, c.Param("channelId"), in)
	respond(c, http.StatusOK, settings, err)
}

// list: GET /forums/:channelId/posts?sort=activity|created&tag=&q=&cursor=&limit=
func (h *Handler) list(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	filter, err := parseFilter(c)
	if err != nil {
		topic.RespondError(c, err)
		return
	}
	page, err := h.service.List(c.Request.Context(), userID, c.Param("channelId"), filter)
	if authctx.IsBot(c) {
		forBot(page.Pinned)
		forBot(page.Posts)
	}
	respond(c, http.StatusOK, page, err)
}

func parseFilter(c *gin.Context) (Filter, error) {
	cursor, err := topic.ParseCursor(c.Query("cursor"))
	f := Filter{Sort: c.Query("sort"), TagID: c.Query("tag"), Cursor: cursor, Limit: topic.PageLimit(c.Query("limit"))}
	if !validSort(f.Sort) {
		f.Sort = SortActivity
	}
	// Título tem até 100 caracteres: mais que isso não acha nada.
	if query := []rune(strings.TrimSpace(c.Query("q"))); len(query) > 0 {
		f.Query = string(query[:min(len(query), topic.MaxNameLength)])
	}
	return f, err
}

func (h *Handler) create(c *gin.Context) {
	var in NewPost
	if c.ShouldBindJSON(&in) != nil {
		badRequest(c)
		return
	}
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	post, err := h.service.Create(c.Request.Context(), userID, c.Param("channelId"), in)
	respond(c, http.StatusCreated, post, err)
}
