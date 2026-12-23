package sticker

import (
	"context"
	"errors"
	"log"
	"mime"
	"net/http"

	"gin-quickstart/backend/internal/platform/media"

	"github.com/gin-gonic/gin"
)

type stickerFinder interface {
	FindByID(ctx context.Context, id string) (*Sticker, error)
}

type mediaTokens interface {
	VerifyMediaToken(token string) (userID string, err error)
}

// FileHandler entrega a imagem das figurinhas.
type FileHandler struct {
	stickers stickerFinder
	store    *media.Store
	servers  serverChecker
	tokens   mediaTokens
}

func NewFileHandler(stickers stickerFinder, store *media.Store, servers serverChecker, tokens mediaTokens) *FileHandler {
	return &FileHandler{stickers: stickers, store: store, servers: servers, tokens: tokens}
}

// ServeFile entrega a imagem a membros do servidor da figurinha e, se ela já foi
// usada fora do servidor, a quem tem conta (id aleatório e token obrigatório:
// não dá para listar os arquivos).
func (h *FileHandler) ServeFile(c *gin.Context) {
	token := c.Query("token")
	if token == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid media token"})
		return
	}
	userID, err := h.tokens.VerifyMediaToken(token)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid media token"})
		return
	}

	ctx := c.Request.Context()
	notFound := func() { c.JSON(http.StatusNotFound, gin.H{"error": "sticker not found"}) }

	stk, err := h.stickers.FindByID(ctx, c.Param("stickerId"))
	if errors.Is(err, ErrStickerNotFound) {
		notFound()
		return
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load sticker"})
		return
	}

	visible, err := h.fileVisible(ctx, stk, userID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to check access"})
		return
	}
	if !visible {
		notFound()
		return
	}

	file, err := h.store.Open(stk.ID)
	if err != nil {
		log.Printf("sticker %s has no file: %v", stk.ID, err)
		notFound()
		return
	}
	defer file.Close()

	header := c.Writer.Header()
	header.Set("Content-Type", stk.ContentType)
	header.Set("X-Content-Type-Options", "nosniff")
	header.Set("Cache-Control", "public, max-age=86400")
	header.Set("Content-Disposition", mime.FormatMediaType("inline", map[string]string{"filename": stk.Name}))
	http.ServeContent(c.Writer, c.Request, "", stk.CreatedAt, file)
}

func (h *FileHandler) fileVisible(ctx context.Context, stk *Sticker, userID string) (bool, error) {
	if stk.PublishedAt != nil {
		return true, nil
	}
	return h.servers.IsMember(ctx, stk.ServerID, userID)
}
