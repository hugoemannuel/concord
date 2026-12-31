package user

import (
	"context"
	"log"
	"net/http"

	"gin-quickstart/backend/internal/platform/authctx"
	"gin-quickstart/backend/internal/platform/media"

	"github.com/gin-gonic/gin"
)

// NoteMusicHandler sobe, tira e serve o trecho da nota. O corpo do POST é o
// próprio áudio, já cortado e comprimido pelo app.
type NoteMusicHandler struct {
	service  *ProfileService
	store    *media.Store
	space    spaceChecker
	maxBytes int64 // MaxNoteMusicBytes; testes diminuem
	// drop apaga o arquivo de uma URL que deixou de ser usada, se nenhum perfil
	// salvo ou denúncia ainda aponta para ela (ProfileHandler.RemoveMediaURL).
	drop func(url *string)
}

// NewNoteMusicHandler liga também a limpeza: o ProfileHandler passa a saber
// apagar os trechos da nota junto com as imagens do perfil.
func NewNoteMusicHandler(profiles *ProfileHandler, store *media.Store) *NoteMusicHandler {
	profiles.noteMusic = store
	return &NoteMusicHandler{service: profiles.service, store: store, space: profiles.space, maxBytes: MaxNoteMusicBytes, drop: profiles.RemoveMediaURL}
}

// NoteMusicApply grava a música onde ela vai (o perfil ou o perfil de um
// servidor) e responde ao app. false = não deu, o arquivo sai do disco.
type NoteMusicApply func(ctx context.Context, userID string, music NoteMusic) bool

// Receive: POST .../note-music?duration_ms=N&title=... com o áudio no corpo.
func (h *NoteMusicHandler) Receive(c *gin.Context, apply NoteMusicApply) {
	userID, ok := authctx.UserID(c)
	if !ok {
		return
	}
	music, err := ParseNoteMusic(c.Query("duration_ms"), c.Query("title"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	id, err := media.SaveAudio(h.store, h.space, c.Request, h.maxBytes, nil)
	if err != nil {
		status, msg := soundSaveStatus(err)
		c.JSON(status, gin.H{"error": msg})
		return
	}
	music.URL = noteMusicFiles.url(id)
	if !apply(c.Request.Context(), userID, music) {
		if err := h.store.Remove(id); err != nil {
			log.Printf("[profile] failed to remove note music %s: %v", id, err)
		}
	}
}

// Upload: POST /users/me/note-music.
func (h *NoteMusicHandler) Upload(c *gin.Context) {
	h.Receive(c, func(ctx context.Context, userID string, music NoteMusic) bool {
		return h.set(c, userID, &music)
	})
}

// Delete: DELETE /users/me/note-music. O texto da nota fica.
func (h *NoteMusicHandler) Delete(c *gin.Context) {
	if userID, ok := authctx.UserID(c); ok {
		h.set(c, userID, nil)
	}
}

func (h *NoteMusicHandler) set(c *gin.Context, userID string, music *NoteMusic) bool {
	u, old, err := h.service.SetNoteMusic(c.Request.Context(), userID, music)
	if err != nil {
		respondProfileError(c, err)
		return false
	}
	h.drop(old)
	c.JSON(http.StatusOK, u.Self())
	return true
}

// Serve entrega o trecho sem token (ver media.ServeAudio).
func (h *NoteMusicHandler) Serve(c *gin.Context) {
	id, ok := parseSoundID(c.Param("id"))
	if !ok || !media.ServeAudio(c.Writer, c.Request, h.store, id) {
		c.JSON(http.StatusNotFound, gin.H{"error": "music not found"})
	}
}

// NoteMusicRoutes: a música da nota de quem está logado e o arquivo (público,
// como os sons do perfil: o nome é um UUID novo a cada envio).
func NoteMusicRoutes(router *gin.RouterGroup, handler *NoteMusicHandler, authMiddleware gin.HandlerFunc) {
	me := router.Group("/users/me")
	me.Use(authMiddleware)
	me.POST("/"+noteMusicFiles.route, handler.Upload)
	me.DELETE("/"+noteMusicFiles.route, handler.Delete)

	router.GET("/"+noteMusicFiles.Dir+"/:id", handler.Serve)
}

// removeNoteMusic apaga o trecho de uma URL de música da nota que ninguém mais
// usa. false = a URL não é de um trecho.
func (h *ProfileHandler) removeNoteMusic(url *string) bool {
	id, ok := noteMusicFiles.idFromURL(url)
	if !ok {
		return false
	}
	if h.noteMusic != nil && !h.inUse(*url) {
		h.removeFile(h.noteMusic, id)
	}
	return true
}

// cleanNoteMusic tira a música junto com a nota (moderação).
func (h *ProfileHandler) cleanNoteMusic(ctx context.Context, userID string) error {
	_, old, err := h.service.SetNoteMusic(ctx, userID, nil)
	if err != nil {
		return err
	}
	h.removeMedia(old)
	return nil
}
