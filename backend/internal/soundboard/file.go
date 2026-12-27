package soundboard

import (
	"bytes"
	"errors"
	"io"
	"log"
	"mime"
	"net/http"

	"gin-quickstart/backend/internal/platform/media"

	"github.com/gin-gonic/gin"
)

type mediaTokens interface {
	VerifyMediaToken(token string) (userID string, err error)
}

// FileHandler entrega o áudio dos sons (o <audio> manda o media token na URL).
type FileHandler struct {
	sounds soundFinder
	store  *media.Store
	tokens mediaTokens
}

func NewFileHandler(sounds soundFinder, store *media.Store, tokens mediaTokens) *FileHandler {
	return &FileHandler{sounds: sounds, store: store, tokens: tokens}
}

// ServeFile atende qualquer pessoa logada: som de outro servidor tocado numa
// chamada é ouvido por quem não é de lá, e o id (UUID) do som só chega a quem o
// vê na mesa ou o ouve (docs/adr/0013-mesa-de-audio-por-servidor.md e 0058).
func (h *FileHandler) ServeFile(c *gin.Context) {
	token := c.Query("token")
	if token == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid media token"})
		return
	}
	if _, err := h.tokens.VerifyMediaToken(token); err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid media token"})
		return
	}
	if sound, data, ok := defaults.file(c.Param("soundId")); ok {
		serveAudio(c, sound, bytes.NewReader(data))
		return
	}
	h.serveStored(c)
}

// serveStored: o som enviado a um servidor, que está em uploads.
func (h *FileHandler) serveStored(c *gin.Context) {
	sound, err := h.sounds.FindByID(c.Request.Context(), c.Param("soundId"))
	if errors.Is(err, ErrSoundNotFound) {
		c.JSON(http.StatusNotFound, gin.H{"error": ErrSoundNotFound.Error()})
		return
	}
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load sound"})
		return
	}
	file, err := h.store.Open(sound.ID)
	if err != nil {
		log.Printf("soundboard %s has no file: %v", sound.ID, err)
		c.JSON(http.StatusNotFound, gin.H{"error": ErrSoundNotFound.Error()})
		return
	}
	defer file.Close()
	serveAudio(c, sound, file)
}

func serveAudio(c *gin.Context, sound *Sound, content io.ReadSeeker) {
	header := c.Writer.Header()
	header.Set("Content-Type", sound.ContentType)
	header.Set("X-Content-Type-Options", "nosniff")
	header.Set("Cache-Control", "private, max-age=86400")
	header.Set("Content-Disposition", mime.FormatMediaType("inline", map[string]string{"filename": sound.Name}))
	http.ServeContent(c.Writer, c.Request, "", sound.CreatedAt, content)
}
