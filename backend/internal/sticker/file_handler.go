package sticker

import (
	"bytes"
	"context"
	"errors"
	"io"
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

// packFiles: as figurinhas dos pacotes do app, que vão no binário (stickerpack.Packs).
type packFiles interface {
	PackFile(stickerID string) (Sticker, []byte, bool)
}

// FileHandler entrega a imagem das figurinhas.
type FileHandler struct {
	stickers stickerFinder
	store    *media.Store
	servers  serverChecker
	tokens   mediaTokens
	packs    packFiles
}

func NewFileHandler(stickers stickerFinder, store *media.Store, servers serverChecker, tokens mediaTokens, packs packFiles) *FileHandler {
	return &FileHandler{stickers: stickers, store: store, servers: servers, tokens: tokens, packs: packs}
}

// ServeFile entrega a imagem a membros do servidor da figurinha e, se ela já foi
// usada fora do servidor ou é de um pacote do app, a quem tem conta (id
// aleatório e token obrigatório: não dá para listar os arquivos).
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

	id := c.Param("stickerId")
	if stk, data, ok := h.packs.PackFile(id); ok {
		serveImage(c, &stk, bytes.NewReader(data))
		return
	}
	stk, status, msg := h.visibleSticker(c.Request.Context(), id, userID)
	if stk == nil {
		c.JSON(status, gin.H{"error": msg})
		return
	}
	file, err := h.store.Open(stk.ID)
	if err != nil {
		log.Printf("sticker %s has no file: %v", stk.ID, err)
		c.JSON(http.StatusNotFound, gin.H{"error": ErrStickerNotFound.Error()})
		return
	}
	defer file.Close()
	serveImage(c, stk, file)
}

func serveImage(c *gin.Context, stk *Sticker, content io.ReadSeeker) {
	header := c.Writer.Header()
	header.Set("Content-Type", stk.ContentType)
	header.Set("X-Content-Type-Options", "nosniff")
	header.Set("Cache-Control", "public, max-age=86400")
	header.Set("Content-Disposition", mime.FormatMediaType("inline", map[string]string{"filename": stk.Name}))
	http.ServeContent(c.Writer, c.Request, "", stk.CreatedAt, content)
}

// visibleSticker: a figurinha, se a pessoa pode vê-la; senão nil com a resposta.
func (h *FileHandler) visibleSticker(ctx context.Context, id, userID string) (*Sticker, int, string) {
	stk, err := h.stickers.FindByID(ctx, id)
	if errors.Is(err, ErrStickerNotFound) {
		return nil, http.StatusNotFound, ErrStickerNotFound.Error()
	}
	if err != nil {
		return nil, http.StatusInternalServerError, "failed to load sticker"
	}
	visible, err := h.fileVisible(ctx, stk, userID)
	if err != nil {
		return nil, http.StatusInternalServerError, "failed to check access"
	}
	if !visible {
		return nil, http.StatusNotFound, ErrStickerNotFound.Error()
	}
	return stk, 0, ""
}

func (h *FileHandler) fileVisible(ctx context.Context, stk *Sticker, userID string) (bool, error) {
	if stk.PublishedAt != nil {
		return true, nil
	}
	return h.servers.IsMember(ctx, stk.ServerID, userID)
}
