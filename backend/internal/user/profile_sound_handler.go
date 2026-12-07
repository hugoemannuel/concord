package user

import (
	"errors"
	"log"
	"net/http"

	"gin-quickstart/backend/internal/platform/authctx"
	"gin-quickstart/backend/internal/platform/media"

	"github.com/gin-gonic/gin"
)

// SoundHandler sobe, remove e serve um som do perfil (ver SoundKind). O corpo
// do POST é o próprio arquivo (sem multipart): é um arquivo só, pequeno.
type SoundHandler struct {
	kind     SoundKind
	set      mediaSetter // ProfileService.Set<Tipo>Sound
	store    *media.Store
	space    spaceChecker
	maxBytes int64 // MaxProfileSoundBytes; testes diminuem
}

// NewEntranceSoundHandler: o som de entrada (store é a pasta EntranceSound.Dir).
func NewEntranceSoundHandler(service *ProfileService, store *media.Store, space spaceChecker) *SoundHandler {
	return newSoundHandler(EntranceSound, service.SetEntranceSound, store, space)
}

// NewExitSoundHandler: o som de saída (store é a pasta ExitSound.Dir).
func NewExitSoundHandler(service *ProfileService, store *media.Store, space spaceChecker) *SoundHandler {
	return newSoundHandler(ExitSound, service.SetExitSound, store, space)
}

// NewLiveSoundHandler: o som da live (store é a pasta LiveSound.Dir).
func NewLiveSoundHandler(service *ProfileService, store *media.Store, space spaceChecker) *SoundHandler {
	return newSoundHandler(LiveSound, service.SetLiveSound, store, space)
}

func newSoundHandler(kind SoundKind, set mediaSetter, store *media.Store, space spaceChecker) *SoundHandler {
	return &SoundHandler{kind: kind, set: set, store: store, space: space, maxBytes: MaxProfileSoundBytes}
}

// Upload: POST /users/me/<rota>?duration_ms=N com o áudio no corpo.
func (h *SoundHandler) Upload(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	if _, err := parseSoundDuration(c.Query("duration_ms")); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	id, err := h.saveAudio(c.Request)
	if err != nil {
		status, msg := soundSaveStatus(err)
		c.JSON(status, gin.H{"error": msg})
		return
	}
	url := h.kind.url(id)
	u, old, err := h.set(c.Request.Context(), userID, &url)
	if err != nil {
		h.removeFile(id)
		respondProfileError(c, err)
		return
	}
	h.removeURL(old)
	c.JSON(http.StatusOK, u.Self())
}

// Delete volta ao som padrão e apaga o arquivo.
func (h *SoundHandler) Delete(c *gin.Context) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	u, old, err := h.set(c.Request.Context(), userID, nil)
	if err != nil {
		respondProfileError(c, err)
		return
	}
	h.removeURL(old)
	c.JSON(http.StatusOK, u.Self())
}

// saveAudio grava o corpo e confere que é áudio (ver media.SaveAudio).
func (h *SoundHandler) saveAudio(r *http.Request) (string, error) {
	return media.SaveAudio(h.store, h.space, r, h.maxBytes, nil)
}

func soundSaveStatus(err error) (int, string) {
	if errors.Is(err, media.ErrNotAudio) {
		return http.StatusUnsupportedMediaType, "only audio files (mp3, wav, ogg, m4a, webm) are allowed"
	}
	return saveStatus(err)
}

func (h *SoundHandler) removeURL(url *string) {
	if id, ok := h.kind.idFromURL(url); ok {
		h.removeFile(id)
	}
}

func (h *SoundHandler) removeFile(id string) {
	if err := h.store.Remove(id); err != nil {
		log.Printf("[profile] failed to remove %s %s: %v", h.kind.route, id, err)
	}
}

// Serve entrega o som sem token (ver media.ServeAudio).
func (h *SoundHandler) Serve(c *gin.Context) {
	id, ok := parseSoundID(c.Param("id"))
	if !ok || !media.ServeAudio(c.Writer, c.Request, h.store, id) {
		c.JSON(http.StatusNotFound, gin.H{"error": "sound not found"})
	}
}
